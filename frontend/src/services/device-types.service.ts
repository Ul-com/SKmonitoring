import { api } from './api';
import type { DeviceType } from '@/types';

export const deviceTypesApi = {
  list: () => api.get<DeviceType[]>('/device-types'),
};
