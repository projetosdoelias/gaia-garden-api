import { ApiProperty } from '@nestjs/swagger';
import { IsDefined, IsInt, Min, ValidateIf } from 'class-validator';

export class SetActiveProfileDto {
  @ApiProperty({
    description:
      'Id of one of your environment profiles, or null to clear it (system defaults apply).',
    type: Number,
    nullable: true,
    example: 3,
  })
  @IsDefined({ message: 'profileId is required (use null to clear it)' })
  @ValidateIf((o: SetActiveProfileDto) => o.profileId !== null)
  @IsInt()
  @Min(1)
  profileId!: number | null;
}
