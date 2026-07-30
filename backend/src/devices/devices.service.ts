import { Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import { DriverRegistryService } from '@/drivers/driver-registry.service';
import { AlertsService } from '@/alerts/alerts.service';
import type { AuthenticatedUser } from '@/auth/types/authenticated-user.type';
import { ControlDeviceDto } from './dto/control-device.dto';
import { CreateDeviceDto } from './dto/create-device.dto';
import { UpdateDeviceDto } from './dto/update-device.dto';

const DEVICE_INCLUDE = { deviceType: true, driver: true } as const;

@Injectable()
export class DevicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly driverRegistry: DriverRegistryService,
    private readonly events: EventEmitter2,
    private readonly alertsService: AlertsService,
  ) {}

  findAll(nodeId?: string) {
    return this.prisma.device.findMany({
      where: nodeId ? { nodeId } : undefined,
      include: DEVICE_INCLUDE,
      orderBy: { name: 'asc' },
    });
  }

  /** Только id — для фонового опроса телеметрии, чтобы не тянуть лишние связи. */
  async listIds(): Promise<string[]> {
    const devices = await this.prisma.device.findMany({ select: { id: true } });
    return devices.map((d) => d.id);
  }

  /** Устройство недоступно (не отвечает драйверу) — используется фоновым опросом при ошибке. */
  async markOffline(id: string) {
    await this.prisma.device.update({ where: { id }, data: { status: 'OFFLINE' } }).catch(() => undefined);
  }

  async findOne(id: string) {
    const device = await this.prisma.device.findUnique({ where: { id }, include: DEVICE_INCLUDE });
    if (!device) {
      throw new NotFoundException('Устройство не найдено');
    }
    return device;
  }

  create(dto: CreateDeviceDto) {
    return this.prisma.device.create({
      data: {
        nodeId: dto.nodeId,
        deviceTypeId: dto.deviceTypeId,
        driverId: dto.driverId,
        name: dto.name,
        connection: dto.connection as Prisma.InputJsonValue,
      },
      include: DEVICE_INCLUDE,
    });
  }

  async update(id: string, dto: UpdateDeviceDto) {
    await this.findOne(id);
    return this.prisma.device.update({
      where: { id },
      data: {
        name: dto.name,
        deviceTypeId: dto.deviceTypeId,
        driverId: dto.driverId,
        connection: dto.connection as Prisma.InputJsonValue | undefined,
      },
      include: DEVICE_INCLUDE,
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.device.delete({ where: { id } });
  }

  /** Шаг "Проверить соединение" для уже сохранённого устройства. */
  async testConnection(id: string) {
    const device = await this.findOne(id);
    const driver = this.driverRegistry.get(device.driver.key);
    return driver.testConnection(device.connection as Record<string, unknown>);
  }

  /** Опрашивает устройство и сохраняет снимок состояния + историю метрик. */
  async refreshState(id: string) {
    const device = await this.findOne(id);
    const driver = this.driverRegistry.get(device.driver.key);
    const state = await driver.readState(device.connection as Record<string, unknown>);

    const updated = await this.prisma.device.update({
      where: { id },
      data: { state: state as Prisma.InputJsonValue, status: 'ONLINE', lastSeenAt: new Date() },
      include: DEVICE_INCLUDE,
    });

    const metricEntries = Object.entries(state).map(([metricKey, value]) => ({
      deviceId: id,
      metricKey,
      valueNum: typeof value === 'number' ? value : null,
      valueText: typeof value === 'string' ? value : null,
      valueBool: typeof value === 'boolean' ? value : null,
    }));
    if (metricEntries.length > 0) {
      await this.prisma.deviceMetric.createMany({ data: metricEntries });
    }

    this.events.emit('device.state.updated', { deviceId: id, nodeId: device.nodeId, state });

    await this.alertsService.evaluate(
      { id: device.id, nodeId: device.nodeId, deviceTypeId: device.deviceTypeId },
      state,
    );

    return updated;
  }

  /** Выполнение команды управления оборудованием из карточки устройства на схеме/дашборде. */
  async control(id: string, dto: ControlDeviceDto, user: AuthenticatedUser) {
    const device = await this.findOne(id);
    const driver = this.driverRegistry.get(device.driver.key);

    await driver.executeCommand(device.connection as Record<string, unknown>, {
      command: dto.command,
      params: dto.params,
    });

    await this.prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'device.control',
        entityType: 'Device',
        entityId: id,
        details: { command: dto.command, params: dto.params } as Prisma.InputJsonValue,
      },
    });

    this.events.emit('device.command.executed', { deviceId: id, nodeId: device.nodeId, command: dto.command });

    // Состояние могло измениться в результате команды — обновляем снимок, если драйвер поддерживает опрос.
    return this.refreshState(id).catch(() => device);
  }
}
