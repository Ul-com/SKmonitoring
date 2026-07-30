import { Module } from '@nestjs/common';
import { AlertRulesController } from './alert-rules.controller';
import { AlertRulesService } from './alert-rules.service';
import { AlertsController } from './alerts.controller';
import { AlertsService } from './alerts.service';

@Module({
  controllers: [AlertsController, AlertRulesController],
  providers: [AlertsService, AlertRulesService],
  exports: [AlertsService],
})
export class AlertsModule {}
