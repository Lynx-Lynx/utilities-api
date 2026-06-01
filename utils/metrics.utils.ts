import { Temporal } from '@js-temporal/polyfill';
import type {
  BillingPeriodResolution,
  MeterMetric,
  MeterReadings,
  Metrics,
  UtilityRecord,
} from '../types/utility.types.js';

const toFixedDecimals = (num: number, type: string): number => +num.toFixed(type === 'water' ? 3 : 2);

export function calculateMeterMetric(
  currentReading: number,
  prev: UtilityRecord,
  type: 'water' | 'electricity',
): MeterMetric {
  const prevReading = prev.metrics[type].registered;
  const consumption = toFixedDecimals(currentReading - prevReading, type);
  return {
    consumption,
    registered: currentReading,
    paid: toFixedDecimals(consumption * prev.tariffs[type], 'currency'),
  };
}

export function buildMetrics(readings: MeterReadings, prev: UtilityRecord): Metrics {
  return {
    water: calculateMeterMetric(readings.water, prev, 'water'),
    electricity: calculateMeterMetric(readings.electricity, prev, 'electricity'),
    heating: { paid: readings.heating },
    security: { paid: prev.tariffs.security },
    service: { paid: prev.tariffs.service },
  };
}

export function resolveBillingPeriod(latestBillingPeriod: string): BillingPeriodResolution {
  const currBillingPeriod = Temporal.Now.plainDateISO().subtract({ months: 1 }).toPlainYearMonth();
  const prevYM = Temporal.PlainYearMonth.from(latestBillingPeriod);
  const diff = prevYM.until(currBillingPeriod, { largestUnit: 'months' });

  if (diff.months === 1) return 'create';
  if (diff.months === 0) return 'update';
  return 'conflict';
}
