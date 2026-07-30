import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { MapContainer, Marker, Popup, TileLayer, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import 'leaflet/dist/leaflet.css';
import { MapPin, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { nodesApi } from '@/services/nodes.service';
import { useSelectedNodeStore } from '@/store/selected-node.store';

// Vite не резолвит дефолтные иконки Leaflet автоматически — подставляем явно.
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const DEFAULT_CENTER: [number, number] = [55.751244, 37.618423]; // Москва — центр по умолчанию

function MapClickHandler({ active, onClick }: { active: boolean; onClick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      if (active) onClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export function MapPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const setSelectedNodeId = useSelectedNodeStore((s) => s.setSelectedNodeId);

  const { data: nodes } = useQuery({
    queryKey: ['nodes'],
    queryFn: () => nodesApi.list().then((r) => r.data),
  });

  const [isPlacing, setIsPlacing] = useState(false);
  const [pendingCoords, setPendingCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [pickedNodeId, setPickedNodeId] = useState<string | null>(null);

  const placeMutation = useMutation({
    mutationFn: () => {
      if (!pendingCoords || !pickedNodeId) throw new Error('Не выбран узел');
      return nodesApi.update(pickedNodeId, { latitude: pendingCoords.lat, longitude: pendingCoords.lng });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nodes'] });
      setPendingCoords(null);
      setPickedNodeId(null);
    },
  });

  const withCoords = nodes?.filter((n) => n.latitude != null && n.longitude != null) ?? [];

  const handleMarkerClick = (nodeId: string) => {
    setSelectedNodeId(nodeId);
    navigate('/');
  };

  return (
    <div className="flex h-screen flex-col p-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Карта объектов</h1>
        <Button
          variant={isPlacing ? 'secondary' : 'default'}
          className="font-mono text-xs uppercase tracking-wider"
          onClick={() => setIsPlacing((prev) => !prev)}
        >
          <MapPin className="mr-2 h-4 w-4" />
          {isPlacing ? 'Кликните по карте...' : 'Разместить узел на карте'}
        </Button>
      </div>

      <div className={`flex-1 overflow-hidden rounded-lg border ${isPlacing ? 'border-primary' : 'border-border'}`}>
        <MapContainer center={DEFAULT_CENTER} zoom={5} className="h-full w-full">
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapClickHandler
            active={isPlacing}
            onClick={(lat, lng) => {
              setPendingCoords({ lat, lng });
              setIsPlacing(false);
            }}
          />
          {withCoords.map((node) => (
            <Marker
              key={node.id}
              position={[node.latitude!, node.longitude!]}
              eventHandlers={{ click: () => handleMarkerClick(node.id) }}
            >
              <Popup>
                <strong>{node.name}</strong>
                <br />
                {node.address}
                <br />
                <span className="text-xs text-muted-foreground">Нажмите на метку — откроется дашборд</span>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      <Dialog
        open={Boolean(pendingCoords)}
        onOpenChange={(open) => {
          if (!open) {
            setPendingCoords(null);
            setPickedNodeId(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Какой это узел?</DialogTitle>
          </DialogHeader>

          <div className="flex max-h-80 flex-col gap-1 overflow-y-auto">
            {nodes?.length === 0 && <p className="text-sm text-muted-foreground">Узлов пока нет.</p>}
            {nodes?.map((node) => (
              <label
                key={node.id}
                className="flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent/40"
              >
                <input
                  type="radio"
                  name="node"
                  checked={pickedNodeId === node.id}
                  onChange={() => setPickedNodeId(node.id)}
                />
                <span className="font-medium text-foreground">{node.name}</span>
                <span className="font-mono text-xs text-muted-foreground">{node.code}</span>
                {node.latitude != null && (
                  <span className="ml-auto text-xs text-muted-foreground">уже на карте</span>
                )}
              </label>
            ))}
          </div>

          <DialogFooter>
            <Button onClick={() => placeMutation.mutate()} disabled={!pickedNodeId || placeMutation.isPending}>
              {placeMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Подтвердить
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
