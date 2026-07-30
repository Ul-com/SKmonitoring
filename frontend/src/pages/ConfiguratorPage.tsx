import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AddDeviceDialog } from '@/components/configurator/AddDeviceDialog';
import { nodesApi } from '@/services/nodes.service';
import { devicesApi } from '@/services/devices.service';

type Step = 1 | 2 | 3;

const STEP_TITLES: Record<Step, string> = {
  1: 'Основная информация об узле',
  2: 'Схема помещения (необязательно)',
  3: 'Оборудование',
};

export function ConfiguratorPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<Step>(1);
  const [nodeId, setNodeId] = useState<string | null>(null);
  const [nodeName, setNodeName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const createNodeMutation = useMutation({
    mutationFn: (payload: { code: string; name: string; address?: string }) => nodesApi.create(payload).then((r) => r.data),
    onSuccess: (node) => {
      queryClient.invalidateQueries({ queryKey: ['nodes'] });
      setNodeId(node.id);
      setStep(2);
    },
    onError: () => setError('Не удалось создать узел — возможно, такой код уже используется'),
  });

  const handleCreateNode = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const form = new FormData(event.currentTarget);
    const code = String(form.get('code') ?? '').trim();
    const name = String(form.get('name') ?? '').trim();
    const address = String(form.get('address') ?? '').trim();
    setNodeName(name);
    createNodeMutation.mutate({ code, name, address: address || undefined });
  };

  return (
    <div className="mx-auto max-w-2xl p-6">
      <h1 className="mb-1 text-2xl font-semibold">Добавление узла</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Шаг {step} из 3 — {STEP_TITLES[step]}
      </p>

      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>{STEP_TITLES[1]}</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="flex flex-col gap-4" onSubmit={handleCreateNode}>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="code">Код узла</Label>
                <Input id="code" name="code" required placeholder="Например: NODE-014" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="name">Название</Label>
                <Input id="name" name="name" required placeholder="Например: АТС Северная" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="address">Адрес</Label>
                <Input id="address" name="address" placeholder="Необязательно" />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" disabled={createNodeMutation.isPending} className="mt-2 self-start">
                {createNodeMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Далее
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {step === 2 && nodeId && <LayoutStep nodeId={nodeId} onNext={() => setStep(3)} onSkip={() => setStep(3)} />}

      {step === 3 && nodeId && (
        <DevicesStep nodeId={nodeId} nodeName={nodeName} onFinish={() => navigate(`/nodes/${nodeId}`)} />
      )}
    </div>
  );
}

function LayoutStep({ nodeId, onNext, onSkip }: { nodeId: string; onNext: () => void; onSkip: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const dimensionsRef = useRef<{ width: number; height: number } | null>(null);

  const uploadMutation = useMutation({
    mutationFn: () => {
      const dims = dimensionsRef.current;
      if (!file || !dims) throw new Error('Файл не выбран');
      return nodesApi.uploadLayout(nodeId, file, dims.width, dims.height);
    },
    onSuccess: onNext,
  });

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0] ?? null;
    setFile(selected);
    if (!selected) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selected);
    setPreviewUrl(url);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{STEP_TITLES[2]}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Загрузите план помещения — после этого на узле можно будет расставить иконки оборудования
          на схеме. Этот шаг можно пропустить и вернуться к нему позже.
        </p>
        <Input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={handleFileChange} />
        {previewUrl && (
          <img
            src={previewUrl}
            alt="Предпросмотр схемы"
            className="max-h-64 rounded-md border border-border object-contain"
            onLoad={(e) => {
              dimensionsRef.current = {
                width: e.currentTarget.naturalWidth,
                height: e.currentTarget.naturalHeight,
              };
            }}
          />
        )}
        <div className="flex gap-2">
          <Button
            onClick={() => uploadMutation.mutate()}
            disabled={!file || uploadMutation.isPending}
          >
            {uploadMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Загрузить и продолжить
          </Button>
          <Button variant="ghost" onClick={onSkip}>
            Пропустить
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function DevicesStep({ nodeId, nodeName, onFinish }: { nodeId: string; nodeName: string; onFinish: () => void }) {
  const { data: devices } = useQuery({
    queryKey: ['devices', nodeId],
    queryFn: () => devicesApi.listByNode(nodeId).then((r) => r.data),
  });

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle>
          {STEP_TITLES[3]} {nodeName && `— ${nodeName}`}
        </CardTitle>
        <AddDeviceDialog nodeId={nodeId} />
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {devices?.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Устройств пока нет. Добавьте кондиционер, генератор, датчик или другое оборудование узла.
          </p>
        )}
        {devices?.map((device) => (
          <div key={device.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm">
            <span>{device.name}</span>
            <span className="text-muted-foreground">{device.deviceType.name}</span>
          </div>
        ))}
        <Button className="mt-4 self-start" onClick={onFinish}>
          Готово
        </Button>
      </CardContent>
    </Card>
  );
}
