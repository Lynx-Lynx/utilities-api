import mongoose from 'mongoose';
import { calculateTotalPaid } from '../utils/metrics.utils.js';

const UtilitySchema = new mongoose.Schema(
  {
    billingPeriod: {
      type: String,
      required: true,
      unique: true,
      match: /^\d{4}-\d{2}$/,
    },
    metrics: {
      water: {
        consumption: { type: Number },
        registered: { type: Number },
        paid: { type: Number },
      },
      electricity: {
        consumption: { type: Number },
        registered: { type: Number },
        paid: { type: Number },
      },
      heating: { paid: { type: Number } },
      security: { paid: { type: Number } },
      service: { paid: { type: Number } },
    },
    tariffs: {
      water: { type: Number, required: true },
      electricity: { type: Number, required: true },
      security: { type: Number, required: true },
      service: { type: Number, required: true },
    },
    totalPaid: { type: Number, required: false },
    status: { type: String, enum: ['pending', 'paid'], default: 'pending' },
    metadata: {
      createdAt: { type: Date, default: Date.now },
      updatedAt: { type: Date, default: Date.now },
    },
  },
  {
    collection: 'utilities',
  },
);

UtilitySchema.pre('save', async function () {
  this.totalPaid = calculateTotalPaid(this.metrics);
});

UtilitySchema.index({ billingPeriod: -1 });

export default mongoose.model('Utilities', UtilitySchema);
