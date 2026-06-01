import mongoose from 'mongoose';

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
  const m = this.metrics;
  this.totalPaid = Number(
    (
      (m?.water?.paid ?? 0) +
      (m?.electricity?.paid ?? 0) +
      (m?.heating?.paid ?? 0) +
      (m?.security?.paid ?? 0) +
      (m?.service?.paid ?? 0)
    ).toFixed(2),
  );
});

UtilitySchema.index({ billingPeriod: -1 });

export default mongoose.model('Utilities', UtilitySchema);
