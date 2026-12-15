import { Temporal } from '@js-temporal/polyfill';
import type {
  BillingPeriodResolution,
  FlatMetric,
  MeterMetric,
  MeterReadings,
  MeterType,
  Metrics,
  UtilityRecord,
  UtilityUpdate,
} from '../types/utility.types.js';

const METERS: MeterType[] = ['water', 'electricity'];
const UNITS: Record<MeterType, string> = { water: 'm³', electricity: 'kWh' };

const toFixedDecimals = (num: number, type: string): number => +num.toFixed(type === 'water' ? 3 : 2);

export function meterMetric(reading: number, prevReading: number, tariff: number, type: MeterType): MeterMetric {
  const consumption = toFixedDecimals(reading - prevReading, type);
  return {
    consumption,
    registered: reading,
    paid: toFixedDecimals(consumption * tariff, 'currency'),
  };
}

export function calculateMeterMetric(currentReading: number, prev: UtilityRecord, type: MeterType): MeterMetric {
  return meterMetric(currentReading, prev.metrics[type].registered, prev.tariffs[type], type);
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

type PaidAmount = { paid?: number | null } | null | undefined;

export function calculateTotalPaid(metrics: Partial<Record<keyof Metrics, PaidAmount>> | null | undefined): number {
  const m = metrics;
  return Number(
    (
      (m?.water?.paid ?? 0) +
      (m?.electricity?.paid ?? 0) +
      (m?.heating?.paid ?? 0) +
      (m?.security?.paid ?? 0) +
      (m?.service?.paid ?? 0)
    ).toFixed(2),
  );
}

export function sameMetrics(a: Metrics, b: Metrics): boolean {
  const sameMeter = (x: MeterMetric, y: MeterMetric) =>
    x.consumption === y.consumption && x.registered === y.registered && x.paid === y.paid;
  return (
    sameMeter(a.water, b.water) &&
    sameMeter(a.electricity, b.electricity) &&
    a.heating.paid === b.heating.paid &&
    a.security.paid === b.security.paid &&
    a.service.paid === b.service.paid
  );
}

/**
 * Lists readings in an edit that fall outside the neighbouring months' readings,
 * which would make one of the two months' consumption negative.
 */
export function findReadingErrors(
  edit: MeterReadings,
  previous: UtilityRecord | null,
  next: UtilityRecord | null,
): string[] {
  const errors: string[] = [];
  for (const type of METERS) {
    const label = type === 'water' ? 'Water' : 'Electricity';
    const min = previous?.metrics?.[type]?.registered;
    const max = next?.metrics?.[type]?.registered;
    if (min !== undefined && edit[type] < min) {
      errors.push(`${label} reading can't be lower than ${previous?.billingPeriod}'s (${min} ${UNITS[type]}).`);
    }
    if (max !== undefined && edit[type] > max) {
      errors.push(`${label} reading can't be higher than ${next?.billingPeriod}'s (${max} ${UNITS[type]}).`);
    }
  }
  return errors;
}

/**
 * Works out a month's metrics after an edit.
 *
 * Only figures the edit touches are recalculated. Stored history comes from real bills and
 * doesn't always match the formulas exactly, so untouched amounts are kept as they are.
 * The first record is the starting reading: there is no earlier month to compare it with,
 * so its consumption and charges stay 0.
 */
export function applyEdit(record: UtilityRecord, edit: UtilityUpdate, previous: UtilityRecord | null): Metrics {
  const { metrics, tariffs } = record;

  const meter = (type: MeterType): MeterMetric => {
    if (edit[type] === metrics[type].registered && edit.tariffs[type] === tariffs[type]) return metrics[type];
    if (!previous) return { consumption: 0, registered: edit[type], paid: 0 };
    return meterMetric(edit[type], previous.metrics[type].registered, edit.tariffs[type], type);
  };

  const flat = (type: 'security' | 'service'): FlatMetric =>
    !previous || edit.tariffs[type] === tariffs[type] ? metrics[type] : { paid: edit.tariffs[type] };

  return {
    water: meter('water'),
    electricity: meter('electricity'),
    heating: { paid: edit.heating },
    security: flat('security'),
    service: flat('service'),
  };
}

/**
 * A month's consumption is its reading minus the previous month's, so changing a reading
 * also changes the following month. Returns that month's new metrics, or null if no
 * reading changed.
 */
export function recalculateNext(next: UtilityRecord, before: Metrics, after: Metrics): Metrics | null {
  const changed = METERS.filter((type) => before[type].registered !== after[type].registered);
  if (!changed.length) return null;

  const metrics = { ...next.metrics };
  for (const type of changed) {
    metrics[type] = meterMetric(next.metrics[type].registered, after[type].registered, next.tariffs[type], type);
  }
  return metrics;
}

export function resolveBillingPeriod(latestBillingPeriod: string): BillingPeriodResolution {
  const currBillingPeriod = Temporal.Now.plainDateISO().subtract({ months: 1 }).toPlainYearMonth();
  const prevYM = Temporal.PlainYearMonth.from(latestBillingPeriod);
  const diff = prevYM.until(currBillingPeriod, { largestUnit: 'months' });

  if (diff.months === 1) return 'create';
  if (diff.months === 0) return 'update';
  return 'conflict';
}
