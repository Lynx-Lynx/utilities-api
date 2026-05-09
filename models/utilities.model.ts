import mongoose from 'mongoose';

const UtilitySchema = new mongoose.Schema(
  {
    billingPeriod: {
      type: Date,
      required: true,
      unique: true,
    },
    metrics: {
      water: {
        consumption: { type: Number, required: true },
        registered: { type: Number, required: true },
        paid: { type: Number, required: true },
      },
      electricity: {
        consumption: { type: Number, required: true },
        registered: { type: Number, required: true },
      },
      paid: { type: Number, required: true },
      heating: { paid: { type: Number, required: true } },
      security: { paid: { type: Number, required: true } },
      service: { paid: { type: Number, required: true } },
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

UtilitySchema.index({ billingPeriod: -1 });

// UtilitySchema.pre('save', function(next) {
//   const m = this.metrics;
//   const sum = ['water', 'electricity', 'heating', 'security', 'service']
//     .reduce((acc, key) => acc + parseFloat(m[key]?.paid || 0), 0);

//   this.totalPaid = Number.fromString(sum.toFixed(2));
//   next();
// });

export default mongoose.model('Utilities', UtilitySchema);
