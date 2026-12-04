import { Metric } from '../generated/prisma/enums';

export { Metric };

/**
 * Units are fixed and match telemetry: VPD in kPa, TEMPERATURE in °C,
 * HUMIDITY in % RH. The API never converts units.
 */
export const METRIC_UNITS: Record<Metric, string> = {
  [Metric.VPD]: 'kPa',
  [Metric.TEMPERATURE]: '°C',
  [Metric.HUMIDITY]: '%',
};

/** Band thresholds; must be strictly ascending. */
export interface MetricThresholds {
  lowMin: number; // below: TOO_LOW
  idealMin: number; // lowMin..idealMin: LOW
  idealMax: number; // idealMin..idealMax: IDEAL
  highMax: number; // idealMax..highMax: HIGH; above: CRITICAL
}

export interface MetricRangeValues extends MetricThresholds {
  metric: Metric;
}

export type RangeSource = 'profile' | 'default';

export interface EffectiveRange extends MetricRangeValues {
  source: RangeSource;
}

export const THRESHOLD_KEYS = [
  'lowMin',
  'idealMin',
  'idealMax',
  'highMax',
] as const satisfies readonly (keyof MetricThresholds)[];

/** Metrics in display order (matches the enum declaration order). */
export const METRICS: Metric[] = [
  Metric.VPD,
  Metric.TEMPERATURE,
  Metric.HUMIDITY,
];

/** System defaults used when a habitat has no active profile for a metric. */
export const DEFAULT_METRIC_RANGES: Record<Metric, MetricThresholds> = {
  [Metric.VPD]: { lowMin: 0.4, idealMin: 0.8, idealMax: 1.2, highMax: 1.6 },
  [Metric.TEMPERATURE]: { lowMin: 18, idealMin: 22, idealMax: 28, highMax: 30 },
  [Metric.HUMIDITY]: { lowMin: 40, idealMin: 50, idealMax: 65, highMax: 75 },
};

/** Allowed value bounds per metric (inclusive). Missing side = unbounded. */
export const METRIC_BOUNDS: Record<Metric, { min?: number; max?: number }> = {
  [Metric.VPD]: { min: 0 },
  [Metric.TEMPERATURE]: {},
  [Metric.HUMIDITY]: { min: 0, max: 100 },
};

export function getDefaultRanges(): MetricRangeValues[] {
  return METRICS.map((metric) => ({
    metric,
    ...DEFAULT_METRIC_RANGES[metric],
  }));
}

/**
 * One entry per metric: from the profile when it defines that metric,
 * otherwise from the system defaults.
 */
export function resolveEffectiveRanges(
  profileRanges?: readonly MetricRangeValues[] | null,
): EffectiveRange[] {
  return METRICS.map((metric) => {
    const own = profileRanges?.find((r) => r.metric === metric);
    const thresholds = own ?? DEFAULT_METRIC_RANGES[metric];
    return {
      metric,
      lowMin: thresholds.lowMin,
      idealMin: thresholds.idealMin,
      idealMax: thresholds.idealMax,
      highMax: thresholds.highMax,
      source: own ? 'profile' : 'default',
    };
  });
}
