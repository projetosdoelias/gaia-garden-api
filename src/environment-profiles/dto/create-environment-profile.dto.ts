import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { trimString } from '../../plant-logs/dto/create-plant-log.dto';
import { METRICS } from '../environment-profile.defaults';
import { MetricRangeDto, UNITS_NOTE } from './metric-range.dto';

export const PROFILE_NAME_MAX_LENGTH = 60;
export const PROFILE_DESCRIPTION_MAX_LENGTH = 500;
export const RANGES_MIN = 1;
export const RANGES_MAX = METRICS.length;

export const metricOf = (range: MetricRangeDto): unknown => range?.metric;
export const UNIQUE_METRIC_MESSAGE = 'ranges must not repeat a metric';

export const RANGES_EXAMPLE = [
  { metric: 'VPD', lowMin: 0.4, idealMin: 0.8, idealMax: 1.2, highMax: 1.6 },
  {
    metric: 'TEMPERATURE',
    lowMin: 18,
    idealMin: 22,
    idealMax: 28,
    highMax: 30,
  },
  { metric: 'HUMIDITY', lowMin: 40, idealMin: 50, idealMax: 65, highMax: 75 },
];

export class CreateEnvironmentProfileDto {
  @ApiProperty({
    description:
      'Profile name, unique among your profiles (case-insensitive). Trimmed.',
    example: 'Vegetative',
    maxLength: PROFILE_NAME_MAX_LENGTH,
  })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(PROFILE_NAME_MAX_LENGTH)
  name!: string;

  @ApiProperty({
    description: 'Optional free-text description. Trimmed.',
    example: 'Targets for the vegetative stage.',
    maxLength: PROFILE_DESCRIPTION_MAX_LENGTH,
    required: false,
  })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(PROFILE_DESCRIPTION_MAX_LENGTH)
  description?: string;

  @ApiProperty({
    description: `Target ranges, 1 to 3 items, at most one per metric. Metrics left out fall back to the system defaults. ${UNITS_NOTE}`,
    type: [MetricRangeDto],
    minItems: RANGES_MIN,
    maxItems: RANGES_MAX,
    example: RANGES_EXAMPLE,
  })
  @IsArray()
  @ArrayMinSize(RANGES_MIN)
  @ArrayMaxSize(RANGES_MAX)
  @ArrayUnique(metricOf, { message: UNIQUE_METRIC_MESSAGE })
  @ValidateNested({ each: true })
  @Type(() => MetricRangeDto)
  ranges!: MetricRangeDto[];
}
