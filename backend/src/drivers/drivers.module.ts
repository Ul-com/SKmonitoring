import { Module } from '@nestjs/common';
import { DatakomDriver } from './datakom/datakom.driver';
import { DriverRegistryService } from './driver-registry.service';
import { DriversController } from './drivers.controller';
import { NetPingDriver } from './netping/netping.driver';
import { OnvifDriver } from './onvif/onvif.driver';
import { SimulatorDriver } from './simulator/simulator.driver';

@Module({
  controllers: [DriversController],
  providers: [DriverRegistryService, NetPingDriver, OnvifDriver, DatakomDriver, SimulatorDriver],
  exports: [DriverRegistryService],
})
export class DriversModule {}
