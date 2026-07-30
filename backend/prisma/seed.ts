import { AlertOperator, AlertSeverity, DeviceCategory, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const PERMISSIONS = [
  { key: 'nodes.view', description: 'Просмотр узлов' },
  { key: 'nodes.manage', description: 'Создание/редактирование/удаление узлов, схем помещений' },
  { key: 'devices.view', description: 'Просмотр оборудования и телеметрии' },
  { key: 'devices.manage', description: 'Добавление/редактирование/удаление оборудования и драйверов' },
  { key: 'devices.control.climate', description: 'Управление кондиционерами и обогревателями' },
  { key: 'devices.control.power', description: 'Управление генераторами и питанием' },
  { key: 'devices.control.relay', description: 'Управление реле и исполнительными устройствами' },
  { key: 'alerts.view', description: 'Просмотр аварий и предупреждений' },
  { key: 'alerts.manage', description: 'Подтверждение и закрытие аварий' },
  { key: 'users.manage', description: 'Управление пользователями и правами доступа' },
  { key: 'roles.manage', description: 'Управление ролями' },
  { key: 'audit.view', description: 'Просмотр журнала действий пользователей' },
] as const;

const DEVICE_TYPES = [
  { key: 'air_conditioner', name: 'Кондиционер', category: DeviceCategory.CLIMATE, icon: 'air-vent' },
  { key: 'heater', name: 'Обогреватель', category: DeviceCategory.CLIMATE, icon: 'flame' },
  { key: 'generator', name: 'Генератор', category: DeviceCategory.POWER, icon: 'zap' },
  { key: 'camera', name: 'IP-камера', category: DeviceCategory.CAMERA, icon: 'camera' },
  { key: 'sensor_temperature', name: 'Датчик температуры', category: DeviceCategory.SENSOR, icon: 'thermometer' },
  { key: 'sensor_humidity', name: 'Датчик влажности', category: DeviceCategory.SENSOR, icon: 'droplets' },
  { key: 'sensor_voltage', name: 'Датчик напряжения сети', category: DeviceCategory.SENSOR, icon: 'activity' },
  { key: 'sensor_door', name: 'Датчик открытия двери', category: DeviceCategory.SENSOR, icon: 'door-open' },
  { key: 'netping', name: 'NetPing', category: DeviceCategory.NETWORK_MONITOR, icon: 'router' },
  { key: 'relay', name: 'Реле', category: DeviceCategory.RELAY, icon: 'toggle-left' },
] as const;

// Дефолтные пороги на уровне типа устройства — конкретное устройство может
// переопределить их своим правилом с тем же metricKey (AlertRule.deviceId).
const DEFAULT_ALERT_RULES: {
  deviceTypeKey: string;
  metricKey: string;
  operator: AlertOperator;
  threshold: number;
  severity: AlertSeverity;
  message: string;
}[] = [
  {
    deviceTypeKey: 'sensor_temperature',
    metricKey: 'temperature',
    operator: AlertOperator.GT,
    threshold: 30,
    severity: AlertSeverity.WARNING,
    message: 'Температура {value}°C превышает порог {threshold}°C',
  },
  {
    deviceTypeKey: 'sensor_temperature',
    metricKey: 'temperature',
    operator: AlertOperator.GT,
    threshold: 40,
    severity: AlertSeverity.CRITICAL,
    message: 'Критическая температура {value}°C (порог {threshold}°C)',
  },
  {
    deviceTypeKey: 'sensor_humidity',
    metricKey: 'humidity',
    operator: AlertOperator.GT,
    threshold: 80,
    severity: AlertSeverity.WARNING,
    message: 'Влажность {value}% превышает порог {threshold}%',
  },
  {
    deviceTypeKey: 'sensor_voltage',
    metricKey: 'voltage',
    operator: AlertOperator.LT,
    threshold: 200,
    severity: AlertSeverity.WARNING,
    message: 'Низкое напряжение сети {value}В (ниже {threshold}В)',
  },
  {
    deviceTypeKey: 'sensor_voltage',
    metricKey: 'voltage',
    operator: AlertOperator.GT,
    threshold: 240,
    severity: AlertSeverity.WARNING,
    message: 'Повышенное напряжение сети {value}В (выше {threshold}В)',
  },
];

const ROLES: { name: string; description: string; permissionKeys: string[] }[] = [
  {
    name: 'Administrator',
    description: 'Полный доступ ко всем разделам и объектам',
    permissionKeys: PERMISSIONS.map((p) => p.key),
  },
  {
    name: 'Operator',
    description: 'Просмотр и управление оборудованием без администрирования пользователей',
    permissionKeys: [
      'nodes.view',
      'devices.view',
      'devices.control.climate',
      'devices.control.power',
      'devices.control.relay',
      'alerts.view',
      'alerts.manage',
    ],
  },
  {
    name: 'Viewer',
    description: 'Только просмотр',
    permissionKeys: ['nodes.view', 'devices.view', 'alerts.view'],
  },
];

async function main() {
  console.log('Заполнение справочников: права доступа...');
  for (const permission of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { key: permission.key },
      update: { description: permission.description },
      create: permission,
    });
  }

  console.log('Заполнение справочников: типы устройств...');
  for (const deviceType of DEVICE_TYPES) {
    await prisma.deviceType.upsert({
      where: { key: deviceType.key },
      update: { name: deviceType.name, category: deviceType.category, icon: deviceType.icon },
      create: deviceType,
    });
  }

  console.log('Заполнение системных ролей...');
  for (const role of ROLES) {
    const permissions = await prisma.permission.findMany({ where: { key: { in: role.permissionKeys } } });
    const existing = await prisma.role.findUnique({ where: { name: role.name } });

    if (existing) {
      await prisma.rolePermission.deleteMany({ where: { roleId: existing.id } });
      await prisma.role.update({
        where: { id: existing.id },
        data: {
          description: role.description,
          isSystem: true,
          permissions: { create: permissions.map((p) => ({ permissionId: p.id })) },
        },
      });
    } else {
      await prisma.role.create({
        data: {
          name: role.name,
          description: role.description,
          isSystem: true,
          permissions: { create: permissions.map((p) => ({ permissionId: p.id })) },
        },
      });
    }
  }

  console.log('Регистрация драйвера NetPing...');
  const netpingType = await prisma.deviceType.findUniqueOrThrow({ where: { key: 'netping' } });
  const sensorTypes = await prisma.deviceType.findMany({
    where: { key: { in: ['sensor_temperature', 'sensor_humidity', 'sensor_door'] } },
  });

  await prisma.driver.upsert({
    where: { key: 'netping' },
    update: {},
    create: {
      key: 'netping',
      name: 'NetPing',
      vendor: 'NetPing',
      description: 'Мониторинг датчиков и управление реле через HTTP API устройств NetPing',
      configSchema: {
        type: 'object',
        required: ['host'],
        properties: {
          host: { type: 'string', title: 'IP-адрес или хост' },
          port: { type: 'number', title: 'Порт', default: 80 },
          login: { type: 'string', title: 'Логин' },
          password: { type: 'string', title: 'Пароль', format: 'password' },
        },
      },
      supportedTypes: {
        create: [netpingType, ...sensorTypes].map((dt) => ({ deviceTypeId: dt.id })),
      },
    },
  });

  console.log('Регистрация драйвера ONVIF (камеры)...');
  const cameraType = await prisma.deviceType.findUniqueOrThrow({ where: { key: 'camera' } });

  await prisma.driver.upsert({
    where: { key: 'onvif' },
    update: {},
    create: {
      key: 'onvif',
      name: 'ONVIF',
      vendor: 'ONVIF (открытый стандарт)',
      description: 'Подключение IP-камер по открытому стандарту ONVIF (SOAP + WS-Security)',
      configSchema: {
        type: 'object',
        required: ['host'],
        properties: {
          host: { type: 'string', title: 'IP-адрес или хост камеры' },
          port: { type: 'number', title: 'Порт (обычно 80)', default: 80 },
          login: { type: 'string', title: 'Логин ONVIF' },
          password: { type: 'string', title: 'Пароль ONVIF', format: 'password' },
        },
      },
      supportedTypes: {
        create: [{ deviceTypeId: cameraType.id }],
      },
    },
  });

  console.log('Регистрация драйвера Datakom (генераторы, Modbus TCP)...');
  const generatorType = await prisma.deviceType.findUniqueOrThrow({ where: { key: 'generator' } });

  await prisma.driver.upsert({
    where: { key: 'datakom' },
    update: {},
    create: {
      key: 'datakom',
      name: 'Datakom',
      vendor: 'Datakom',
      description:
        'Генераторные контроллеры Datakom (DKG/D-серии) по Modbus TCP. Карта регистров задаётся ' +
        'вручную при подключении устройства — точный адрес зависит от модели контроллера ' +
        '(см. Modbus Application Manual производителя для конкретной серии).',
      configSchema: {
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
              'Регистры для чтения — JSON-массив вида [{"key":"rpm","address":100,"registerType":"holding","dataType":"uint16"}]',
          },
          writableRegistersJson: {
            type: 'string',
            format: 'json',
            title: 'Регистры управления — JSON-массив вида [{"key":"stop","address":8193}] (необязательно)',
          },
        },
      },
      supportedTypes: {
        create: [{ deviceTypeId: generatorType.id }],
      },
    },
  });

  console.log('Регистрация демонстрационного драйвера Simulator (все типы устройств)...');
  const allDeviceTypes = await prisma.deviceType.findMany();

  await prisma.driver.upsert({
    where: { key: 'simulator' },
    update: {},
    create: {
      key: 'simulator',
      name: 'Симулятор (демо)',
      vendor: 'SKmonitoring',
      description:
        'Генерирует правдоподобные показания без реального оборудования — для демонстрации ' +
        'дашборда, истории метрик и аварий, пока не подключён реальный драйвер устройства.',
      configSchema: {
        type: 'object',
        required: ['profile'],
        properties: {
          profile: {
            type: 'string',
            title:
              'Профиль имитации (обычно совпадает с типом устройства): sensor_temperature, ' +
              'sensor_humidity, sensor_voltage, camera, air_conditioner, heater, generator',
          },
        },
      },
      supportedTypes: {
        create: allDeviceTypes.map((dt) => ({ deviceTypeId: dt.id })),
      },
    },
  });

  console.log('Заполнение дефолтных порогов аварий...');
  for (const rule of DEFAULT_ALERT_RULES) {
    const deviceType = await prisma.deviceType.findUniqueOrThrow({ where: { key: rule.deviceTypeKey } });
    const existing = await prisma.alertRule.findFirst({
      where: {
        deviceTypeId: deviceType.id,
        metricKey: rule.metricKey,
        operator: rule.operator,
        threshold: rule.threshold,
      },
    });
    if (!existing) {
      await prisma.alertRule.create({
        data: {
          deviceTypeId: deviceType.id,
          metricKey: rule.metricKey,
          operator: rule.operator,
          threshold: rule.threshold,
          severity: rule.severity,
          message: rule.message,
        },
      });
    }
  }

  console.log('Готово.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
