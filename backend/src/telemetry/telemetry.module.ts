import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { DevicesModule } from '@/devices/devices.module';
import { TelemetryProcessor } from './telemetry.processor';
import { TelemetryScheduler } from './telemetry.scheduler';
import { TELEMETRY_QUEUE } from './telemetry.constants';

@Module({
  imports: [BullModule.registerQueue({ name: TELEMETRY_QUEUE }), DevicesModule],
  providers: [TelemetryScheduler, TelemetryProcessor],
})
export class TelemetryModule {}
