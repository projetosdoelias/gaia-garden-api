import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
} from 'class-validator';
import { METRIC_BOUNDS, Metric } from '../environment-profile.defaults';

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

/**
 * Class-level rule placed on one property: the listed sibling properties
 * must be strictly ascending. Skipped while any of them is not a finite
 * number, since that is reported by the field's own `@IsNumber()`.
 */
export function IsStrictlyAscending(
  keys: readonly string[],
  options?: ValidationOptions,
): PropertyDecorator {
  return (target: object, propertyName: string | symbol) => {
    registerDecorator({
      name: 'isStrictlyAscending',
      target: target.constructor,
      propertyName: propertyName.toString(),
      constraints: [keys],
      options: {
        message: `thresholds must be strictly ascending: ${keys.join(' < ')}`,
        ...options,
      },
      validator: {
        validate(_value: unknown, args: ValidationArguments) {
          const object = args.object as Record<string, unknown>;
          const values = keys.map((key) => object[key]);
          if (!values.every(isFiniteNumber)) return true;
          return values.every((v, i) => i === 0 || values[i - 1] < v);
        },
      },
    });
  };
}

/**
 * The value must be within METRIC_BOUNDS for the sibling `metric`.
 * Skipped when the value is not a number or the metric is invalid
 * (both are reported by their own validators).
 */
export function IsWithinMetricBounds(
  options?: ValidationOptions,
): PropertyDecorator {
  return (target: object, propertyName: string | symbol) => {
    registerDecorator({
      name: 'isWithinMetricBounds',
      target: target.constructor,
      propertyName: propertyName.toString(),
      options,
      validator: {
        validate(value: unknown, args: ValidationArguments) {
          const { metric } = args.object as { metric?: Metric };
          const bounds = metric ? METRIC_BOUNDS[metric] : undefined;
          if (!bounds || !isFiniteNumber(value)) return true;
          return (
            (bounds.min === undefined || value >= bounds.min) &&
            (bounds.max === undefined || value <= bounds.max)
          );
        },
        defaultMessage(args: ValidationArguments) {
          const { metric } = args.object as { metric: Metric };
          const { min, max } = METRIC_BOUNDS[metric];
          const range =
            min !== undefined && max !== undefined
              ? `between ${min} and ${max}`
              : min !== undefined
                ? `>= ${min}`
                : `<= ${String(max)}`;
          return `$property for ${metric} must be ${range}`;
        },
      },
    });
  };
}
