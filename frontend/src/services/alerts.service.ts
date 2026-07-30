import { api } from './api';
import type { Alert, AlertStatus } from '@/types';

export const alertsApi = {
  list: (filter?: { nodeId?: string; status?: AlertStatus }) =>
    api.get<Alert[]>('/alerts', { params: filter }),
  acknowledge: (id: string) => api.post<Alert>(`/alerts/${id}/acknowledge`),
  resolve: (id: string) => api.post<Alert>(`/alerts/${id}/resolve`),
};
