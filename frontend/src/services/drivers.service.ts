import { api } from './api';
import type { Driver } from '@/types';

export interface ConnectionTestResult {
  success: boolean;
  message: string;
  detected?: Record<string, unknown>;
}

export const driversApi = {
  list: () => api.get<Driver[]>('/drivers'),
  testConnection: (key: string, connection: Record<string, unknown>) =>
    api.post<ConnectionTestResult>(`/drivers/${key}/test-connection`, { connection }),
};
