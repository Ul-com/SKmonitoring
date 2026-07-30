import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Loader2, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { alertRulesApi } from '@/services/alert-rules.service';
import type { AlertOperator, AlertRule, AlertSeverity } from '@/types';

const OPERATOR_LABEL: Record<AlertOperator, string> = {
  GT: 'больше >',
  GTE: 'больше или равно ≥',
  LT: 'меньше <',
  LTE: 'меньше или равно ≤',
  EQ: 'равно =',
  NEQ: 'не равно ≠',
};

interface ThresholdRulesDialogProps {
  deviceId: string;
  deviceName: string;
}

export function ThresholdRulesDialog({ deviceId, deviceName }: ThresholdRulesDialogProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['alert-rules', 'for-device', deviceId],
    queryFn: () => alertRulesApi.forDevice(deviceId).then((r) => r.data),
    enabled: open,
  });

  const createMutation = useMutation({
    mutationFn: (payload: {
      metricKey: string;
      operator: AlertOperator;
      threshold: number;
      severity: AlertSeverity;
      message: string;
    }) => alertRulesApi.create({ deviceId, ...payload }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alert-rules', 'for-device', deviceId] });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => alertRulesApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alert-rules', 'for-device', deviceId] });
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    createMutation.mutate({
      metricKey: String(form.get('metricKey') ?? '').trim(),
      operator: String(form.get('operator') ?? 'GT') as AlertOperator,
      threshold: Number(form.get('threshold') ?? 0),
      severity: String(form.get('severity') ?? 'WARNING') as AlertSeverity,
      message: String(form.get('message') ?? '').trim(),
    });
    event.currentTarget.reset();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" title="Пороги аварий">
          <Bell className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Пороги аварий — {deviceName}</DialogTitle>
        </DialogHeader>

        {isLoading && <p className="text-sm text-muted-foreground">Загрузка...</p>}

        {data && (
          <div className="flex flex-col gap-5">
            <div>
              <h3 className="mb-2 text-sm font-medium text-muted-foreground">
                Дефолты типа устройства (только чтение)
              </h3>
              {data.defaultRules.length === 0 && (
                <p className="text-xs text-muted-foreground">Для этого типа устройства дефолтов не задано.</p>
              )}
              <div className="flex flex-col gap-2">
                {data.defaultRules.map((rule) => (
                  <RuleRow key={rule.id} rule={rule} />
                ))}
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-sm font-medium text-muted-foreground">
                Переопределения для этого устройства
              </h3>
              {data.ownRules.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  Переопределений нет — действуют дефолты типа устройства.
                </p>
              )}
              <div className="flex flex-col gap-2">
                {data.ownRules.map((rule) => (
                  <RuleRow key={rule.id} rule={rule} onRemove={() => removeMutation.mutate(rule.id)} />
                ))}
              </div>
            </div>

            <form className="flex flex-col gap-3 border-t border-border pt-4" onSubmit={handleSubmit}>
              <h3 className="text-sm font-medium text-foreground">Добавить переопределение</h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="metricKey">Метрика</Label>
                  <Input id="metricKey" name="metricKey" required placeholder="temperature" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="operator">Условие</Label>
                  <Select id="operator" name="operator" defaultValue="GT">
                    {Object.entries(OPERATOR_LABEL).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="threshold">Порог</Label>
                  <Input id="threshold" name="threshold" type="number" step="any" required />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="severity">Важность</Label>
                  <Select id="severity" name="severity" defaultValue="WARNING">
                    <option value="INFO">Информация</option>
                    <option value="WARNING">Предупреждение</option>
                    <option value="CRITICAL">Критическая</option>
                  </Select>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="message">Сообщение аварии</Label>
                <Input
                  id="message"
                  name="message"
                  required
                  placeholder="Температура {value}°C превышает порог {threshold}°C"
                />
              </div>
              <Button type="submit" disabled={createMutation.isPending} className="self-start">
                {createMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Добавить
              </Button>
            </form>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function RuleRow({ rule, onRemove }: { rule: AlertRule; onRemove?: () => void }) {
  return (
    <div className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm">
      <div>
        <span className="font-medium text-foreground">{rule.metricKey}</span>{' '}
        <span className="text-muted-foreground">{OPERATOR_LABEL[rule.operator]}</span>{' '}
        <span className="font-medium text-foreground">{rule.threshold}</span>
        <div className="mt-0.5 flex items-center gap-2">
          <Badge variant={rule.severity === 'CRITICAL' ? 'destructive' : rule.severity === 'WARNING' ? 'warning' : 'secondary'}>
            {rule.severity}
          </Badge>
          <span className="text-xs text-muted-foreground">{rule.message}</span>
        </div>
      </div>
      {onRemove && (
        <Button variant="ghost" size="icon" onClick={onRemove}>
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}
