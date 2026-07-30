import { api } from './api';
import type { Device } from '@/types';

export interface CreateDevicePayload {
  nodeId: string;
  deviceTypeId: string;
  driverId: string;
  name: string;
  connection: Record<string, unknown>;
}

export const devicesApi = {
  listAll: () => api.get<Device[]>('/devices'),
  listByNode: (nodeId: string) => api.get<Device[]>('/devices', { params: { nodeId } }),
  create: (payload: CreateDevicePayload) => api.post<Device>('/devices', payload),
  control: (id: string, command: string, params?: Record<string, unknown>) =>
    api.post(`/devices/${id}/control`, { command, params }),
};
