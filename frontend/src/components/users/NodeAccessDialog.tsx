import { useEffect, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { nodesApi } from '@/services/nodes.service';
import { usersApi, type NodeAccessInput } from '@/services/users.service';

interface NodeAccessDialogProps {
  userId: string;
  userName: string;
  trigger: ReactNode;
}

type AccessState = Record<string, { canView: boolean; canControl: boolean }>;

/** Точечный доступ пользователя к узлам поверх ролевых прав — просмотр и/или управление, по узлу. */
export function NodeAccessDialog({ userId, userName, trigger }: NodeAccessDialogProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [access, setAccess] = useState<AccessState>({});

  const { data: nodes } = useQuery({
    queryKey: ['nodes'],
    queryFn: () => nodesApi.list().then((r) => r.data),
    enabled: open,
  });

  const { data: currentAccess } = useQuery({
    queryKey: ['users', userId, 'node-access'],
    queryFn: () => usersApi.getNodeAccess(userId).then((r) => r.data),
    enabled: open,
  });

  useEffect(() => {
    if (!currentAccess) return;
    const next: AccessState = {};
    for (const entry of currentAccess) {
      next[entry.nodeId] = { canView: entry.canView, canControl: entry.canControl };
    }
    setAccess(next);
  }, [currentAccess]);

  const mutation = useMutation({
    mutationFn: () => {
      const entries: NodeAccessInput[] = Object.entries(access)
        .filter(([, v]) => v.canView || v.canControl)
        .map(([nodeId, v]) => ({ nodeId, canView: v.canView, canControl: v.canControl }));
      return usersApi.setNodeAccess(userId, entries);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users', userId, 'node-access'] });
      setOpen(false);
    },
  });

  const setNodeAccess = (nodeId: string, patch: Partial<{ canView: boolean; canControl: boolean }>) => {
    setAccess((prev) => {
      const current = prev[nodeId] ?? { canView: false, canControl: false };
      const next = { ...current, ...patch };
      if (next.canControl) next.canView = true;
      if (!next.canView) next.canControl = false;
      return { ...prev, [nodeId]: next };
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Доступ к узлам — {userName}</DialogTitle>
        </DialogHeader>

        <div className="flex max-h-96 flex-col gap-1 overflow-y-auto">
          {nodes?.length === 0 && <p className="text-sm text-muted-foreground">Узлов пока нет.</p>}
          {nodes?.map((node) => {
            const entry = access[node.id] ?? { canView: false, canControl: false };
            return (
              <div
                key={node.id}
                className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-foreground">{node.name}</div>
                  <div className="font-mono text-[11px] text-muted-foreground">{node.code}</div>
                </div>
                <div className="flex shrink-0 gap-3">
                  <label className="flex items-center gap-1.5 text-xs">
                    <input
                      type="checkbox"
                      checked={entry.canView}
                      onChange={(e) => setNodeAccess(node.id, { canView: e.target.checked })}
                    />
                    Просмотр
                  </label>
                  <label className="flex items-center gap-1.5 text-xs">
                    <input
                      type="checkbox"
                      checked={entry.canControl}
                      onChange={(e) => setNodeAccess(node.id, { canControl: e.target.checked })}
                    />
                    Управление
                  </label>
                </div>
              </div>
            );
          })}
        </div>

        <DialogFooter>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Сохранить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
