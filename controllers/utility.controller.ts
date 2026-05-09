import type { Request, Response } from 'express';
import UtilityModel from '../models/utilities.model.js';

class UtilityController {
  public async createUtility (req: Request, res: Response): Promise<void> {
    try {
      const { year, month, metrics } = req.body;
      // Build billing date from provided year/month values.
      const monthIndex = new Date(`${month} 1`).getMonth();
      const billingDate = new Date(year, monthIndex, 1);
      const previousMonthDate = new Date(year, monthIndex - 1, 1);

      const previousMonthRecord = await UtilityModel.findOne({
        billingPeriod: { $gte: previousMonthDate, $lt: billingDate },
      });

      if (!previousMonthRecord) {
        throw new Error('No previous payment records');
      }

      const entry = new UtilityModel({ billingPeriod: billingDate, metrics });
      await entry.save();

      res.status(201).json(entry);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ error: message });
    }
  };

  public async getAllUtilities(_req: Request, res: Response): Promise<void> {
    try {
      const history = await UtilityModel.find().sort({ billingPeriod: -1 });
      res.status(200).json(history);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: message });
    }
  };
}

export default new UtilityController();
