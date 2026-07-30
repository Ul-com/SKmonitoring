import { Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AlertStatus } from '@prisma/client';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { Permissions } from '@/common/decorators/permissions.decorator';
import type { AuthenticatedUser } from '@/auth/types/authenticated-user.type';
import { AlertsService } from './alerts.service';

@ApiTags('alerts')
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Get()
  @Permissions('alerts.view')
  findAll(@Query('nodeId') nodeId?: string, @Query('status') status?: AlertStatus) {
    return this.alertsService.findAll({ nodeId, status });
  }

  @Post(':id/acknowledge')
  @Permissions('alerts.manage')
  acknowledge(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.alertsService.acknowledge(id, user.id);
  }

  @Post(':id/resolve')
  @Permissions('alerts.manage')
  resolve(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.alertsService.resolve(id, user.id);
  }
}
