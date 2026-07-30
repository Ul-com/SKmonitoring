import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Plus, Trash2, UserCog } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { TechFrame } from '@/components/ui/tech-frame';
import { NodeAccessDialog } from '@/components/users/NodeAccessDialog';
import { UserFormDialog } from '@/components/users/UserFormDialog';
import { usersApi } from '@/services/users.service';
import { useAuthStore } from '@/store/auth.store';

export function UsersPage() {
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);

  const { data: users, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => usersApi.list().then((r) => r.data),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => usersApi.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  });

  const handleRemove = (id: string, email: string) => {
    if (window.confirm(`Удалить пользователя ${email}? Действие необратимо.`)) {
      removeMutation.mutate(id);
    }
  };

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between border-b border-border pb-4">
        <h1 className="text-2xl font-semibold">Пользователи</h1>
        <UserFormDialog
          trigger={
            <Button className="font-mono text-xs uppercase tracking-wider">
              <Plus className="mr-2 h-4 w-4" />
              Добавить пользователя
            </Button>
          }
        />
      </div>

      {isLoading && <p className="font-mono text-sm text-muted-foreground">Загрузка...</p>}

      <TechFrame>
        <Card>
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {users?.map((user) => (
                <div key={user.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium text-foreground">{user.fullName}</span>
                      {user.isSuperAdmin && (
                        <Badge className="font-mono">ADMIN</Badge>
                      )}
                      {!user.isActive && (
                        <Badge variant="secondary" className="font-mono">
                          Отключён
                        </Badge>
                      )}
                    </div>
                    <div className="truncate font-mono text-xs text-muted-foreground">{user.email}</div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {user.roles.map((r) => (
                        <Badge key={r.role.id} variant="outline" className="font-mono text-[10px]">
                          {r.role.name}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <NodeAccessDialog
                      userId={user.id}
                      userName={user.fullName}
                      trigger={
                        <Button variant="ghost" size="icon" title="Доступ к узлам">
                          <KeyRound className="h-4 w-4" />
                        </Button>
                      }
                    />
                    <UserFormDialog
                      user={user}
                      trigger={
                        <Button variant="ghost" size="icon" title="Редактировать">
                          <UserCog className="h-4 w-4" />
                        </Button>
                      }
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Удалить"
                      disabled={user.id === currentUser?.id}
                      onClick={() => handleRemove(user.id, user.email)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </TechFrame>
    </div>
  );
}
