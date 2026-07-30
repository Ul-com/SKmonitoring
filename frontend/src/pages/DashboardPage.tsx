import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { AlertTriangle, Server, Wifi, WifiOff } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { StatusDot } from '@/components/ui/status-dot';
import { TechFrame } from '@/components/ui/tech-frame';
import { getDeviceIcon } from '@/lib/device-icons';
import { formatDeviceMetrics, PRIMARY_METRIC_KEYS } from '@/lib/metric-format';
import { nodesApi } from '@/services/nodes.service';
import { alertsApi } from '@/services/alerts.service';
import { devicesApi } from '@/services/devices.service';
import { getSocket } from '@/services/socket';
import { useSelectedNodeStore } from '@/store/selected-node.store';
import type { NodeStatus } from '@/types';

const NODE_STATUS_VARIANT: Record<NodeStatus, 'success' | 'warning' | 'destructive' | 'secondary'> = {
  ONLINE: 'success',
  WARNING: 'warning',
  ALARM: 'destructive',
  OFFLINE: 'secondary',
  UNKNOWN: 'secondary',
};

export function DashboardPage() {
  const queryClient = useQueryClient();
  const { selectedNodeId, setSelectedNodeId } = useSelectedNodeStore();

  const { data: nodes } = useQuery({
    queryKey: ['nodes'],
    queryFn: () => nodesApi.list().then((r) => r.data),
  });

  const { data: activeAlerts } = useQuery({
    queryKey: ['alerts', 'ACTIVE'],
    queryFn: () => alertsApi.list({ status: 'ACTIVE' }).then((r) => r.data),
  });

  // Дефолт — первый узел из списка, если оператор ещё ничего не выбирал (и выбранный узел не удалили).
  useEffect(() => {
    if (!nodes || nodes.length === 0) return;
    const stillExists = nodes.some((n) => n.id === selectedNodeId);
    if (!selectedNodeId || !stillExists) {
      setSelectedNodeId(nodes[0].id);
    }
  }, [nodes, selectedNodeId, setSelectedNodeId]);

  const { data: nodeDevices } = useQuery({
    queryKey: ['devices', selectedNodeId],
    queryFn: () => devicesApi.listByNode(selectedNodeId!).then((r) => r.data),
    enabled: Boolean(selectedNodeId),
    refetchInterval: 30_000,
  });

  useEffect(() => {
    const socket = getSocket();
    const invalidate = () => queryClient.invalidateQueries({ queryKey: ['devices', selectedNodeId] });
    socket?.on('device:state', invalidate);
    return () => {
      socket?.off('device:state', invalidate);
    };
  }, [queryClient, selectedNodeId]);

  const total = nodes?.length ?? 0;
  const online = nodes?.filter((n) => n.status === 'ONLINE').length ?? 0;
  const offline = nodes?.filter((n) => n.status === 'OFFLINE').length ?? 0;
  const alarms = activeAlerts?.length ?? 0;

  const stats = [
    { label: 'Всего узлов', value: total, icon: Server, border: 'border-l-primary', text: 'text-primary' },
    { label: 'В сети', value: online, icon: Wifi, border: 'border-l-success', text: 'text-success' },
    {
      label: 'Не в сети',
      value: offline,
      icon: WifiOff,
      border: 'border-l-muted-foreground',
      text: 'text-muted-foreground',
    },
    {
      label: 'Активные аварии',
      value: alarms,
      icon: AlertTriangle,
      border: 'border-l-destructive',
      text: 'text-destructive',
    },
  ];

  const devicesWithState = nodeDevices?.filter((d) => d.state && Object.keys(d.state).length > 0) ?? [];
  const selectedNode = nodes?.find((n) => n.id === selectedNodeId);

  return (
    <div className="p-6">
      <div className="mb-6 flex items-baseline justify-between border-b border-border pb-4">
        <h1 className="text-2xl font-semibold">Дашборд</h1>
        <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Мониторинг в реальном времени
        </span>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, border, text }) => (
          <TechFrame key={label}>
            <Card className={`border-l-2 ${border} bg-blueprint`}>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
                  <div className={`mt-1 font-mono text-3xl font-bold tabular-nums ${text}`}>
                    {String(value).padStart(2, '0')}
                  </div>
                </div>
                <Icon className={`h-6 w-6 shrink-0 opacity-70 ${text}`} />
              </CardContent>
            </Card>
          </TechFrame>
        ))}
      </div>

      <div className="mb-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            Живая телеметрия
          </h2>
          <Select
            className="w-64 font-mono text-xs"
            value={selectedNodeId ?? ''}
            onChange={(e) => setSelectedNodeId(e.target.value || null)}
          >
            <option value="" disabled>
              Выберите узел...
            </option>
            {nodes?.map((node) => (
              <option key={node.id} value={node.id}>
                {node.name} ({node.code})
              </option>
            ))}
          </Select>
        </div>

        {!selectedNodeId ? (
          <p className="text-sm text-muted-foreground">Выберите узел, чтобы увидеть его телеметрию.</p>
        ) : devicesWithState.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            У узла «{selectedNode?.name}» пока нет данных телеметрии — устройства ещё не опрошены.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {devicesWithState.map((device) => {
              const Icon = getDeviceIcon(device.deviceType.icon);
              const metrics = formatDeviceMetrics(device.state).filter((m) => PRIMARY_METRIC_KEYS.includes(m.key));
              const shown = metrics.length > 0 ? metrics : formatDeviceMetrics(device.state).slice(0, 3);

              return (
                <TechFrame key={device.id}>
                  <Card className="h-full bg-blueprint">
                    <CardContent className="p-4">
                      <div className="mb-2 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Icon className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm font-medium text-foreground">{device.name}</span>
                        </div>
                        <StatusDot status={device.status} />
                      </div>
                      <div className="flex flex-col gap-1">
                        {shown.map((metric) => (
                          <div key={metric.key} className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">{metric.label}</span>
                            <span className="font-mono font-medium tabular-nums text-foreground">{metric.value}</span>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </TechFrame>
              );
            })}
          </div>
        )}
      </div>

      <TechFrame>
        <Card>
          <CardContent className="p-0">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Узлы связи</h2>
              <Link to="/nodes" className="text-xs text-primary hover:underline">
                Все узлы →
              </Link>
            </div>
            <div className="divide-y divide-border">
              {nodes?.length === 0 && (
                <p className="p-4 text-sm text-muted-foreground">Узлов пока нет.</p>
              )}
              {nodes?.slice(0, 8).map((node) => (
                <Link
                  key={node.id}
                  to={`/nodes/${node.id}`}
                  className="flex items-center justify-between px-4 py-2.5 text-sm transition-colors hover:bg-accent/40"
                >
                  <div className="flex items-center gap-2.5">
                    <StatusDot status={node.status} />
                    <span className="font-medium text-foreground">{node.name}</span>
                    <span className="font-mono text-xs text-muted-foreground">{node.code}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs text-muted-foreground">
                      {node._count?.devices ?? 0} устройств
                    </span>
                    <Badge variant={NODE_STATUS_VARIANT[node.status]} className="font-mono">
                      {node.status}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      </TechFrame>
    </div>
  );
}
