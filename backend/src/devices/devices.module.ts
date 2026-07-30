import { Module } from '@nestjs/common';
import { AlertsModule } from '@/alerts/alerts.module';
import { DriversModule } from '@/drivers/drivers.module';
import { DeviceTypesController } from './device-types.controller';
import { DevicesController } from './devices.controller';
import { DevicesService } from './devices.service';

@Module({
  imports: [DriversModule, AlertsModule],
  controllers: [DevicesController, DeviceTypesController],
  providers: [DevicesService],
  exports: [DevicesService],
})
export class DevicesModule {}
