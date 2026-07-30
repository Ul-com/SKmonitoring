import { useEffect } from 'react';
import { useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { StatusDot } from '@/components/ui/status-dot';
import { AddDeviceDialog } from '@/components/configurator/AddDeviceDialog';
import { ThresholdRulesDialog } from '@/components/alerts/ThresholdRulesDialog';
import { LayoutEditor } from '@/components/layout/LayoutEditor';
import { getDeviceIcon } from '@/lib/device-icons';
import { nodesApi } from '@/services/nodes.service';
import { getSocket } from '@/services/socket';
import type { DeviceStatus, NodeStatus } from '@/types';

const NODE_STATUS_VARIANT: Record<NodeStatus, 'success' | 'warning' | 'destructive' | 'secondary'> = {
  ONLINE: 'success',
  WARNING: 'warning',
  ALARM: 'destructive',
  OFFLINE: 'secondary',
  UNKNOWN: 'secondary',
};

const DEVICE_STATUS_VARIANT: Record<DeviceStatus, 'success' | 'warning' | 'destructive' | 'secondary'> = {
  ONLINE: 'success',
  ERROR: 'destructive',
  OFFLINE: 'secondary',
  UNKNOWN: 'secondary',
};

export function NodeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const { data: node, isLoading } = useQuery({
    queryKey: ['nodes', id],
    queryFn: () => nodesApi.get(id!).then((r) => r.data),
    enabled: Boolean(id),
  });

  useEffect(() => {
    if (!id) return;
    const socket = getSocket();
    socket?.emit('join_node', id);

    const handleDeviceUpdate = () => queryClient.invalidateQueries({ queryKey: ['nodes', id] });
    socket?.on('device:state', handleDeviceUpdate);
    socket?.on('device:command', handleDeviceUpdate);

    return () => {
      socket?.emit('leave_node', id);
      socket?.off('device:state', handleDeviceUpdate);
      socket?.off('device:command', handleDeviceUpdate);
    };
  }, [id, queryClient]);

  if (isLoading) {
    return <div className="p-6 font-mono text-sm text-muted-foreground">ЗАГРУЗКА...</div>;
  }

  if (!node) {
    return <div className="p-6 text-muted-foreground">Узел не найден</div>;
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-muted-foreground">
            <span>{node.code}</span>
          </div>
          <h1 className="text-2xl font-semibold">{node.name}</h1>
          {node.address && <p className="text-sm text-muted-foreground">{node.address}</p>}
        </div>
        <Badge variant={NODE_STATUS_VARIANT[node.status]} className="gap-1.5 font-mono tracking-wide">
          <StatusDot status={node.status} />
          {node.status}
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-6">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="font-mono text-xs uppercase tracking-widest">Оборудование узла</CardTitle>
            <AddDeviceDialog nodeId={node.id} />
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {node.devices.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Оборудование пока не добавлено. Нажмите «Добавить устройство», чтобы подключить
                кондиционер, генератор, датчик или другое оборудование.
              </p>
            )}
            {node.devices.map((device) => {
              const Icon = getDeviceIcon(device.deviceType.icon);
              return (
                <div
                  key={device.id}
                  className="flex items-center justify-between rounded-md border border-border bg-black/10 px-3 py-2 text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <div>
                      <div className="font-medium text-foreground">{device.name}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        {device.deviceType.name} · {device.driver.name}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Badge variant={DEVICE_STATUS_VARIANT[device.status]} className="gap-1.5 font-mono">
                      <StatusDot status={device.status} />
                      {device.status}
                    </Badge>
                    <ThresholdRulesDialog deviceId={device.id} deviceName={device.name} />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-mono text-xs uppercase tracking-widest">Схема помещения</CardTitle>
          </CardHeader>
          <CardContent>
            <LayoutEditor node={node} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
