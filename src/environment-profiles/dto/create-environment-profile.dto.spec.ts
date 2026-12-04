import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import { CreateEnvironmentProfileDto } from './create-environment-profile.dto';
import { UpdateEnvironmentProfileDto } from './update-environment-profile.dto';

const vpd = {
  metric: 'VPD',
  lowMin: 0.4,
  idealMin: 0.8,
  idealMax: 1.2,
  highMax: 1.6,
};
const temperature = {
  ...vpd,
  metric: 'TEMPERATURE',
  lowMin: 18,
  idealMin: 22,
  idealMax: 28,
  highMax: 30,
};
const humidity = {
  ...vpd,
  metric: 'HUMIDITY',
  lowMin: 40,
  idealMin: 50,
  idealMax: 65,
  highMax: 75,
};

const errorsFor = async <T extends object>(
  cls: new () => T,
  body: Record<string, unknown>,
) => {
  const errors = await validate(plainToInstance(cls, body), {
    whitelist: true,
  });
  return Object.fromEntries(
    errors.map((e) => [e.property, Object.keys(e.constraints ?? {})]),
  );
};

describe('CreateEnvironmentProfileDto', () => {
  it('accepts a profile with 1 to 3 distinct metrics', async () => {
    expect(
      await errorsFor(CreateEnvironmentProfileDto, {
        name: 'Vegetative',
        ranges: [vpd],
      }),
    ).toEqual({});
    expect(
      await errorsFor(CreateEnvironmentProfileDto, {
        name: 'Vegetative',
        description: 'All metrics',
        ranges: [vpd, temperature, humidity],
      }),
    ).toEqual({});
  });

  it('rejects an empty ranges array', async () => {
    expect(
      await errorsFor(CreateEnvironmentProfileDto, { name: 'X', ranges: [] }),
    ).toEqual({ ranges: ['arrayMinSize'] });
  });

  it('rejects missing ranges', async () => {
    expect(
      (await errorsFor(CreateEnvironmentProfileDto, { name: 'X' })).ranges,
    ).toContain('isArray');
  });

  it('rejects more than 3 ranges', async () => {
    expect(
      (
        await errorsFor(CreateEnvironmentProfileDto, {
          name: 'X',
          ranges: [vpd, temperature, humidity, vpd],
        })
      ).ranges,
    ).toContain('arrayMaxSize');
  });

  it('rejects a repeated metric with a clear message', async () => {
    const errors = await validate(
      plainToInstance(CreateEnvironmentProfileDto, {
        name: 'X',
        ranges: [vpd, { ...vpd, lowMin: 0.3 }],
      }),
    );
    expect(errors).toHaveLength(1);
    expect(errors[0].constraints).toEqual({
      arrayUnique: 'ranges must not repeat a metric',
    });
  });

  it('surfaces nested range errors', async () => {
    const [error] = await validate(
      plainToInstance(CreateEnvironmentProfileDto, {
        name: 'X',
        ranges: [vpd, { ...humidity, highMax: 120 }],
      }),
    );
    expect(error.property).toBe('ranges');
    const nested = (error.children ?? []).flatMap(
      (c: ValidationError) => c.children ?? [],
    );
    expect(nested.map((n) => [n.property, n.constraints])).toEqual([
      [
        'highMax',
        {
          isWithinMetricBounds:
            'highMax for HUMIDITY must be between 0 and 100',
        },
      ],
    ]);
  });

  it('trims the name', () => {
    const dto = plainToInstance(CreateEnvironmentProfileDto, {
      name: '  Vegetative  ',
      description: '  notes ',
      ranges: [vpd],
    });
    expect(dto.name).toBe('Vegetative');
    expect(dto.description).toBe('notes');
  });

  it.each([
    ['empty', ''],
    ['whitespace only', '   '],
  ])('rejects a %s name', async (_label, name) => {
    expect(
      await errorsFor(CreateEnvironmentProfileDto, { name, ranges: [vpd] }),
    ).toEqual({ name: ['isNotEmpty'] });
  });

  it('accepts a 60-char name and rejects 61 chars', async () => {
    expect(
      await errorsFor(CreateEnvironmentProfileDto, {
        name: 'a'.repeat(60),
        ranges: [vpd],
      }),
    ).toEqual({});
    expect(
      await errorsFor(CreateEnvironmentProfileDto, {
        name: 'a'.repeat(61),
        ranges: [vpd],
      }),
    ).toEqual({ name: ['maxLength'] });
  });
});

describe('UpdateEnvironmentProfileDto', () => {
  it('accepts an empty body and a description-only body', async () => {
    expect(await errorsFor(UpdateEnvironmentProfileDto, {})).toEqual({});
    expect(
      await errorsFor(UpdateEnvironmentProfileDto, { description: null }),
    ).toEqual({});
  });

  it('rejects null name and null ranges', async () => {
    const errors = await errorsFor(UpdateEnvironmentProfileDto, {
      name: null,
      ranges: null,
    });
    expect(errors.name).toContain('isString');
    expect(errors.ranges).toContain('isArray');
  });

  it('applies the same range rules as create', async () => {
    expect(
      await errorsFor(UpdateEnvironmentProfileDto, { ranges: [] }),
    ).toEqual({ ranges: ['arrayMinSize'] });
    expect(
      await errorsFor(UpdateEnvironmentProfileDto, { ranges: [vpd, vpd] }),
    ).toEqual({ ranges: ['arrayUnique'] });
  });
});
