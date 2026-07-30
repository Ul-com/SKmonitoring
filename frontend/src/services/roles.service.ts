import { api } from './api';
import type { Role } from '@/types';

export const rolesApi = {
  list: () => api.get<Role[]>('/roles'),
};
