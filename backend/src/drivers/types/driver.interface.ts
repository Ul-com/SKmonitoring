/**
 * Контракт, который обязан реализовать каждый плагин-драйвер производителя.
 * Ядро системы (Node -> Device -> Driver) работает только через этот интерфейс —
 * добавление нового производителя не требует изменений в остальном коде,
 * достаточно новой папки `drivers/<key>` и регистрации в DriversModule.
 */

export interface DeviceConnectionConfig {
  [key: string]: unknown;
}

export interface ConnectionTestResult {
  success: boolean;
  message: string;
  /** Данные, определённые автоматически (модель, серийный номер и т.п.), если драйвер это умеет. */
  detected?: Record<string, unknown>;
}

export interface DeviceStateSnapshot {
  [metricKey: string]: string | number | boolean | null;
}

export interface DeviceCommand {
  command: string;
  params?: Record<string, unknown>;
}

export interface Driver {
  /** Уникальный ключ драйвера, совпадает с полем Driver.key в БД. */
  readonly key: string;

  /** JSON Schema параметров подключения — используется конфигуратором для построения формы. */
  readonly configSchema: Record<string, unknown>;

  /** Проверка соединения с устройством ("Проверить соединение" в мастере конфигуратора). */
  testConnection(connection: DeviceConnectionConfig): Promise<ConnectionTestResult>;

  /** Опрос текущего состояния устройства. */
  readState(connection: DeviceConnectionConfig): Promise<DeviceStateSnapshot>;

  /** Выполнение команды управления устройством (если поддерживается). */
  executeCommand(connection: DeviceConnectionConfig, command: DeviceCommand): Promise<void>;

  /**
   * Автоопределение конкретной модели/протокола в рамках драйвера
   * (например, ONVIF-камера или один из вариантов протокола Midea/Gree/Aux для кондиционеров).
   */
  discover?(connection: DeviceConnectionConfig): Promise<ConnectionTestResult>;
}
