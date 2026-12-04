import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNumber } from 'class-validator';
import { Metric, THRESHOLD_KEYS } from '../environment-profile.defaults';
import {
  IsStrictlyAscending,
  IsWithinMetricBounds,
} from './metric-range.validators';

const finite = { allowNaN: false, allowInfinity: false };

export const UNITS_NOTE =
  'Units: VPD in kPa, TEMPERATURE in °C, HUMIDITY in % RH (0-100).';

/**
 * Target bands for one metric:
 * < lowMin TOO_LOW, lowMin..idealMin LOW, idealMin..idealMax IDEAL,
 * idealMax..highMax HIGH, > highMax CRITICAL.
 */
export class MetricRangeDto {
  @ApiProperty({
    enum: Metric,
    example: Metric.VPD,
    description: `Metric this range applies to. ${UNITS_NOTE}`,
  })
  @IsEnum(Metric)
  metric!: Metric;

  @ApiProperty({
    example: 0.4,
    description: 'Below this value: TOO_LOW. Same unit as the metric.',
  })
  @IsNumber(finite)
  @IsWithinMetricBounds()
  lowMin!: number;

  @ApiProperty({
    example: 0.8,
    description: 'lowMin..idealMin: LOW. Must be greater than lowMin.',
  })
  @IsNumber(finite)
  @IsWithinMetricBounds()
  idealMin!: number;

  @ApiProperty({
    example: 1.2,
    description: 'idealMin..idealMax: IDEAL. Must be greater than idealMin.',
  })
  @IsNumber(finite)
  @IsWithinMetricBounds()
  idealMax!: number;

  @ApiProperty({
    example: 1.6,
    description:
      'idealMax..highMax: HIGH; above: CRITICAL. Must be greater than idealMax.',
  })
  @IsNumber(finite)
  @IsWithinMetricBounds()
  @IsStrictlyAscending(THRESHOLD_KEYS)
  highMax!: number;
}
