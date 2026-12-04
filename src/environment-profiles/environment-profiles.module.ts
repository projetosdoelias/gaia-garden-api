import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { EnvironmentProfilesController } from './environment-profiles.controller';
import { EnvironmentProfilesService } from './environment-profiles.service';

@Module({
  imports: [PrismaModule],
  controllers: [EnvironmentProfilesController],
  providers: [EnvironmentProfilesService],
})
export class EnvironmentProfilesModule {}
