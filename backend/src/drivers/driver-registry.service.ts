import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import type { Driver } from './types/driver.interface';
import { DatakomDriver } from './datakom/datakom.driver';
import { NetPingDriver } from './netping/netping.driver';
import { OnvifDriver } from './onvif/onvif.driver';
import { SimulatorDriver } from './simulator/simulator.driver';

/**
 * Реестр всех драйверов, зарегистрированных в системе.
 * Чтобы добавить производителя: реализовать Driver в новой папке drivers/<key>/
 * и добавить его сюда — остальной код (nodes/devices/конфигуратор) трогать не нужно.
 */
@Injectable()
export class DriverRegistryService implements OnModuleInit {
  private readonly drivers = new Map<string, Driver>();

  constructor(
    private readonly netPingDriver: NetPingDriver,
    private readonly onvifDriver: OnvifDriver,
    private readonly datakomDriver: DatakomDriver,
    private readonly simulatorDriver: SimulatorDriver,
  ) {}

  onModuleInit() {
    this.register(this.netPingDriver);
    this.register(this.onvifDriver);
    this.register(this.datakomDriver);
    this.register(this.simulatorDriver);
  }

  private register(driver: Driver) {
    this.drivers.set(driver.key, driver);
  }

  list(): Driver[] {
    return Array.from(this.drivers.values());
  }

  get(key: string): Driver {
    const driver = this.drivers.get(key);
    if (!driver) {
      throw new NotFoundException(`Драйвер "${key}" не зарегистрирован`);
    }
    return driver;
  }
}
