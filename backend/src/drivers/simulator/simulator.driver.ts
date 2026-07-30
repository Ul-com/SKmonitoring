import { Injectable } from '@nestjs/common';
import type {
  ConnectionTestResult,
  Driver,
  DeviceCommand,
  DeviceConnectionConfig,
  DeviceStateSnapshot,
} from '../types/driver.interface';

interface SimulatorConnection extends DeviceConnectionConfig {
  profile: string;
}

interface SimState {
  [key: string]: number | boolean | string;
}

function randomWalk(prev: number, min: number, max: number, step: number): number {
  const next = prev + (Math.random() * 2 - 1) * step;
  return Math.min(max, Math.max(min, Number(next.toFixed(2))));
}

function connectionKey(connection: SimulatorConnection): string {
  return JSON.stringify(connection);
}

/**
 * Демонстрационный драйвер: генерирует правдоподобно "плавающие" показания для
 * любого типа устройства (профиль задаётся полем connection.profile — как правило
 * совпадает с ключом DeviceType). Используется, пока для реального оборудования
 * ещё нет драйвера, или для демонстрации/тестирования дашборда и алертов без
 * доступа к реальной сети объекта.
 */
@Injectable()
export class SimulatorDriver implements Driver {
  readonly key = 'simulator';

  readonly configSchema = {
    type: 'object',
    required: ['profile'],
    properties: {
      profile: {
        type: 'string',
        title:
          'Профиль имитации: sensor_temperature, sensor_humidity, sensor_voltage, camera, ' +
          'air_conditioner, heater, generator, netping, sensor_door, relay',
      },
    },
  };

  private readonly states = new Map<string, SimState>();

  private getState(connection: SimulatorConnection): SimState {
    const key = connectionKey(connection);
    let state = this.states.get(key);
    if (!state) {
      state = this.initState(connection.profile);
      this.states.set(key, state);
    }
    return state;
  }

  private initState(profile: string): SimState {
    switch (profile) {
      case 'sensor_temperature':
        return { temperature: 22 + Math.random() * 4 };
      case 'sensor_humidity':
        return { humidity: 45 + Math.random() * 10 };
      case 'sensor_voltage':
        return { voltage: 225 + Math.random() * 5, frequency: 50 };
      case 'camera':
        return { manufacturer: 'Simulator', model: 'CAM-DEMO-1', recording: true, motion_detected: false };
      case 'air_conditioner':
        return { current_temperature: 24, target_temperature: 22, power: true, mode: 'cool' };
      case 'heater':
        return { temperature: 20, power: true };
      case 'generator':
        return {
          running: false,
          rpm: 0,
          fuel_level: 70 + Math.random() * 20,
          battery_voltage: 13.2,
          oil_pressure: 3.2,
          coolant_temperature: 60,
        };
      case 'sensor_door':
        return { open: false };
      case 'relay':
        return { state: false };
      case 'netping':
        return { relay1: false, relay2: false };
      default:
        return {};
    }
  }

  private tick(state: SimState, profile: string): SimState {
    switch (profile) {
      case 'sensor_temperature':
        state.temperature = randomWalk(state.temperature as number, 15, 35, 0.4);
        break;
      case 'sensor_humidity':
        state.humidity = randomWalk(state.humidity as number, 20, 90, 1.5);
        break;
      case 'sensor_voltage':
        state.voltage = randomWalk(state.voltage as number, 195, 245, 1.5);
        state.frequency = randomWalk(state.frequency as number, 49.6, 50.4, 0.05);
        break;
      case 'air_conditioner':
        if (state.power) {
          const target = state.target_temperature as number;
          state.current_temperature = randomWalk(state.current_temperature as number, target - 1, target + 3, 0.3);
        }
        break;
      case 'heater':
        state.temperature = randomWalk(state.temperature as number, 15, 28, 0.3);
        break;
      case 'generator':
        if (state.running) {
          state.rpm = randomWalk((state.rpm as number) || 1450, 1450, 1550, 15);
          state.fuel_level = randomWalk(state.fuel_level as number, 0, 100, 0.1);
          state.battery_voltage = randomWalk(state.battery_voltage as number, 12.8, 13.8, 0.05);
          state.oil_pressure = randomWalk(state.oil_pressure as number, 2.8, 3.6, 0.05);
          state.coolant_temperature = randomWalk(state.coolant_temperature as number, 75, 95, 0.5);
        } else {
          state.rpm = 0;
        }
        break;
      default:
        break;
    }
    return state;
  }

  async testConnection(connection: SimulatorConnection): Promise<ConnectionTestResult> {
    if (!connection.profile) {
      return { success: false, message: 'Не задан профиль имитации' };
    }
    return { success: true, message: 'Симулятор активен', detected: { profile: connection.profile } };
  }

  async readState(connection: SimulatorConnection): Promise<DeviceStateSnapshot> {
    const state = this.tick(this.getState(connection), connection.profile);
    return { ...state } as DeviceStateSnapshot;
  }

  async executeCommand(connection: SimulatorConnection, command: DeviceCommand): Promise<void> {
    const state = this.getState(connection);

    switch (command.command) {
      case 'set_power':
        state.power = Boolean(command.params?.value);
        return;
      case 'set_temperature':
        state.target_temperature = Number(command.params?.value ?? state.target_temperature);
        return;
      case 'start':
        state.running = true;
        return;
      case 'stop':
        state.running = false;
        state.rpm = 0;
        return;
      case 'toggle_relay':
        state.state = !state.state;
        return;
      default:
        throw new Error(`Simulator: команда "${command.command}" не поддерживается`);
    }
  }
}
