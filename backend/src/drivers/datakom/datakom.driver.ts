import { Injectable, Logger } from '@nestjs/common';
import ModbusRTU from 'modbus-serial';
import type {
  ConnectionTestResult,
  Driver,
  DeviceCommand,
  DeviceConnectionConfig,
  DeviceStateSnapshot,
} from '../types/driver.interface';

type RegisterType = 'holding' | 'input';
type DataType = 'uint16' | 'int16' | 'uint32' | 'int32' | 'float32';

interface RegisterDefinition {
  key: string;
  address: number;
  registerType?: RegisterType;
  dataType?: DataType;
  scale?: number;
  unit?: string;
}

interface WritableRegisterDefinition {
  key: string;
  address: number;
}

interface DatakomConnection extends DeviceConnectionConfig {
  host: string;
  port?: number;
  unitId?: number;
  registersJson: string;
  writableRegistersJson?: string;
}

const REGISTER_LENGTH: Record<DataType, number> = {
  uint16: 1,
  int16: 1,
  uint32: 2,
  int32: 2,
  float32: 2,
};

function decode(dataType: DataType, data: number[], buffer: Buffer): number {
  switch (dataType) {
    case 'uint16':
      return data[0];
    case 'int16':
      return data[0] > 0x7fff ? data[0] - 0x10000 : data[0];
    case 'uint32':
      return buffer.readUInt32BE(0);
    case 'int32':
      return buffer.readInt32BE(0);
    case 'float32':
      return buffer.readFloatBE(0);
  }
}

/**
 * Генераторы Datakom (DKG/D-series) отдают телеметрию по Modbus RTU/TCP, но точная
 * карта регистров различается между моделями (D-300/D-500/DKG-317/DKG-509 и т.д.) и
 * публикуется производителем только в отдельном "Modbus Application Manual" под
 * конкретную серию — единой универсальной карты нет. Поэтому карта регистров
 * задаётся при подключении устройства (JSON, см. configSchema), а не зашита в код:
 * администратор переносит нужные адреса из Modbus-руководства своей модели.
 */
@Injectable()
export class DatakomDriver implements Driver {
  readonly key = 'datakom';

  readonly configSchema = {
    type: 'object',
    required: ['host', 'registersJson'],
    properties: {
      host: { type: 'string', title: 'IP-адрес Modbus TCP шлюза генератора' },
      port: { type: 'number', title: 'Порт', default: 502 },
      unitId: { type: 'number', title: 'Modbus Unit ID (slave address)', default: 1 },
      registersJson: {
        type: 'string',
        format: 'json',
        title:
          'Регистры для чтения — JSON-массив вида ' +
          '[{"key":"rpm","address":100,"registerType":"holding","dataType":"uint16"}], ' +
          'адреса и типы — из Modbus Application Manual вашей модели контроллера',
      },
      writableRegistersJson: {
        type: 'string',
        format: 'json',
        title:
          'Регистры управления — JSON-массив вида [{"key":"stop","address":8193}] ' +
          '(необязательно, для команд управления генератором)',
      },
    },
  };

  private readonly logger = new Logger(DatakomDriver.name);

  private parseRegisters(json: string): RegisterDefinition[] {
    try {
      const parsed = JSON.parse(json);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      throw new Error('Не удалось разобрать JSON карты регистров');
    }
  }

  private parseWritableRegisters(json: string | undefined): WritableRegisterDefinition[] {
    if (!json) return [];
    try {
      const parsed = JSON.parse(json);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      throw new Error('Не удалось разобрать JSON карты регистров управления');
    }
  }

  private async withClient<T>(connection: DatakomConnection, fn: (client: ModbusRTU) => Promise<T>): Promise<T> {
    const client = new ModbusRTU();
    try {
      await client.connectTCP(connection.host, { port: connection.port ?? 502 });
      client.setID(connection.unitId ?? 1);
      client.setTimeout(5000);
      return await fn(client);
    } finally {
      client.close(() => undefined);
    }
  }

  private async readRegister(client: ModbusRTU, register: RegisterDefinition): Promise<number> {
    const dataType = register.dataType ?? 'uint16';
    const length = REGISTER_LENGTH[dataType];
    const result =
      register.registerType === 'input'
        ? await client.readInputRegisters(register.address, length)
        : await client.readHoldingRegisters(register.address, length);

    const value = decode(dataType, result.data, result.buffer);
    return register.scale ? value / register.scale : value;
  }

  async testConnection(connection: DatakomConnection): Promise<ConnectionTestResult> {
    try {
      const registers = this.parseRegisters(connection.registersJson);
      if (registers.length === 0) {
        return { success: false, message: 'Не задано ни одного регистра для чтения' };
      }
      const value = await this.withClient(connection, (client) => this.readRegister(client, registers[0]));
      return { success: true, message: 'Устройство найдено', detected: { [registers[0].key]: value } };
    } catch (error) {
      this.logger.warn(`Datakom testConnection(${connection.host}) failed: ${(error as Error).message}`);
      return { success: false, message: 'Не удалось подключиться по Modbus TCP' };
    }
  }

  async readState(connection: DatakomConnection): Promise<DeviceStateSnapshot> {
    const registers = this.parseRegisters(connection.registersJson);
    const state: DeviceStateSnapshot = {};

    await this.withClient(connection, async (client) => {
      for (const register of registers) {
        try {
          state[register.key] = await this.readRegister(client, register);
        } catch (error) {
          this.logger.warn(`Datakom: не удалось прочитать регистр "${register.key}": ${(error as Error).message}`);
          state[register.key] = null;
        }
      }
    });

    return state;
  }

  async executeCommand(connection: DatakomConnection, command: DeviceCommand): Promise<void> {
    const writable = this.parseWritableRegisters(connection.writableRegistersJson);
    const register = writable.find((r) => r.key === command.command);
    if (!register) {
      throw new Error(`Datakom: команда "${command.command}" не сконфигурирована как регистр управления`);
    }

    const value = Number(command.params?.value ?? 0);
    await this.withClient(connection, (client) => client.writeRegister(register.address, value));
  }
}
