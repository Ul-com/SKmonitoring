import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Check, Info, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { alertsApi } from '@/services/alerts.service';
import { nodesApi } from '@/services/nodes.service';
import { getSocket } from '@/services/socket';
import type { AlertSeverity, AlertStatus } from '@/types';

const SEVERITY_VARIANT: Record<AlertSeverity, 'destructive' | 'warning' | 'secondary'> = {
  CRITICAL: 'destructive',
  WARNING: 'warning',
  INFO: 'secondary',
};

const SEVERITY_ICON: Record<AlertSeverity, typeof AlertTriangle> = {
  CRITICAL: AlertTriangle,
  WARNING: AlertTriangle,
  INFO: Info,
};

const STATUS_LABEL: Record<AlertStatus, string> = {
  ACTIVE: 'Активна',
  ACKNOWLEDGED: 'Подтверждена',
  RESOLVED: 'Закрыта',
};

export function AlertsPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<AlertStatus | ''>('ACTIVE');

  const { data: alerts, isLoading } = useQuery({
    queryKey: ['alerts', statusFilter],
    queryFn: () => alertsApi.list(statusFilter ? { status: statusFilter } : undefined).then((r) => r.data),
  });

  const { data: nodes } = useQuery({
    queryKey: ['nodes'],
    queryFn: () => nodesApi.list().then((r) => r.data),
  });
  const nodeNameById = new Map(nodes?.map((n) => [n.id, n.name]));

  useEffect(() => {
    const socket = getSocket();
    const invalidate = () => queryClient.invalidateQueries({ queryKey: ['alerts'] });
    socket?.on('alert:triggered', invalidate);
    socket?.on('alert:resolved', invalidate);
    return () => {
      socket?.off('alert:triggered', invalidate);
      socket?.off('alert:resolved', invalidate);
    };
  }, [queryClient]);

  const acknowledgeMutation = useMutation({
    mutationFn: (id: string) => alertsApi.acknowledge(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['alerts'] }),
  });

  const resolveMutation = useMutation({
    mutationFn: (id: string) => alertsApi.resolve(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['alerts'] }),
  });

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between border-b border-border pb-4">
        <h1 className="text-2xl font-semibold">Аварии и предупреждения</h1>
        <Select
          className="w-52 font-mono text-xs"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as AlertStatus | '')}
        >
          <option value="">Все статусы</option>
          <option value="ACTIVE">Активные</option>
          <option value="ACKNOWLEDGED">Подтверждённые</option>
          <option value="RESOLVED">Закрытые</option>
        </Select>
      </div>

      {isLoading && <p className="text-muted-foreground">Загрузка...</p>}
      {!isLoading && alerts?.length === 0 && (
        <p className="text-muted-foreground">Аварий не найдено.</p>
      )}

      <div className="flex flex-col gap-3">
        {alerts?.map((alert) => {
          const Icon = SEVERITY_ICON[alert.severity];
          return (
            <Card key={alert.id}>
              <CardContent className="flex items-center justify-between gap-4 p-4">
                <div className="flex items-start gap-3">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant={SEVERITY_VARIANT[alert.severity]} className="font-mono">
                        {alert.severity}
                      </Badge>
                      <Badge variant="outline" className="font-mono">
                        {STATUS_LABEL[alert.status]}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm font-medium text-foreground">{alert.message}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {nodeNameById.get(alert.nodeId) ?? alert.nodeId}
                      {alert.device ? ` · ${alert.device.name}` : ''} ·{' '}
                      {new Date(alert.triggeredAt).toLocaleString('ru-RU')}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  {alert.status === 'ACTIVE' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => acknowledgeMutation.mutate(alert.id)}
                      disabled={acknowledgeMutation.isPending}
                    >
                      <Check className="mr-1 h-3.5 w-3.5" />
                      Подтвердить
                    </Button>
                  )}
                  {alert.status !== 'RESOLVED' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => resolveMutation.mutate(alert.id)}
                      disabled={resolveMutation.isPending}
                    >
                      <X className="mr-1 h-3.5 w-3.5" />
                      Закрыть
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
