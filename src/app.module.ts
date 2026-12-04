import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { HabitatModule } from './habitat/habitat.module';
import { PrismaModule } from './prisma/prisma.module';
import { TelemetryModule } from './telemetry/telemetry.module';
import { ApiKeyModule } from './api-key/api-key.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { PlantsModule } from './plants/plants.module';
import { EventsModule } from './events/events.module';
import { PlantLogsModule } from './plant-logs/plant-logs.module';
import { EnvironmentProfilesModule } from './environment-profiles/environment-profiles.module';

@Module({
  imports: [
    HabitatModule,
    PrismaModule,
    TelemetryModule,
    ApiKeyModule,
    AuthModule,
    UsersModule,
    PlantsModule,
    EventsModule,
    PlantLogsModule,
    EnvironmentProfilesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
