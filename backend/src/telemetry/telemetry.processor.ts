import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { DevicesService } from '@/devices/devices.service';
import { POLL_JOB_NAME, TELEMETRY_QUEUE } from './telemetry.constants';

/**
 * Обрабатывает repeatable job опроса телеметрии: перечисляет все устройства и
 * обновляет их состояние. Ошибка одного устройства (недоступен драйвер/оборудование)
 * не должна прерывать опрос остальных — поэтому Promise.allSettled, а не Promise.all.
 */
@Processor(TELEMETRY_QUEUE)
export class TelemetryProcessor extends WorkerHost {
  private readonly logger = new Logger(TelemetryProcessor.name);

  constructor(private readonly devicesService: DevicesService) {
    super();
  }

  async process(job: Job): Promise<void> {
    if (job.name !== POLL_JOB_NAME) {
      return;
    }

    const deviceIds = await this.devicesService.listIds();
    if (deviceIds.length === 0) {
      return;
    }

    const results = await Promise.allSettled(deviceIds.map((id) => this.devicesService.refreshState(id)));

    let failures = 0;
    for (let i = 0; i < results.length; i += 1) {
      const result = results[i];
      if (result.status === 'rejected') {
        failures += 1;
        this.logger.warn(`Опрос устройства ${deviceIds[i]} не удался: ${result.reason}`);
        await this.devicesService.markOffline(deviceIds[i]);
      }
    }

    this.logger.debug(`Опрошено устройств: ${deviceIds.length}, ошибок: ${failures}`);
  }
}
