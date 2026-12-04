import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { MetricRangeDto } from './metric-range.dto';
import { IsStrictlyAscending } from './metric-range.validators';

const errorsFor = async (body: Record<string, unknown>) => {
  const errors = await validate(plainToInstance(MetricRangeDto, body));
  return Object.fromEntries(
    errors.map((e) => [e.property, Object.keys(e.constraints ?? {})]),
  );
};

const ASCENDING_MESSAGE =
  'thresholds must be strictly ascending: lowMin < idealMin < idealMax < highMax';

const vpd = {
  metric: 'VPD',
  lowMin: 0.4,
  idealMin: 0.8,
  idealMax: 1.2,
  highMax: 1.6,
};

describe('IsStrictlyAscending (MetricRangeDto)', () => {
  it('accepts strictly ascending thresholds', async () => {
    expect(await errorsFor(vpd)).toEqual({});
  });

  it.each([
    ['lowMin = idealMin', { lowMin: 0.8 }],
    ['idealMin = idealMax', { idealMin: 1.2 }],
    ['idealMax = highMax', { idealMax: 1.6 }],
    ['lowMin > idealMin', { lowMin: 1 }],
    ['idealMin > idealMax', { idealMin: 1.3 }],
    ['idealMax > highMax', { highMax: 1.1 }],
    [
      'fully reversed',
      { lowMin: 1.6, idealMin: 1.2, idealMax: 0.8, highMax: 0.4 },
    ],
  ])('rejects %s', async (_label, override) => {
    const errors = await validate(
      plainToInstance(MetricRangeDto, { ...vpd, ...override }),
    );
    expect(errors).toHaveLength(1);
    expect(errors[0].property).toBe('highMax');
    expect(errors[0].constraints).toEqual({
      isStrictlyAscending: ASCENDING_MESSAGE,
    });
  });

  it.each(['lowMin', 'idealMin', 'idealMax', 'highMax'])(
    'reports only the type error when %s is missing',
    async (key) => {
      const body: Record<string, unknown> = { ...vpd };
      delete body[key];
      expect(await errorsFor(body)).toEqual({ [key]: ['isNumber'] });
    },
  );

  it('rejects non-numeric strings and NaN-like values', async () => {
    expect(await errorsFor({ ...vpd, idealMin: '0.8' })).toEqual({
      idealMin: ['isNumber'],
    });
  });

  it('is reusable on any class with arbitrary keys', async () => {
    class Window {
      a!: number;
      @IsStrictlyAscending(['a', 'b'])
      b!: number;
    }
    expect(await validate(plainToInstance(Window, { a: 1, b: 2 }))).toEqual([]);
    const [error] = await validate(plainToInstance(Window, { a: 2, b: 2 }));
    expect(error.constraints).toEqual({
      isStrictlyAscending: 'thresholds must be strictly ascending: a < b',
    });
  });
});

describe('IsWithinMetricBounds (MetricRangeDto)', () => {
  const humidity = {
    metric: 'HUMIDITY',
    lowMin: 40,
    idealMin: 50,
    idealMax: 65,
    highMax: 75,
  };

  it('accepts humidity at the 0 and 100 edges', async () => {
    expect(await errorsFor({ ...humidity, lowMin: 0, highMax: 100 })).toEqual(
      {},
    );
  });

  it('rejects humidity below 0', async () => {
    const errors = await validate(
      plainToInstance(MetricRangeDto, { ...humidity, lowMin: -1 }),
    );
    expect(errors.map((e) => e.constraints)).toEqual([
      {
        isWithinMetricBounds: 'lowMin for HUMIDITY must be between 0 and 100',
      },
    ]);
  });

  it('rejects humidity above 100', async () => {
    expect(await errorsFor({ ...humidity, highMax: 101 })).toEqual({
      highMax: ['isWithinMetricBounds'],
    });
  });

  it('rejects negative VPD', async () => {
    const errors = await validate(
      plainToInstance(MetricRangeDto, { ...vpd, lowMin: -0.1 }),
    );
    expect(errors.map((e) => e.constraints)).toEqual([
      { isWithinMetricBounds: 'lowMin for VPD must be >= 0' },
    ]);
  });

  it('does not bound temperature (°C), including below zero', async () => {
    expect(
      await errorsFor({
        metric: 'TEMPERATURE',
        lowMin: -5,
        idealMin: 0,
        idealMax: 45,
        highMax: 120,
      }),
    ).toEqual({});
  });

  it('rejects an unknown metric', async () => {
    expect(await errorsFor({ ...vpd, metric: 'CO2' })).toEqual({
      metric: ['isEnum'],
    });
  });
});
