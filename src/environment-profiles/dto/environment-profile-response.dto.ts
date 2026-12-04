import { ApiProperty } from '@nestjs/swagger';
import { Metric } from '../environment-profile.defaults';
import type { RangeSource } from '../environment-profile.defaults';
import { UNITS_NOTE } from './metric-range.dto';

export class MetricRangeResponseDto {
  @ApiProperty({
    enum: Metric,
    example: Metric.VPD,
    description: UNITS_NOTE,
  })
  metric!: Metric;

  @ApiProperty({ example: 0.4, description: 'Below: TOO_LOW' })
  lowMin!: number;

  @ApiProperty({ example: 0.8, description: 'lowMin..idealMin: LOW' })
  idealMin!: number;

  @ApiProperty({ example: 1.2, description: 'idealMin..idealMax: IDEAL' })
  idealMax!: number;

  @ApiProperty({
    example: 1.6,
    description: 'idealMax..highMax: HIGH; above: CRITICAL',
  })
  highMax!: number;
}

export class EffectiveRangeDto extends MetricRangeResponseDto {
  @ApiProperty({
    enum: ['profile', 'default'],
    example: 'profile',
    description:
      'profile: taken from the habitat active profile; default: system default (the profile has no range for this metric, or no profile is active)',
  })
  source!: RangeSource;
}

export class EnvironmentProfileSummaryDto {
  @ApiProperty({ example: 3 })
  id!: number;

  @ApiProperty({ example: 'Vegetative' })
  name!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Targets for the vegetative stage.',
  })
  description!: string | null;

  @ApiProperty({ type: [MetricRangeResponseDto] })
  ranges!: MetricRangeResponseDto[];
}

export class EnvironmentProfileResponseDto extends EnvironmentProfileSummaryDto {
  @ApiProperty({ example: '2026-11-28T14:30:00.000Z' })
  createdAt!: Date;

  @ApiProperty({ example: '2026-11-28T14:30:00.000Z' })
  updatedAt!: Date;
}

export class EnvironmentProfileDeletedResponseDto {
  @ApiProperty({ example: true })
  deleted!: boolean;
}
