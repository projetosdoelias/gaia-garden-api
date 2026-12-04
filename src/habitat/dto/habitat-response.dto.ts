import { ApiProperty } from '@nestjs/swagger';
import {
  EffectiveRangeDto,
  EnvironmentProfileSummaryDto,
} from '../../environment-profiles/dto/environment-profile-response.dto';

export class HabitatResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'Tent A' })
  title!: string;

  @ApiProperty({ type: String, nullable: true, example: '80x80 tent' })
  description!: string | null;

  @ApiProperty({ type: Number, nullable: true, example: 3 })
  activeProfileId!: number | null;

  @ApiProperty({ type: EnvironmentProfileSummaryDto, nullable: true })
  activeProfile!: EnvironmentProfileSummaryDto | null;

  @ApiProperty({
    type: [EffectiveRangeDto],
    description:
      'One entry per metric (VPD, TEMPERATURE, HUMIDITY), already merged: from the active profile when it defines the metric, otherwise the system default. Use these to draw the chart bands.',
    example: [
      {
        metric: 'VPD',
        lowMin: 0.5,
        idealMin: 0.9,
        idealMax: 1.3,
        highMax: 1.7,
        source: 'profile',
      },
      {
        metric: 'TEMPERATURE',
        lowMin: 18,
        idealMin: 22,
        idealMax: 28,
        highMax: 30,
        source: 'default',
      },
      {
        metric: 'HUMIDITY',
        lowMin: 40,
        idealMin: 50,
        idealMax: 65,
        highMax: 75,
        source: 'default',
      },
    ],
  })
  effectiveRanges!: EffectiveRangeDto[];

  @ApiProperty({ example: '2026-11-28T14:30:00.000Z' })
  createdAt!: Date;

  @ApiProperty({ example: '2026-11-28T14:30:00.000Z' })
  updatedAt!: Date;
}
