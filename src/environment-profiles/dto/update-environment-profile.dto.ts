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
import { IsOptionalNotNull } from '../../plant-logs/dto/plant-log.validators';
import {
  metricOf,
  PROFILE_DESCRIPTION_MAX_LENGTH,
  PROFILE_NAME_MAX_LENGTH,
  RANGES_EXAMPLE,
  RANGES_MAX,
  RANGES_MIN,
  UNIQUE_METRIC_MESSAGE,
} from './create-environment-profile.dto';
import { MetricRangeDto, UNITS_NOTE } from './metric-range.dto';

export class UpdateEnvironmentProfileDto {
  @ApiProperty({
    description:
      'New name, unique among your profiles (case-insensitive). Cannot be null.',
    example: 'Flowering',
    maxLength: PROFILE_NAME_MAX_LENGTH,
    required: false,
  })
  @IsOptionalNotNull()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(PROFILE_NAME_MAX_LENGTH)
  name?: string;

  @ApiProperty({
    description: 'New description. Send null to clear it.',
    example: 'Targets for the flowering stage.',
    maxLength: PROFILE_DESCRIPTION_MAX_LENGTH,
    nullable: true,
    required: false,
  })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(PROFILE_DESCRIPTION_MAX_LENGTH)
  description?: string | null;

  @ApiProperty({
    description: `When sent, REPLACES all ranges of the profile (1 to 3 items, at most one per metric). Omit it to keep the current ranges. ${UNITS_NOTE}`,
    type: [MetricRangeDto],
    minItems: RANGES_MIN,
    maxItems: RANGES_MAX,
    example: RANGES_EXAMPLE.slice(0, 1),
    required: false,
  })
  @IsOptionalNotNull()
  @IsArray()
  @ArrayMinSize(RANGES_MIN)
  @ArrayMaxSize(RANGES_MAX)
  @ArrayUnique(metricOf, { message: UNIQUE_METRIC_MESSAGE })
  @ValidateNested({ each: true })
  @Type(() => MetricRangeDto)
  ranges?: MetricRangeDto[];
}
