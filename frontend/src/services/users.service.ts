import { api } from './api';
import type { ManagedUser, NodeAccessEntry } from '@/types';

export interface CreateUserPayload {
  email: string;
  password: string;
  fullName: string;
  roleIds?: string[];
}

export interface UpdateUserPayload {
  email?: string;
  password?: string;
  fullName?: string;
  isActive?: boolean;
  roleIds?: string[];
}

export interface NodeAccessInput {
  nodeId: string;
  canView: boolean;
  canControl: boolean;
}

export const usersApi = {
  list: () => api.get<ManagedUser[]>('/users'),
  create: (payload: CreateUserPayload) => api.post<ManagedUser>('/users', payload),
  update: (id: string, payload: UpdateUserPayload) => api.patch<ManagedUser>(`/users/${id}`, payload),
  remove: (id: string) => api.delete(`/users/${id}`),
  getNodeAccess: (id: string) => api.get<NodeAccessEntry[]>(`/users/${id}/node-access`),
  setNodeAccess: (id: string, entries: NodeAccessInput[]) =>
    api.patch<NodeAccessEntry[]>(`/users/${id}/node-access`, { entries }),
};
