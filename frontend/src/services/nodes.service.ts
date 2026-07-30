import { api } from './api';
import type { LayoutDevicePosition, MonitoringNode, NodeDetail, NodeLayout } from '@/types';

export interface CreateNodePayload {
  code: string;
  name: string;
  description?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
}

export interface UpdateNodePayload {
  latitude?: number;
  longitude?: number;
}

export const nodesApi = {
  list: () => api.get<MonitoringNode[]>('/nodes'),
  get: (id: string) => api.get<NodeDetail>(`/nodes/${id}`),
  create: (payload: CreateNodePayload) => api.post<MonitoringNode>('/nodes', payload),
  update: (id: string, payload: UpdateNodePayload) => api.patch<MonitoringNode>(`/nodes/${id}`, payload),
  uploadLayout: (nodeId: string, file: File, width: number, height: number) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('width', String(width));
    formData.append('height', String(height));
    return api.post<NodeLayout>(`/nodes/${nodeId}/layout`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  setDevicePosition: (nodeId: string, deviceId: string, x: number, y: number, rotation = 0) =>
    api.patch<LayoutDevicePosition>(`/nodes/${nodeId}/layout/positions/${deviceId}`, { x, y, rotation }),
  removeDevicePosition: (nodeId: string, deviceId: string) =>
    api.delete(`/nodes/${nodeId}/layout/positions/${deviceId}`),
};
