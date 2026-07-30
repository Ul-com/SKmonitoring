interface MetricMeta {
  label: string;
  unit?: string;
  decimals?: number;
}

/** Известные ключи метрик устройств (см. драйверы backend/src/drivers/*) — подпись + единица измерения. */
const METRIC_META: Record<string, MetricMeta> = {
  temperature: { label: 'Темп.', unit: '°C', decimals: 1 },
  current_temperature: { label: 'Темп. сейчас', unit: '°C', decimals: 1 },
  target_temperature: { label: 'Уставка', unit: '°C', decimals: 1 },
  coolant_temperature: { label: 'Темп. ОЖ', unit: '°C', decimals: 1 },
  humidity: { label: 'Влажность', unit: '%', decimals: 0 },
  voltage: { label: 'Напряжение', unit: 'В', decimals: 0 },
  frequency: { label: 'Частота', unit: 'Гц', decimals: 1 },
  rpm: { label: 'Обороты', unit: 'об/мин', decimals: 0 },
  fuel_level: { label: 'Топливо', unit: '%', decimals: 0 },
  battery_voltage: { label: 'АКБ', unit: 'В', decimals: 1 },
  oil_pressure: { label: 'Давл. масла', unit: 'бар', decimals: 1 },
  power: { label: 'Питание' },
  running: { label: 'Работает' },
  recording: { label: 'Запись' },
  motion_detected: { label: 'Движение' },
  open: { label: 'Открыто' },
  state: { label: 'Состояние' },
  manufacturer: { label: 'Производитель' },
  model: { label: 'Модель' },
  firmwareVersion: { label: 'Прошивка' },
  serialNumber: { label: 'С/Н' },
};

/** Метрики, которые полезны как краткая сводка на дашборде (остальные — по клику/на карточке узла). */
export const PRIMARY_METRIC_KEYS = [
  'temperature',
  'current_temperature',
  'humidity',
  'voltage',
  'rpm',
  'fuel_level',
  'coolant_temperature',
  'running',
  'recording',
  'open',
];

export interface FormattedMetric {
  key: string;
  label: string;
  value: string;
}

export function formatMetricValue(key: string, value: unknown): string {
  const meta = METRIC_META[key];

  if (typeof value === 'boolean') {
    return value ? 'Да' : 'Нет';
  }
  if (typeof value === 'number') {
    const decimals = meta?.decimals ?? 1;
    return `${value.toFixed(decimals)}${meta?.unit ? ` ${meta.unit}` : ''}`;
  }
  return String(value ?? '—');
}

export function formatDeviceMetrics(state: Record<string, unknown> | null | undefined): FormattedMetric[] {
  if (!state) return [];
  return Object.entries(state).map(([key, value]) => ({
    key,
    label: METRIC_META[key]?.label ?? key,
    value: formatMetricValue(key, value),
  }));
}
