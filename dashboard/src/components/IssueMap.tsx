import { useEffect, useRef } from 'react';
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import type { Issue, Severity } from '../types/contract';
import { CATEGORY_LABELS, SEVERITY_COLORS } from '../lib/labels';

const DEFAULT_CENTER: [number, number] = [41.0662, 29.0098]; // contract example location
const DRAWER_WIDTH = 440;

function radius(i: Issue, emphasised: boolean) {
  return 5 + Math.sqrt(i.reportCount) * 2.2 + (emphasised ? 3 : 0);
}

/** Fits all pins once on first load, then pans to the selected issue (left of the drawer). */
function Camera({ issues, selected, drawerOpen }: { issues: Issue[]; selected: Issue | null; drawerOpen: boolean }) {
  const map = useMap();
  const fitted = useRef(false);

  useEffect(() => {
    if (fitted.current || issues.length === 0) return;
    fitted.current = true;
    map.fitBounds(L.latLngBounds(issues.map((i) => [i.location.lat, i.location.lng])), { padding: [40, 40] });
  }, [issues, map]);

  // Primitive deps on purpose: pan when the selection changes, not on every poll.
  const lat = selected?.location.lat;
  const lng = selected?.location.lng;
  useEffect(() => {
    if (lat == null || lng == null) return;
    const zoom = map.getZoom();
    const point = map.project([lat, lng], zoom);
    const target = map.unproject(point.add([drawerOpen ? DRAWER_WIDTH / 2 : 0, 0]), zoom);
    map.panTo(target, { animate: true });
  }, [lat, lng, drawerOpen, map]);

  return null;
}

export function IssueMap({ issues, selectedId, hoveredId, drawerOpen, onSelect }: {
  issues: Issue[];
  selectedId: string | null;
  hoveredId: string | null;
  drawerOpen: boolean;
  onSelect: (id: string) => void;
}) {
  const selected = issues.find((i) => i.id === selectedId) ?? null;
  // Lowest priority first so the most important pins are drawn on top.
  const ordered = [...issues].sort((a, b) => a.priorityScore - b.priorityScore);

  return (
    <MapContainer center={DEFAULT_CENTER} zoom={14} className="absolute inset-0" zoomControl>
      <TileLayer
        className="base-tiles"
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        maxZoom={19}
      />
      <Camera issues={issues} selected={selected} drawerOpen={drawerOpen} />
      {ordered.map((i) => {
        const isSel = i.id === selectedId;
        const isHover = i.id === hoveredId;
        const muted = i.status === 'resolved' || i.status === 'dismissed';
        return (
          <CircleMarker
            key={`${i.id}-${isSel}-${isHover}`}
            center={[i.location.lat, i.location.lng]}
            radius={radius(i, isSel || isHover)}
            pathOptions={{
              color: isSel ? '#1d4ed8' : '#ffffff',
              weight: isSel ? 3 : 1.5,
              fillColor: SEVERITY_COLORS[i.severity],
              fillOpacity: muted ? 0.35 : 0.9,
            }}
            eventHandlers={{ click: () => onSelect(i.id) }}
          >
            <Tooltip direction="top" offset={[0, -6]} permanent={isHover && !isSel}>
              <b>{CATEGORY_LABELS[i.category]}</b> · severity {i.severity} · priority {i.priorityScore}
              <br />
              {i.reportCount} report{i.reportCount === 1 ? '' : 's'}
            </Tooltip>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}

export function MapLegend() {
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 z-[500] rounded-lg border border-line bg-panel px-2.5 py-2 text-[11.5px] text-ink-2 shadow-sm">
      <div className="flex items-center gap-2.5">
        <span className="font-semibold text-ink-3">Severity</span>
        {([1, 2, 3, 4, 5] as Severity[]).map((s) => (
          <span key={s} className="inline-flex items-center gap-1">
            <i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: SEVERITY_COLORS[s] }} />
            {s}
          </span>
        ))}
        <span className="text-ink-3">· size = reports</span>
      </div>
    </div>
  );
}
