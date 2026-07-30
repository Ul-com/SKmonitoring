import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '@/database/prisma.service';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { DriverRegistryService } from './driver-registry.service';
import { TestConnectionDto } from './dto/test-connection.dto';

@ApiTags('drivers')
@Permissions('devices.manage')
@Controller('drivers')
export class DriversController {
  constructor(
    private readonly registry: DriverRegistryService,
    private readonly prisma: PrismaService,
  ) {}

  /** Список драйверов, зарегистрированных в системе (для шага "Выбрать драйвер" в конфигураторе). */
  @Get()
  async list() {
    const dbDrivers = await this.prisma.driver.findMany({
      include: { supportedTypes: { include: { deviceType: true } } },
    });
    return dbDrivers.map((d) => ({
      id: d.id,
      key: d.key,
      name: d.name,
      vendor: d.vendor,
      isEnabled: d.isEnabled && this.registry.list().some((r) => r.key === d.key),
      supportedDeviceTypes: d.supportedTypes.map((t) => t.deviceType.key),
      configSchema: d.configSchema,
    }));
  }

  /** Шаг "Проверить соединение" мастера конфигуратора. */
  @Post(':key/test-connection')
  async testConnection(@Param('key') key: string, @Body() dto: TestConnectionDto) {
    const driver = this.registry.get(key);
    return driver.testConnection(dto.connection);
  }
}
