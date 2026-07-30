import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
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
import { Select } from '@/components/ui/select';
import { SchemaForm } from './SchemaForm';
import { deviceTypesApi } from '@/services/device-types.service';
import { driversApi, type ConnectionTestResult } from '@/services/drivers.service';
import { devicesApi } from '@/services/devices.service';

interface AddDeviceDialogProps {
  nodeId: string;
}

export function AddDeviceDialog({ nodeId }: AddDeviceDialogProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [deviceTypeId, setDeviceTypeId] = useState('');
  const [driverId, setDriverId] = useState('');
  const [name, setName] = useState('');
  const [connection, setConnection] = useState<Record<string, unknown>>({});
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null);

  const { data: deviceTypes } = useQuery({
    queryKey: ['device-types'],
    queryFn: () => deviceTypesApi.list().then((r) => r.data),
    enabled: open,
  });

  const { data: drivers } = useQuery({
    queryKey: ['drivers'],
    queryFn: () => driversApi.list().then((r) => r.data),
    enabled: open,
  });

  const selectedDeviceType = deviceTypes?.find((t) => t.id === deviceTypeId);
  const availableDrivers = useMemo(
    () => drivers?.filter((d) => !selectedDeviceType || d.supportedDeviceTypes.includes(selectedDeviceType.key)) ?? [],
    [drivers, selectedDeviceType],
  );
  const selectedDriver = drivers?.find((d) => d.id === driverId);

  const resetForm = () => {
    setDeviceTypeId('');
    setDriverId('');
    setName('');
    setConnection({});
    setTestResult(null);
  };

  const testMutation = useMutation({
    mutationFn: () => driversApi.testConnection(selectedDriver!.key, connection).then((r) => r.data),
    onSuccess: (result) => setTestResult(result),
    onError: () => setTestResult({ success: false, message: 'Не удалось выполнить проверку' }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      devicesApi.create({ nodeId, deviceTypeId, driverId, name, connection }).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['devices', nodeId] });
      setOpen(false);
      resetForm();
    },
  });

  const handleDeviceTypeChange = (value: string) => {
    setDeviceTypeId(value);
    setDriverId('');
    setConnection({});
    setTestResult(null);
  };

  const handleDriverChange = (value: string) => {
    setDriverId(value);
    setConnection({});
    setTestResult(null);
  };

  const canSave = Boolean(deviceTypeId && driverId && name && testResult?.success);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) resetForm();
      }}
    >
      <DialogTrigger asChild>
        <Button>Добавить устройство</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Новое устройство</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="device-type">Тип устройства</Label>
            <Select id="device-type" value={deviceTypeId} onChange={(e) => handleDeviceTypeChange(e.target.value)}>
              <option value="">Выберите тип...</option>
              {deviceTypes?.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </Select>
          </div>

          {deviceTypeId && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="driver">Драйвер</Label>
              <Select id="driver" value={driverId} onChange={(e) => handleDriverChange(e.target.value)}>
                <option value="">Выберите драйвер...</option>
                {availableDrivers.map((driver) => (
                  <option key={driver.id} value={driver.id} disabled={!driver.isEnabled}>
                    {driver.name}
                    {!driver.isEnabled ? ' (недоступен)' : ''}
                  </option>
                ))}
              </Select>
              {availableDrivers.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  Для этого типа устройства пока нет зарегистрированного драйвера.
                </p>
              )}
            </div>
          )}

          {driverId && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="device-name">Название устройства</Label>
              <Input id="device-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Например: Кондиционер зал 1" />
            </div>
          )}

          {selectedDriver && (
            <SchemaForm
              schema={selectedDriver.configSchema as never}
              values={connection}
              onChange={(next) => {
                setConnection(next);
                setTestResult(null);
              }}
            />
          )}

          {testResult && (
            <div
              className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm ${
                testResult.success ? 'border-success/40 text-success' : 'border-destructive/40 text-destructive'
              }`}
            >
              {testResult.success ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
              {testResult.message}
            </div>
          )}
        </div>

        <DialogFooter>
          {selectedDriver && (
            <Button
              variant="outline"
              onClick={() => testMutation.mutate()}
              disabled={testMutation.isPending}
            >
              {testMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Проверить соединение
            </Button>
          )}
          <Button onClick={() => createMutation.mutate()} disabled={!canSave || createMutation.isPending}>
            {createMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Сохранить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
