import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { Permissions } from '@/common/decorators/permissions.decorator';
import type { AuthenticatedUser } from '@/auth/types/authenticated-user.type';
import { ControlDeviceDto } from './dto/control-device.dto';
import { CreateDeviceDto } from './dto/create-device.dto';
import { UpdateDeviceDto } from './dto/update-device.dto';
import { DevicesService } from './devices.service';

@ApiTags('devices')
@Controller('devices')
export class DevicesController {
  constructor(private readonly devicesService: DevicesService) {}

  @Get()
  @Permissions('devices.view')
  findAll(@Query('nodeId') nodeId?: string) {
    return this.devicesService.findAll(nodeId);
  }

  @Get(':id')
  @Permissions('devices.view')
  findOne(@Param('id') id: string) {
    return this.devicesService.findOne(id);
  }

  @Post()
  @Permissions('devices.manage')
  create(@Body() dto: CreateDeviceDto) {
    return this.devicesService.create(dto);
  }

  @Patch(':id')
  @Permissions('devices.manage')
  update(@Param('id') id: string, @Body() dto: UpdateDeviceDto) {
    return this.devicesService.update(id, dto);
  }

  @Delete(':id')
  @Permissions('devices.manage')
  remove(@Param('id') id: string) {
    return this.devicesService.remove(id);
  }

  @Post(':id/test-connection')
  @Permissions('devices.manage')
  testConnection(@Param('id') id: string) {
    return this.devicesService.testConnection(id);
  }

  @Post(':id/refresh')
  @Permissions('devices.view')
  refreshState(@Param('id') id: string) {
    return this.devicesService.refreshState(id);
  }

  @Post(':id/control')
  @Permissions('devices.control.climate', 'devices.control.power', 'devices.control.relay')
  control(@Param('id') id: string, @Body() dto: ControlDeviceDto, @CurrentUser() user: AuthenticatedUser) {
    return this.devicesService.control(id, dto, user);
  }
}
