import { api } from './api';
import type { User } from '@/types';

export interface LoginResponse {
  user: { id: string; email: string; fullName: string };
  accessToken: string;
}

export const authApi = {
  login: (email: string, password: string) => api.post<LoginResponse>('/auth/login', { email, password }),
  logout: () => api.post('/auth/logout'),
  me: () => api.get<User>('/auth/me'),
};
