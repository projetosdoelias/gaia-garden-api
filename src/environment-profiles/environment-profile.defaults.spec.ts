import {
  DEFAULT_METRIC_RANGES,
  getDefaultRanges,
  Metric,
  resolveEffectiveRanges,
} from './environment-profile.defaults';

const vpd = {
  metric: Metric.VPD,
  lowMin: 0.5,
  idealMin: 0.9,
  idealMax: 1.3,
  highMax: 1.7,
};
const temperature = {
  metric: Metric.TEMPERATURE,
  lowMin: 15,
  idealMin: 20,
  idealMax: 26,
  highMax: 29,
};
const humidity = {
  metric: Metric.HUMIDITY,
  lowMin: 35,
  idealMin: 45,
  idealMax: 60,
  highMax: 70,
};

describe('DEFAULT_METRIC_RANGES', () => {
  it('holds the agreed defaults (VPD kPa, TEMPERATURE °C, HUMIDITY %)', () => {
    expect(DEFAULT_METRIC_RANGES).toEqual({
      VPD: { lowMin: 0.4, idealMin: 0.8, idealMax: 1.2, highMax: 1.6 },
      TEMPERATURE: { lowMin: 18, idealMin: 22, idealMax: 28, highMax: 30 },
      HUMIDITY: { lowMin: 40, idealMin: 50, idealMax: 65, highMax: 75 },
    });
  });

  it('getDefaultRanges lists every metric in enum order', () => {
    expect(getDefaultRanges().map((r) => r.metric)).toEqual([
      Metric.VPD,
      Metric.TEMPERATURE,
      Metric.HUMIDITY,
    ]);
  });
});

describe('resolveEffectiveRanges', () => {
  it('uses the profile for every metric when it defines all three', () => {
    // Given out of order, returned in enum order.
    expect(resolveEffectiveRanges([humidity, vpd, temperature])).toEqual([
      { ...vpd, source: 'profile' },
      { ...temperature, source: 'profile' },
      { ...humidity, source: 'profile' },
    ]);
  });

  it('falls back to defaults for metrics a partial profile leaves out', () => {
    expect(resolveEffectiveRanges([vpd])).toEqual([
      { ...vpd, source: 'profile' },
      {
        metric: Metric.TEMPERATURE,
        ...DEFAULT_METRIC_RANGES.TEMPERATURE,
        source: 'default',
      },
      {
        metric: Metric.HUMIDITY,
        ...DEFAULT_METRIC_RANGES.HUMIDITY,
        source: 'default',
      },
    ]);
  });

  it.each([
    ['undefined', undefined],
    ['null', null],
    ['an empty list', []],
  ])('returns all defaults for %s (no profile)', (_label, ranges) => {
    expect(resolveEffectiveRanges(ranges)).toEqual(
      getDefaultRanges().map((r) => ({ ...r, source: 'default' })),
    );
  });

  it('never leaks extra fields from the profile rows', () => {
    const [first] = resolveEffectiveRanges([
      { ...vpd, id: 9, profileId: 3 } as typeof vpd,
    ]);
    expect(Object.keys(first).sort()).toEqual(
      ['highMax', 'idealMax', 'idealMin', 'lowMin', 'metric', 'source'].sort(),
    );
  });
});
