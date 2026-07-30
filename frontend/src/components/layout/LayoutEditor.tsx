import { useRef, useState, type DragEvent, type PointerEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatusDot } from '@/components/ui/status-dot';
import { getDeviceIcon } from '@/lib/device-icons';
import { nodesApi } from '@/services/nodes.service';
import type { Device, NodeDetail } from '@/types';

const API_ORIGIN = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api').replace(/\/api\/?$/, '');
const CLICK_THRESHOLD_PX = 6;
const GRID_BACKGROUND =
  'radial-gradient(circle, rgba(148,163,184,0.18) 1px, transparent 1px)';

interface Coords {
  x: number;
  y: number;
}

interface LayoutEditorProps {
  node: NodeDetail;
}

/**
 * Интерактивная схема помещения: перетаскивание устройств из палитры на план,
 * последующее перемещение уже размещённых иконок (pointer events, координаты
 * нормализованы 0..1 — не зависят от масштаба отображения) и карточка устройства
 * по клику с возможностью открепить его от схемы.
 */
export function LayoutEditor({ node }: LayoutEditorProps) {
  const queryClient = useQueryClient();
  const containerRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{ deviceId: string; startX: number; startY: number; moved: boolean } | null>(null);

  const [livePositions, setLivePositions] = useState<Record<string, Coords>>({});
  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);

  const positionsByDevice = new Map(node.layout?.positions.map((p) => [p.deviceId, p]) ?? []);
  const placedDevices = node.devices.filter((d) => positionsByDevice.has(d.id));
  const unplacedDevices = node.devices.filter((d) => !positionsByDevice.has(d.id));
  const activeDevice = node.devices.find((d) => d.id === activeDeviceId) ?? null;

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['nodes', node.id] });

  const setPositionMutation = useMutation({
    mutationFn: ({ deviceId, x, y }: { deviceId: string } & Coords) => nodesApi.setDevicePosition(node.id, deviceId, x, y),
    onSuccess: invalidate,
  });

  const removePositionMutation = useMutation({
    mutationFn: (deviceId: string) => nodesApi.removeDevicePosition(node.id, deviceId),
    onSuccess: () => {
      invalidate();
      setActiveDeviceId(null);
    },
  });

  const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

  const coordsFromEvent = (clientX: number, clientY: number): Coords => {
    const rect = containerRef.current!.getBoundingClientRect();
    return { x: clamp01((clientX - rect.left) / rect.width), y: clamp01((clientY - rect.top) / rect.height) };
  };

  const handleDragOver = (e: DragEvent) => e.preventDefault();

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    const deviceId = e.dataTransfer.getData('text/plain');
    if (!deviceId) return;
    setPositionMutation.mutate({ deviceId, ...coordsFromEvent(e.clientX, e.clientY) });
  };

  const handlePointerDown = (e: PointerEvent<HTMLButtonElement>, deviceId: string) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragState.current = { deviceId, startX: e.clientX, startY: e.clientY, moved: false };
  };

  const handlePointerMove = (e: PointerEvent) => {
    const drag = dragState.current;
    if (!drag) return;
    if (!drag.moved) {
      const dx = Math.abs(e.clientX - drag.startX);
      const dy = Math.abs(e.clientY - drag.startY);
      if (dx > CLICK_THRESHOLD_PX || dy > CLICK_THRESHOLD_PX) {
        drag.moved = true;
      }
    }
    if (drag.moved) {
      setLivePositions((prev) => ({ ...prev, [drag.deviceId]: coordsFromEvent(e.clientX, e.clientY) }));
    }
  };

  const handlePointerUp = (e: PointerEvent<HTMLButtonElement>, deviceId: string) => {
    const drag = dragState.current;
    dragState.current = null;
    if (!drag) return;

    if (!drag.moved) {
      setActiveDeviceId((current) => (current === deviceId ? null : deviceId));
      return;
    }

    setPositionMutation.mutate({ deviceId, ...coordsFromEvent(e.clientX, e.clientY) });
    setLivePositions((prev) => {
      const next = { ...prev };
      delete next[deviceId];
      return next;
    });
  };

  if (!node.layout) {
    return (
      <p className="text-sm text-muted-foreground">
        Схема помещения не загружена. Загрузите план в конфигураторе узла, чтобы расставить оборудование.
      </p>
    );
  }

  return (
    <div className="flex gap-4">
      <div className="w-44 shrink-0">
        <h4 className="mb-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">Не размещено</h4>
        <div className="flex flex-col gap-1.5">
          {unplacedDevices.length === 0 && (
            <p className="text-xs text-muted-foreground">Всё оборудование размещено на схеме.</p>
          )}
          {unplacedDevices.map((device) => {
            const Icon = getDeviceIcon(device.deviceType.icon);
            return (
              <div
                key={device.id}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('text/plain', device.id)}
                className="flex cursor-grab items-center gap-2 rounded-md border border-dashed border-border bg-card/50 px-2 py-1.5 text-xs active:cursor-grabbing"
              >
                <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate">{device.name}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div
        ref={containerRef}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onPointerMove={handlePointerMove}
        style={{ backgroundImage: GRID_BACKGROUND, backgroundSize: '16px 16px' }}
        className="relative flex-1 overflow-hidden rounded-md border border-border bg-black/20"
      >
        <img
          src={`${API_ORIGIN}${node.layout.imageUrl}`}
          alt="Схема помещения"
          className="pointer-events-none block w-full select-none"
          draggable={false}
        />

        {placedDevices.map((device) => {
          const stored = positionsByDevice.get(device.id)!;
          const pos = livePositions[device.id] ?? stored;
          const Icon = getDeviceIcon(device.deviceType.icon);

          return (
            <button
              key={device.id}
              onPointerDown={(e) => handlePointerDown(e, device.id)}
              onPointerUp={(e) => handlePointerUp(e, device.id)}
              style={{ left: `${pos.x * 100}%`, top: `${pos.y * 100}%` }}
              className="group absolute flex -translate-x-1/2 -translate-y-1/2 touch-none flex-col items-center gap-1"
            >
              <span className="relative flex h-9 w-9 items-center justify-center rounded-full border border-primary/40 bg-card/90 text-foreground shadow-lg backdrop-blur transition-transform group-hover:scale-110">
                <Icon className="h-4 w-4" />
                <StatusDot status={device.status} className="absolute -right-0.5 -top-0.5" />
              </span>
              <span className="rounded bg-background/80 px-1 font-mono text-[10px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                {device.name}
              </span>
            </button>
          );
        })}

        {activeDevice && (
          <DeviceInfoCard
            device={activeDevice}
            position={livePositions[activeDevice.id] ?? positionsByDevice.get(activeDevice.id)!}
            onClose={() => setActiveDeviceId(null)}
            onUnpin={() => removePositionMutation.mutate(activeDevice.id)}
          />
        )}
      </div>
    </div>
  );
}

function DeviceInfoCard({
  device,
  position,
  onClose,
  onUnpin,
}: {
  device: Device;
  position: Coords;
  onClose: () => void;
  onUnpin: () => void;
}) {
  return (
    <div
      style={{ left: `${position.x * 100}%`, top: `${position.y * 100}%` }}
      className="absolute z-10 ml-5 w-48 -translate-y-1/2 rounded-md border border-primary/30 bg-popover/95 p-3 text-xs shadow-xl backdrop-blur"
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <div className="font-medium text-foreground">{device.name}</div>
          <div className="text-muted-foreground">{device.deviceType.name}</div>
        </div>
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="mb-3 flex items-center gap-1.5">
        <StatusDot status={device.status} />
        <span className="font-mono uppercase text-muted-foreground">{device.status}</span>
      </div>
      <Button variant="outline" size="sm" className="w-full" onClick={onUnpin}>
        Открепить от схемы
      </Button>
    </div>
  );
}
