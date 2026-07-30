import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '@/database/prisma.service';
import { Permissions } from '@/common/decorators/permissions.decorator';

@ApiTags('device-types')
@Controller('device-types')
export class DeviceTypesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Permissions('devices.view')
  findAll() {
    return this.prisma.deviceType.findMany({ orderBy: { name: 'asc' } });
  }
}
