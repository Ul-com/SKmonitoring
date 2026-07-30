export type NodeStatus = 'ONLINE' | 'OFFLINE' | 'WARNING' | 'ALARM' | 'UNKNOWN';
export type DeviceStatus = 'ONLINE' | 'OFFLINE' | 'ERROR' | 'UNKNOWN';
export type DeviceCategory = 'CLIMATE' | 'POWER' | 'CAMERA' | 'SENSOR' | 'NETWORK_MONITOR' | 'RELAY' | 'OTHER';
export type AlertSeverity = 'INFO' | 'WARNING' | 'CRITICAL';
export type AlertStatus = 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED';

export interface User {
  id: string;
  email: string;
  fullName: string;
  isSuperAdmin: boolean;
  permissions: string[];
}

export interface MonitoringNode {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  status: NodeStatus;
  _count?: { devices: number; alerts: number };
}

export interface DeviceType {
  id: string;
  key: string;
  name: string;
  category: DeviceCategory;
  icon?: string | null;
}

export interface Driver {
  id: string;
  key: string;
  name: string;
  vendor?: string | null;
  isEnabled: boolean;
  supportedDeviceTypes: string[];
  configSchema: Record<string, unknown>;
}

export interface Device {
  id: string;
  nodeId: string;
  name: string;
  status: DeviceStatus;
  connection: Record<string, unknown>;
  state?: Record<string, unknown> | null;
  lastSeenAt?: string | null;
  deviceType: DeviceType;
  driver: { id: string; key: string; name: string };
}

export interface LayoutDevicePosition {
  id: string;
  layoutId: string;
  deviceId: string;
  x: number;
  y: number;
  rotation: number;
}

export interface NodeLayout {
  id: string;
  nodeId: string;
  imageUrl: string;
  width: number;
  height: number;
  positions: LayoutDevicePosition[];
}

export interface NodeDetail extends MonitoringNode {
  devices: Device[];
  layout: NodeLayout | null;
}

export interface Alert {
  id: string;
  nodeId: string;
  deviceId?: string | null;
  severity: AlertSeverity;
  status: AlertStatus;
  key: string;
  message: string;
  triggeredAt: string;
  acknowledgedAt?: string | null;
  resolvedAt?: string | null;
  device?: { id: string; name: string } | null;
}

export type AlertOperator = 'GT' | 'GTE' | 'LT' | 'LTE' | 'EQ' | 'NEQ';

export interface AlertRule {
  id: string;
  deviceTypeId?: string | null;
  deviceId?: string | null;
  metricKey: string;
  operator: AlertOperator;
  threshold: number;
  severity: AlertSeverity;
  message: string;
  isEnabled: boolean;
}

export interface ManagedUser {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  isSuperAdmin: boolean;
  createdAt: string;
  roles: { role: { id: string; name: string } }[];
}

export interface Role {
  id: string;
  name: string;
  description?: string | null;
  isSystem: boolean;
  permissions: { permission: { id: string; key: string; description?: string | null } }[];
}

export interface NodeAccessEntry {
  id: string;
  userId: string;
  nodeId: string;
  canView: boolean;
  canControl: boolean;
}
