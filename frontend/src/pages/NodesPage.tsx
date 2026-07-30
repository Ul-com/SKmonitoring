import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Plus } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { StatusDot } from '@/components/ui/status-dot';
import { nodesApi } from '@/services/nodes.service';
import type { NodeStatus } from '@/types';

const STATUS_VARIANT: Record<NodeStatus, 'success' | 'warning' | 'destructive' | 'secondary'> = {
  ONLINE: 'success',
  WARNING: 'warning',
  ALARM: 'destructive',
  OFFLINE: 'secondary',
  UNKNOWN: 'secondary',
};

const STATUS_LABEL: Record<NodeStatus, string> = {
  ONLINE: 'В сети',
  WARNING: 'Предупреждение',
  ALARM: 'Авария',
  OFFLINE: 'Не в сети',
  UNKNOWN: 'Неизвестно',
};

export function NodesPage() {
  const { data: nodes, isLoading } = useQuery({
    queryKey: ['nodes'],
    queryFn: () => nodesApi.list().then((r) => r.data),
  });

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between border-b border-border pb-4">
        <h1 className="text-2xl font-semibold">Узлы связи</h1>
        <Button asChild className="font-mono text-xs uppercase tracking-wider">
          <Link to="/nodes/new">
            <Plus className="mr-2 h-4 w-4" />
            Добавить узел
          </Link>
        </Button>
      </div>

      {isLoading && <p className="font-mono text-sm text-muted-foreground">Загрузка...</p>}
      {!isLoading && nodes?.length === 0 && (
        <p className="text-muted-foreground">Узлов пока нет. Добавьте первый узел через конфигуратор.</p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {nodes?.map((node) => (
          <Link key={node.id} to={`/nodes/${node.id}`}>
            <Card className="transition-colors hover:border-primary/50 hover:shadow-[0_0_0_1px] hover:shadow-primary/30">
              <CardHeader className="flex-row items-start justify-between space-y-0">
                <div>
                  <CardTitle className="text-base font-medium text-foreground">{node.name}</CardTitle>
                  <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">{node.code}</div>
                </div>
                <Badge variant={STATUS_VARIANT[node.status]} className="gap-1.5 font-mono">
                  <StatusDot status={node.status} />
                  {STATUS_LABEL[node.status]}
                </Badge>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                {node.address && <p>{node.address}</p>}
                <p className="mt-2 font-mono text-xs">
                  Устройств: <span className="text-foreground">{node._count?.devices ?? 0}</span>
                </p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
