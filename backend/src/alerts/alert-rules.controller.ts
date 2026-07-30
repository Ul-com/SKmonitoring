import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { AlertRulesService } from './alert-rules.service';
import { CreateAlertRuleDto } from './dto/create-alert-rule.dto';
import { UpdateAlertRuleDto } from './dto/update-alert-rule.dto';

@ApiTags('alert-rules')
@Permissions('devices.manage')
@Controller('alert-rules')
export class AlertRulesController {
  constructor(private readonly alertRulesService: AlertRulesService) {}

  @Get()
  findAll(@Query('deviceTypeId') deviceTypeId?: string, @Query('deviceId') deviceId?: string) {
    return this.alertRulesService.findAll({ deviceTypeId, deviceId });
  }

  @Get('for-device/:deviceId')
  findForDevice(@Param('deviceId') deviceId: string) {
    return this.alertRulesService.findForDevice(deviceId);
  }

  @Post()
  create(@Body() dto: CreateAlertRuleDto) {
    return this.alertRulesService.create(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateAlertRuleDto) {
    return this.alertRulesService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.alertRulesService.remove(id);
  }
}
