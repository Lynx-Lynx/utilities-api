import { Temporal } from '@js-temporal/polyfill';
import type {
  BillingPeriodResolution,
  MeterMetric,
  MeterReadings,
  Metrics,
  UtilityRecord,
} from '../types/utility.types.js';

const toFixedTwoDecimals = (num: number): number => +num.toFixed(2);

export function calculateMeterMetric(
  currentReading: number,
  prev: UtilityRecord,
  type: 'water' | 'electricity',
): MeterMetric {
  const prevReading = prev.metrics[type].registered;
  const consumption = currentReading - prevReading;
  return {
    consumption,
    registered: currentReading,
    paid: toFixedTwoDecimals(consumption * prev.tariffs[type]),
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
