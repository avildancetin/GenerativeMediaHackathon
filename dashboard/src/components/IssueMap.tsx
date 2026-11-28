import { useEffect, useRef } from 'react';
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Maximize2, Minus, Plus } from 'lucide-react';
import type { Issue } from '../types/contract';
import { CATEGORY_LABELS, SEVERITY_COLORS, SEVERITY_LABELS } from '../lib/labels';
import { card } from '../lib/ui';
import { Dot } from './badges';

const DEFAULT_CENTER: [number, number] = [41.0662, 29.0098]; // contract example location

/** Horizontal space (px) covered by floating cards on each side of the full-bleed map. */
export interface MapInsets {
  left: number;
  right: number;
}

function radius(i: Issue, emphasised: boolean) {
  return 5 + Math.sqrt(i.reportCount) * 2.2 + (emphasised ? 2 : 0);
}

function fitAll(map: L.Map, issues: Issue[], insets: MapInsets) {
  if (!issues.length) return;
  map.fitBounds(L.latLngBounds(issues.map((i) => [i.location.lat, i.location.lng])), {
    paddingTopLeft: [insets.left + 32, 40],
    paddingBottomRight: [insets.right + 32, 40],
    maxZoom: 16, // a department may have a single issue; stay at street level
  });
}

/** Fits all pins once, then keeps the selected pin centred in the area not covered by cards. */
function Camera({ issues, selected, insets }: { issues: Issue[]; selected: Issue | null; insets: MapInsets }) {
  const map = useMap();
  const fitted = useRef(false);

  useEffect(() => {
    if (fitted.current || issues.length === 0) return;
    fitted.current = true;
    fitAll(map, issues, insets);
  }, [issues, insets, map]);

  // Primitive deps on purpose: pan when the selection or layout changes, not on every poll.
  const lat = selected?.location.lat;
  const lng = selected?.location.lng;
  const { left, right } = insets;
  useEffect(() => {
    if (lat == null || lng == null) return;
    const zoom = map.getZoom();
    const point = map.project([lat, lng], zoom);
    const target = map.unproject(point.add([(right - left) / 2, 0]), zoom);
    map.panTo(target, { animate: true });
  }, [lat, lng, left, right, map]);

  return null;
}

function MapControls({ issues, insets }: { issues: Issue[]; insets: MapInsets }) {
  const map = useMap();
  const btn = 'grid h-10 w-10 place-items-center text-ink-2 transition-colors hover:bg-hover hover:text-ink';
  return (
    <div className="absolute bottom-4 z-[500] flex flex-col gap-2 transition-[right]" style={{ right: insets.right + 16 }}>
      <button type="button" className={`${card} ${btn} rounded-xl`} onClick={() => fitAll(map, issues, insets)} aria-label="Tüm sorunları göster" title="Tüm sorunları göster">
        <Maximize2 size={17} />
      </button>
      <div className={`${card} flex flex-col overflow-hidden rounded-xl`}>
        <button type="button" className={btn} onClick={() => map.zoomIn()} aria-label="Yakınlaştır" title="Yakınlaştır">
          <Plus size={18} />
        </button>
        <span className="mx-2 h-px bg-line" />
        <button type="button" className={btn} onClick={() => map.zoomOut()} aria-label="Uzaklaştır" title="Uzaklaştır">
          <Minus size={18} />
        </button>
      </div>
    </div>
  );
}

export function IssueMap({ issues, selectedId, hoveredId, insets, onSelect }: {
  issues: Issue[];
  selectedId: string | null;
  hoveredId: string | null;
  insets: MapInsets;
  onSelect: (id: string) => void;
}) {
  const selected = issues.find((i) => i.id === selectedId) ?? null;
  // Lowest priority first so the most important pins are drawn on top.
  const ordered = [...issues].sort((a, b) => a.priorityScore - b.priorityScore);

  return (
    <MapContainer center={DEFAULT_CENTER} zoom={14} className="absolute inset-0" zoomControl={false}>
      <TileLayer
        className="base-tiles"
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        maxZoom={19}
      />
      <Camera issues={issues} selected={selected} insets={insets} />
      <MapControls issues={issues} insets={insets} />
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
              color: '#ffffff',
              weight: isSel || isHover ? 3 : 2,
              fillColor: SEVERITY_COLORS[i.severity],
              fillOpacity: muted ? 0.4 : 1,
            }}
            eventHandlers={{ click: () => onSelect(i.id) }}
          >
            <Tooltip direction="top" offset={[0, -8]} permanent={isHover && !isSel}>
              <div className="font-semibold">{CATEGORY_LABELS[i.category]}</div>
              <div className="text-[11.5px] text-ink-2">
                Önem {i.severity} · Öncelik {i.priorityScore} · {i.reportCount} ihbar
              </div>
            </Tooltip>
          </CircleMarker>
        );
      })}
      {selected && (
        // Ring around the selected pin, matching the highlighted row in the list.
        <CircleMarker
          key={`ring-${selected.id}`}
          center={[selected.location.lat, selected.location.lng]}
          radius={radius(selected, true) + 6}
          interactive={false}
          pathOptions={{ color: '#15171a', weight: 2, fill: false }}
        />
      )}
    </MapContainer>
  );
}

export function MapLegend({ right }: { right: number }) {
  const items: [string, string, string][] = [
    ['5', SEVERITY_COLORS[5], SEVERITY_LABELS[5]],
    ['4', SEVERITY_COLORS[4], SEVERITY_LABELS[4]],
    ['3', SEVERITY_COLORS[3], SEVERITY_LABELS[3]],
    ['1–2', SEVERITY_COLORS[2], `${SEVERITY_LABELS[2]} / ${SEVERITY_LABELS[1]}`],
  ];
  return (
    <div className={`${card} pointer-events-none absolute top-4 z-[500] flex flex-col gap-1.5 px-3.5 py-3 transition-[right]`} style={{ right: right + 16 }}>
      {items.map(([n, color, title]) => (
        <span key={n} className="flex items-center gap-2 text-[12.5px]">
          <Dot color={color} size={9} />
          <span className="w-7 font-semibold tabular">{n}</span>
          <span className="text-ink-2">{title}</span>
        </span>
      ))}
      <span className="mt-1 border-t border-line pt-1.5 text-[11px] text-ink-3">Nokta boyutu = ihbar sayısı</span>
    </div>
  );
}
