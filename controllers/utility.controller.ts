import type { Request, Response } from 'express';
import type { AnyBulkWriteOperation } from 'mongoose';
import mongoose from 'mongoose';
import { Temporal } from '@js-temporal/polyfill';
import UtilityModel from '../models/utilities.model.js';
import {
  applyEdit,
  buildMetrics,
  calculateTotalPaid,
  findReadingErrors,
  recalculateNext,
  resolveBillingPeriod,
  sameMetrics,
} from '../utils/metrics.utils.js';
import type { MeterReadings, Tariffs, UtilityRecord, UtilityUpdate } from '../types/utility.types.js';

const sameTariffs = (a: Tariffs, b: Tariffs): boolean =>
  a.water === b.water && a.electricity === b.electricity && a.security === b.security && a.service === b.service;

class UtilityController {
  public async createUtility(req: Request, res: Response): Promise<void> {
    try {
      const { water, electricity, heating } = req.body as MeterReadings;

      const [latest] = await UtilityModel.aggregate<UtilityRecord>([{ $sort: { billingPeriod: -1 } }, { $limit: 1 }]);

      if (!latest) {
        res.status(404).json({ error: 'No utility records found' });
        return;
      }

      const resolution = resolveBillingPeriod(latest.billingPeriod);
      const metrics = buildMetrics({ water, electricity, heating }, latest);
      const now = Temporal.Now.plainDateISO();
      delete latest._id;

      if (resolution === 'create') {
        const entry = new UtilityModel({
          ...latest,
          billingPeriod: now.subtract({ months: 1 }).toPlainYearMonth().toString(),
          metrics,
          status: 'paid',
        });
        await entry.save();
        res.status(201).json(entry);
        return;
      }

      if (resolution === 'update') {
        const updated = await UtilityModel.findOneAndUpdate(
          { billingPeriod: latest.billingPeriod },
          { $set: { metrics, 'metadata.updatedAt': now.toString() } },
          { returnDocument: 'after' },
        );
        res.status(200).json(updated);
        return;
      }

      res.status(409).json({ error: 'Latest record is not from the previous or current month' });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ error: message });
    }
  }

  public async getLatestRecord(_req: Request, res: Response): Promise<void> {
    try {
      const [latest] = await UtilityModel.aggregate([
        { $sort: { billingPeriod: -1 } },
        { $limit: 1 },
        { $project: { billingPeriod: 1, tariffs: 1, status: 1, totalPaid: 1, _id: 0 } },
      ]);
      res.status(200).json(latest);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: message });
    }
  }

  public async getUtilityById(req: Request<{ id: string }>, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const record = mongoose.isObjectIdOrHexString(id) ? await UtilityModel.findById(id) : null;

      if (!record) {
        res.status(404).json({ error: 'Record not found' });
        return;
      }

      res.status(200).json(record);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: message });
    }
  }

  /**
   * Edits one month's readings, heating and tariffs. See applyEdit for what gets recalculated;
   * a changed reading also updates the following month, whose consumption depends on it.
   */
  public async updateUtility(req: Request<{ id: string }>, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const body = req.body as UtilityUpdate;
      const edit: UtilityUpdate = {
        water: body.water,
        electricity: body.electricity,
        heating: body.heating,
        tariffs: {
          water: body.tariffs.water,
          electricity: body.tariffs.electricity,
          security: body.tariffs.security,
          service: body.tariffs.service,
        },
      };

      const record = mongoose.isObjectIdOrHexString(id)
        ? await UtilityModel.findById(id).lean<UtilityRecord>()
        : null;

      if (!record) {
        res.status(404).json({ error: 'Record not found' });
        return;
      }

      if (!record.metrics?.water || !record.metrics?.electricity) {
        res.status(409).json({ error: 'This month has no readings yet. Register them on the Current tab.' });
        return;
      }

      const [previous, next] = await Promise.all([
        UtilityModel.findOne({ billingPeriod: { $lt: record.billingPeriod } })
          .sort({ billingPeriod: -1 })
          .lean<UtilityRecord>(),
        UtilityModel.findOne({ billingPeriod: { $gt: record.billingPeriod } })
          .sort({ billingPeriod: 1 })
          .lean<UtilityRecord>(),
      ]);

      const errors = findReadingErrors(edit, previous, next);
      if (errors.length) {
        res.status(422).json({ errors });
        return;
      }

      const metrics = applyEdit(record, edit, previous);
      const metricsChanged = !sameMetrics(metrics, record.metrics);
      const tariffsChanged = !sameTariffs(edit.tariffs, record.tariffs);

      if (metricsChanged || tariffsChanged) {
        const updatedAt = Temporal.Now.instant().toString();
        const operations: AnyBulkWriteOperation[] = [
          {
            updateOne: {
              filter: { _id: record._id },
              update: {
                $set: {
                  metrics,
                  tariffs: edit.tariffs,
                  ...(metricsChanged && { totalPaid: calculateTotalPaid(metrics) }),
                  'metadata.updatedAt': updatedAt,
                },
              },
            },
          },
        ];

        const nextMetrics = next?.metrics ? recalculateNext(next, record.metrics, metrics) : null;
        if (next && nextMetrics) {
          operations.push({
            updateOne: {
              filter: { _id: next._id },
              update: {
                $set: {
                  metrics: nextMetrics,
                  totalPaid: calculateTotalPaid(nextMetrics),
                  'metadata.updatedAt': updatedAt,
                },
              },
            },
          });
        }

        await UtilityModel.bulkWrite(operations, { ordered: true });
      }

      res.status(200).json(await UtilityModel.findById(id));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: message });
    }
  }

  public async getAllUtilities(_req: Request, res: Response): Promise<void> {
    try {
      const history = await UtilityModel.find().sort({ billingPeriod: -1 });
      res.status(200).json(history);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: message });
    }
  }

  public async setTariffs(req: Request, res: Response): Promise<void> {
    try {
      const { water, electricity, security, service } = req.body as Tariffs;
      const now = Temporal.Now.plainDateISO();

      const [latest] = await UtilityModel.aggregate<UtilityRecord>([
        { $sort: { billingPeriod: -1 } },
        { $limit: 1 },
        { $project: { billingPeriod: 1, tariffs: 1, status: 1 } },
      ]);

      if (!latest) {
        const entry = new UtilityModel({
          billingPeriod: now.toPlainYearMonth().toString(),
          tariffs: { water, electricity, security, service },
          status: 'pending',
          metrics: null,
        });
        await entry.save();
        res.status(201).json(entry);
        return;
      }

      const resolution = resolveBillingPeriod(latest.billingPeriod);

      if (resolution === 'create') {
        const entry = new UtilityModel({
          billingPeriod: now.subtract({ months: 1 }).toPlainYearMonth().toString(),
          tariffs: { water, electricity, security, service },
          status: 'pending',
          metrics: null,
        });
        await entry.save();
        res.status(201).json(entry);
        return;
      }

      if (resolution === 'update') {
        const updated = await UtilityModel.findOneAndUpdate(
          { billingPeriod: latest.billingPeriod },
          { $set: { tariffs: { water, electricity, security, service }, 'metadata.updatedAt': now.toString() } },
          { returnDocument: 'after' },
        );
        res.status(200).json(updated);
        return;
      }

      res.status(409).json({ error: 'Latest record is not from the previous or current month' });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: message });
    }
  }
}

export default new UtilityController();
