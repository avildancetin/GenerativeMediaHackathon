import { useEffect, useRef } from 'react';
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import type { Issue } from '../types/contract';
import { CATEGORY_LABELS, SEVERITY_COLORS, SEVERITY_LABELS } from '../lib/labels';
import { SectionLabel } from './badges';

const DEFAULT_CENTER: [number, number] = [41.0662, 29.0098]; // contract example location
const DRAWER_WIDTH = 440;

function radius(i: Issue, emphasised: boolean) {
  return 5 + Math.sqrt(i.reportCount) * 2.2 + (emphasised ? 2 : 0);
}

function boundsOf(issues: Issue[]) {
  return L.latLngBounds(issues.map((i) => [i.location.lat, i.location.lng]));
}

/** Fits all pins once on first load, then pans to the selected issue (left of the drawer). */
function Camera({ issues, selected, drawerOpen }: { issues: Issue[]; selected: Issue | null; drawerOpen: boolean }) {
  const map = useMap();
  const fitted = useRef(false);

  useEffect(() => {
    if (fitted.current || issues.length === 0) return;
    fitted.current = true;
    map.fitBounds(boundsOf(issues), { padding: [40, 40] });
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

/** Sharp-edged zoom / fit controls replacing Leaflet's default buttons. */
function HudControls({ issues }: { issues: Issue[] }) {
  const map = useMap();
  const btn = 'grid h-8 w-8 place-items-center font-mono text-[15px] font-bold text-ink hover:bg-ink hover:text-panel';
  return (
    <div className="absolute left-3 top-3 z-[500] flex flex-col border border-frame bg-panel">
      <button type="button" className={btn} onClick={() => map.zoomIn()} aria-label="Yakınlaştır" title="Yakınlaştır">+</button>
      <button type="button" className={`${btn} border-t border-frame`} onClick={() => map.zoomOut()} aria-label="Uzaklaştır" title="Uzaklaştır">−</button>
      <button
        type="button"
        className={`${btn} border-t border-frame text-[12px]`}
        onClick={() => issues.length && map.fitBounds(boundsOf(issues), { padding: [40, 40] })}
        aria-label="Tüm sorunları göster"
        title="Tüm sorunları göster"
      >
        ⤢
      </button>
    </div>
  );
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
    <MapContainer center={DEFAULT_CENTER} zoom={14} className="absolute inset-0" zoomControl={false}>
      <TileLayer
        className="base-tiles"
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        maxZoom={19}
      />
      <Camera issues={issues} selected={selected} drawerOpen={drawerOpen} />
      <HudControls issues={issues} />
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
              color: isSel || isHover ? '#f7f7f4' : '#141413',
              weight: isSel ? 2.5 : isHover ? 2 : 1,
              fillColor: SEVERITY_COLORS[i.severity],
              fillOpacity: muted ? 0.35 : 0.95,
            }}
            eventHandlers={{ click: () => onSelect(i.id) }}
          >
            <Tooltip direction="top" offset={[0, -6]} permanent={isHover && !isSel}>
              <b>{CATEGORY_LABELS[i.category]}</b>
              <br />
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                ÖNEM {i.severity} · ÖNCELİK {i.priorityScore} · {i.reportCount} İHBAR
              </span>
            </Tooltip>
          </CircleMarker>
        );
      })}
      {selected && (
        // Targeting ring around the selected pin, linking it to the highlighted table row.
        <CircleMarker
          key={`ring-${selected.id}`}
          center={[selected.location.lat, selected.location.lng]}
          radius={radius(selected, true) + 7}
          interactive={false}
          pathOptions={{ color: '#e85d04', weight: 2, fill: false, dashArray: '4 3' }}
        />
      )}
    </MapContainer>
  );
}

export function MapLegend() {
  const items: [string, string, string][] = [
    ['1–2', SEVERITY_COLORS[1], `${SEVERITY_LABELS[1]} / ${SEVERITY_LABELS[2]}`],
    ['3', SEVERITY_COLORS[3], SEVERITY_LABELS[3]],
    ['4', SEVERITY_COLORS[4], SEVERITY_LABELS[4]],
    ['5', SEVERITY_COLORS[5], SEVERITY_LABELS[5]],
  ];
  return (
    <div className="pointer-events-none absolute right-0 top-0 z-[500] flex items-stretch border-b border-l border-frame bg-panel">
      <span className="flex items-center border-r border-line px-2.5">
        <SectionLabel>Önem</SectionLabel>
      </span>
      {items.map(([n, color, title]) => (
        <span key={n} className="flex items-center gap-1.5 border-r border-line px-2.5 py-1.5 font-mono text-[10.5px] font-semibold tabular" title={title}>
          <i className="inline-block h-2.5 w-2.5" style={{ background: color }} />
          {n}
        </span>
      ))}
      <span className="flex items-center px-2.5 font-mono text-[10px] uppercase tracking-wider text-ink-3" title="Nokta boyutu = ihbar sayısı">
        ● = ihbar
      </span>
    </div>
  );
}
