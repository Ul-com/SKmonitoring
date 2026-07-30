import { api } from './api';
import type { AlertOperator, AlertRule, AlertSeverity } from '@/types';

export interface CreateAlertRulePayload {
  deviceTypeId?: string;
  deviceId?: string;
  metricKey: string;
  operator: AlertOperator;
  threshold: number;
  severity?: AlertSeverity;
  message: string;
}

export const alertRulesApi = {
  forDevice: (deviceId: string) =>
    api.get<{ ownRules: AlertRule[]; defaultRules: AlertRule[] }>(`/alert-rules/for-device/${deviceId}`),
  create: (payload: CreateAlertRulePayload) => api.post<AlertRule>('/alert-rules', payload),
  remove: (id: string) => api.delete(`/alert-rules/${id}`),
};
