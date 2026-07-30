import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import type { Queue } from 'bullmq';
import { POLL_JOB_NAME } from './telemetry.constants';

/**
 * Ставит повторяющуюся (repeatable) задачу опроса устройств. jobId фиксирован,
 * поэтому повторная регистрация при рестарте приложения не плодит дубликаты —
 * BullMQ обновляет существующую repeatable job с теми же параметрами.
 */
@Injectable()
export class TelemetryScheduler implements OnModuleInit {
  private readonly logger = new Logger(TelemetryScheduler.name);

  constructor(
    @InjectQueue('telemetry') private readonly queue: Queue,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    // Не await: если Redis временно недоступен, ioredis будет держать команду в
    // offline-очереди до переподключения — этот вызов не должен блокировать
    // старт HTTP-сервера. Опрос телеметрии просто встанет в очередь позже.
    void this.scheduleRepeatablePoll();
  }

  private async scheduleRepeatablePoll() {
    const every = this.config.get<number>('telemetry.pollIntervalMs') ?? 30000;

    try {
      await this.queue.add(
        POLL_JOB_NAME,
        {},
        {
          repeat: { every },
          jobId: POLL_JOB_NAME,
          removeOnComplete: { count: 10 },
          removeOnFail: { count: 50 },
        },
      );
      this.logger.log(`Фоновый опрос телеметрии запланирован каждые ${every}мс`);
    } catch (error) {
      this.logger.error(`Не удалось запланировать опрос телеметрии: ${(error as Error).message}`);
    }
  }
}
