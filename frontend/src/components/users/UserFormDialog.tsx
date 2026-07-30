import { useState, type FormEvent, type ReactNode } from 'react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { rolesApi } from '@/services/roles.service';
import { usersApi } from '@/services/users.service';
import type { ManagedUser } from '@/types';

interface UserFormDialogProps {
  trigger: ReactNode;
  user?: ManagedUser;
}

/** Один диалог на создание и редактирование пользователя — режим определяется наличием `user`. */
export function UserFormDialog({ trigger, user }: UserFormDialogProps) {
  const queryClient = useQueryClient();
  const isEdit = Boolean(user);
  const [open, setOpen] = useState(false);
  const [selectedRoleIds, setSelectedRoleIds] = useState<Set<string>>(
    () => new Set(user?.roles.map((r) => r.role.id) ?? []),
  );
  const [isActive, setIsActive] = useState(user?.isActive ?? true);
  const [error, setError] = useState<string | null>(null);

  const { data: roles } = useQuery({
    queryKey: ['roles'],
    queryFn: () => rolesApi.list().then((r) => r.data),
    enabled: open,
  });

  const mutation = useMutation({
    mutationFn: (formData: FormData) => {
      const email = String(formData.get('email') ?? '').trim();
      const password = String(formData.get('password') ?? '');
      const fullName = String(formData.get('fullName') ?? '').trim();
      const roleIds = Array.from(selectedRoleIds);

      if (isEdit && user) {
        return usersApi.update(user.id, {
          email,
          fullName,
          isActive,
          roleIds,
          ...(password ? { password } : {}),
        });
      }
      return usersApi.create({ email, password, fullName, roleIds });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setOpen(false);
    },
    onError: () => setError(isEdit ? 'Не удалось сохранить изменения' : 'Не удалось создать пользователя — возможно, такой email уже занят'),
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    mutation.mutate(new FormData(event.currentTarget));
  };

  const toggleRole = (roleId: string) => {
    setSelectedRoleIds((prev) => {
      const next = new Set(prev);
      if (next.has(roleId)) next.delete(roleId);
      else next.add(roleId);
      return next;
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? `Пользователь: ${user?.fullName}` : 'Новый пользователь'}</DialogTitle>
        </DialogHeader>

        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" required defaultValue={user?.email} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fullName">ФИО</Label>
            <Input id="fullName" name="fullName" required defaultValue={user?.fullName} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password">{isEdit ? 'Новый пароль' : 'Пароль'}</Label>
            <Input
              id="password"
              name="password"
              type="password"
              minLength={8}
              required={!isEdit}
              placeholder={isEdit ? 'Оставьте пустым, чтобы не менять' : undefined}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Роли</Label>
            <div className="flex flex-col gap-1.5 rounded-md border border-border p-2">
              {roles?.map((role) => (
                <label key={role.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={selectedRoleIds.has(role.id)}
                    onChange={() => toggleRole(role.id)}
                  />
                  {role.name}
                  {role.description && <span className="text-xs text-muted-foreground">— {role.description}</span>}
                </label>
              ))}
              {!roles && <span className="text-xs text-muted-foreground">Загрузка ролей...</span>}
            </div>
          </div>

          {isEdit && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              Учётная запись активна
            </label>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Сохранить
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
