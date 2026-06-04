import type { Request, Response } from 'express';
import { Temporal } from '@js-temporal/polyfill';
import UtilityModel from '../models/utilities.model.js';
import { buildMetrics, resolveBillingPeriod } from '../utils/metrics.utils.js';
import type { MeterReadings, Tariffs, UtilityRecord } from '../types/utility.types.js';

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
