export interface MeterMetric {
  consumption: number;
  registered: number;
  paid: number;
}

export interface FlatMetric {
  paid: number;
}

export interface Metrics {
  water: MeterMetric;
  electricity: MeterMetric;
  heating: FlatMetric;
  security: FlatMetric;
  service: FlatMetric;
}

export interface Tariffs {
  water: number;
  electricity: number;
  security: number;
  service: number;
}

export interface UtilityRecord {
  _id?: string;
  billingPeriod: string;
  metrics: Metrics;
  metadata?: {createdAt?: string; updatedAt?: string};
  status: 'pending' | 'paid';
  tariffs: Tariffs;
  totalPaid: number;
}

export interface MeterReadings {
  water: number;
  electricity: number;
  heating: number;
}

export type BillingPeriodResolution = 'create' | 'update' | 'conflict';
