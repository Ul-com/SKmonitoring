import {
  Activity,
  AirVent,
  Box,
  Camera,
  Droplets,
  DoorOpen,
  Flame,
  Router,
  Thermometer,
  ToggleLeft,
  Zap,
  type LucideIcon,
} from 'lucide-react';

/** Соответствие DeviceType.icon (см. prisma/seed.ts) конкретной иконке lucide-react. */
const DEVICE_ICON_MAP: Record<string, LucideIcon> = {
  'air-vent': AirVent,
  flame: Flame,
  zap: Zap,
  camera: Camera,
  thermometer: Thermometer,
  droplets: Droplets,
  activity: Activity,
  'door-open': DoorOpen,
  router: Router,
  'toggle-left': ToggleLeft,
};

export function getDeviceIcon(icon: string | null | undefined): LucideIcon {
  return (icon && DEVICE_ICON_MAP[icon]) || Box;
}
