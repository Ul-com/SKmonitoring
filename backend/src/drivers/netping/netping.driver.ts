import { Injectable, Logger } from '@nestjs/common';
import type {
  ConnectionTestResult,
  Driver,
  DeviceCommand,
  DeviceConnectionConfig,
  DeviceStateSnapshot,
} from '../types/driver.interface';

interface NetPingConnection extends DeviceConnectionConfig {
  host: string;
  port?: number;
  login?: string;
  password?: string;
}

/**
 * Референсный драйвер для устройств NetPing (термогигрометры, датчики, реле).
 * NetPing-устройства отдают показания через собственный HTTP/XML API, который
 * различается между моделями (NetPing 2, PowerQor и т.д.) — здесь заложен базовый
 * HTTP-транспорт и структура ответа; под конкретную линейку устройств метод
 * readState/executeCommand донастраивается под её XML/JSON-протокол.
 */
@Injectable()
export class NetPingDriver implements Driver {
  readonly key = 'netping';

  readonly configSchema = {
    type: 'object',
    required: ['host'],
    properties: {
      host: { type: 'string', title: 'IP-адрес или хост' },
      port: { type: 'number', title: 'Порт', default: 80 },
      login: { type: 'string', title: 'Логин' },
      password: { type: 'string', title: 'Пароль', format: 'password' },
    },
  };

  private readonly logger = new Logger(NetPingDriver.name);

  private buildUrl(connection: NetPingConnection, path: string): string {
    const port = connection.port ?? 80;
    return `http://${connection.host}:${port}${path}`;
  }

  async testConnection(connection: NetPingConnection): Promise<ConnectionTestResult> {
    try {
      const response = await fetch(this.buildUrl(connection, '/index.htm'), {
        method: 'GET',
        signal: AbortSignal.timeout(5000),
      });

      if (!response.ok) {
        return { success: false, message: `Устройство ответило со статусом ${response.status}` };
      }

      return { success: true, message: 'Устройство найдено' };
    } catch (error) {
      this.logger.warn(`NetPing testConnection(${connection.host}) failed: ${(error as Error).message}`);
      return { success: false, message: 'Не удалось подключиться к устройству' };
    }
  }

  async readState(connection: NetPingConnection): Promise<DeviceStateSnapshot> {
    // TODO: разобрать конкретный XML/JSON-формат для используемой модели NetPing.
    const response = await fetch(this.buildUrl(connection, '/index.htm'), {
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      throw new Error(`NetPing readState: HTTP ${response.status}`);
    }
    return {};
  }

  async executeCommand(connection: NetPingConnection, command: DeviceCommand): Promise<void> {
    // TODO: реализовать команды управления реле/выходами под конкретную модель.
    throw new Error(`NetPing: команда "${command.command}" пока не реализована`);
  }
}
