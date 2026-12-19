import { PlaceFlag } from './PlaceFlag';
import { useMemo, useRef, useState } from 'react';
import { Move, RotateCcw, ArrowLeftRight } from 'lucide-react';
import { Place } from '../types/earthquest';
import { getTrueSizeOutline, trueSizeRatio } from '../data/geoIndex';

const VIEW_W = 340;
const VIEW_H = 250;

const PRESETS: { label: string; base: string; overlay: string }[] = [
  { label: 'Pakistan over UK', base: 'uk', overlay: 'pakistan' },
  { label: 'Greenland over India', base: 'india', overlay: 'greenland' },
  { label: 'Australia over USA', base: 'usa', overlay: 'australia' },
  { label: 'Russia over China', base: 'china', overlay: 'russia' },
];

function outlinePath(rings: { x: number; y: number }[][], scale: number): string {
  return rings
    .map(
      (points) =>
        points
          .map(
            (pt, i) =>
              `${i === 0 ? 'M' : 'L'}${(VIEW_W / 2 + pt.x * scale).toFixed(1)},${(VIEW_H / 2 + pt.y * scale).toFixed(1)}`,
          )
          .join('') + 'Z',
    )
    .join('');
}

function formatArea(km2: number): string {
  return `${Math.round(km2).toLocaleString('en-US')} km²`;
}

/**
 * True Size drag-compare: both outlines use one shared scale, so dragging
 * the amber country over the blue country shows the real size difference
 * that flat maps hide. Areas come from the bundled Natural Earth geometry.
 */
export function TrueSizeCompare({ allPlaces }: { allPlaces: Place[] }) {
  const eligible = useMemo(
    () =>
      allPlaces
        .filter((place) => getTrueSizeOutline(place.id) !== null)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [allPlaces],
  );
  const [baseId, setBaseId] = useState('uk');
  const [overlayId, setOverlayId] = useState('pakistan');
  const [offset, setOffset] = useState({ x: 26, y: -14 });
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; originX: number; originY: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const base = eligible.find((p) => p.id === baseId) ?? eligible[0];
  const overlay = eligible.find((p) => p.id === overlayId) ?? eligible[1] ?? eligible[0];
  const baseOutline = base ? getTrueSizeOutline(base.id) : null;
  const overlayOutline = overlay ? getTrueSizeOutline(overlay.id) : null;
  const ratio = base && overlay ? trueSizeRatio(base.id, overlay.id) : null;

  if (!base || !overlay || !baseOutline || !overlayOutline) return null;

  // One shared scale for both outlines: this is what makes the sizes true.
  const scale = Math.min(
    (VIEW_W - 24) / Math.max(baseOutline.width, overlayOutline.width),
    (VIEW_H - 24) / Math.max(baseOutline.height, overlayOutline.height),
  );
  const maxOffX=Math.max(0,VIEW_W/2-18-(overlayOutline.width*scale)/2); const maxOffY=Math.max(0,VIEW_H/2-18-(overlayOutline.height*scale)/2); const clampOff=(o:{x:number;y:number})=>({x:Math.max(-maxOffX,Math.min(maxOffX,o.x)),y:Math.max(-maxOffY,Math.min(maxOffY,o.y))}); // V7.22 clamp shape inside canvas
  const bigger = baseOutline.areaKm2 >= overlayOutline.areaKm2 ? base : overlay;
  const smaller = bigger === base ? overlay : base;
  const droppedNote =
    baseOutline.droppedPieces > 0 || overlayOutline.droppedPieces > 0
      ? ' Far overseas pieces are left out of the drawing so the main land stays readable; the km² numbers count the full land.'
      : '';

  const pick = (nextBase: string, nextOverlay: string) => {
    setBaseId(nextBase);
    setOverlayId(nextOverlay);
    setOffset({ x: 26, y: -14 });
  };

  const onPointerDown = (event: React.PointerEvent<SVGGElement>) => {
    (event.target as Element).setPointerCapture?.(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };
  const onPointerMove = (event: React.PointerEvent<SVGGElement>) => {
    const drag = dragRef.current;
    const rect = svgRef.current?.getBoundingClientRect();
    if (!drag || drag.pointerId !== event.pointerId || !rect || rect.width === 0) return;
    const unitsPerPixel = VIEW_W / rect.width;
    setOffset(clampOff({x:drag.originX+(event.clientX-drag.startX)*unitsPerPixel,y:drag.originY+(event.clientY-drag.startY)*unitsPerPixel}));
  };
  const endDrag = () => {
    dragRef.current = null;
  };
  const onKeyDown = (event: React.KeyboardEvent<SVGGElement>) => {
    const step = event.shiftKey ? 16 : 4;
    const moves: Record<string, { x: number; y: number }> = {
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
      ArrowUp: { x: 0, y: -step },
      ArrowDown: { x: 0, y: step },
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    setOffset((prev)=>clampOff({x:prev.x+move.x,y:prev.y+move.y})); // V7.22 slider clamp shape+label
  };

  const selectClass =
    'min-h-[44px] w-full min-w-0 rounded-xl border border-slate-700 bg-[#0D1631] px-2 text-xs font-semibold text-white';

  return (
    <section
      aria-label="True Size drag compare"
      data-testid="true-size-compare"
      className="rounded-2xl border border-sky-400/30 bg-sky-400/5 p-4"
    >
      <h3 className="font-display text-lg font-bold text-white">True Size: Drag &amp; Compare</h3>
      <p className="mt-1 text-xs text-slate-300">
        Flat maps lie about size. Pick two places, then drag the amber country over the blue
        country — both are drawn at the same true scale, so what you see is the real difference.
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => pick(preset.base, preset.overlay)}
            className="min-h-[36px] rounded-full border border-sky-300/40 bg-slate-950/50 px-2.5 py-1 text-[11px] font-semibold text-sky-100"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-end gap-2">
        <label className="min-w-0 text-[11px] font-semibold text-sky-200">
          Blue country (under)
          <select
            aria-label="Blue country underneath"
            className={selectClass}
            value={base.id}
            onChange={(event) => pick(event.target.value, overlay.id)}
          >
            {eligible.map((place) => (
              <option key={place.id} value={place.id}>
                <PlaceFlag place={place} /> {place.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          aria-label="Swap the two countries"
          onClick={() => pick(overlay.id, base.id)}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-700 bg-[#0D1631] text-sky-300"
        >
          <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
        </button>
        <label className="min-w-0 text-[11px] font-semibold text-amber-200">
          Amber country (drag me)
          <select
            aria-label="Amber country to drag"
            className={selectClass}
            value={overlay.id}
            onChange={(event) => pick(base.id, event.target.value)}
          >
            {eligible.map((place) => (
              <option key={place.id} value={place.id}>
                <PlaceFlag place={place} /> {place.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        role="img"
        aria-label={`${overlay.name} drawn at true size over ${base.name}. Drag the amber shape to compare.`}
        className="mt-3 block w-full max-w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#070C1D]"
      >
        <path
          d={outlinePath(baseOutline.rings, scale)}
          fill="#38BDF8"
          fillOpacity="0.45"
          stroke="#7DD3FC"
          strokeWidth="1.4"
          fillRule="evenodd"
        />
        <g
          transform={`translate(${clampOff(offset).x} ${clampOff(offset).y})`}
          tabIndex={0}
          role="slider"
          aria-label={`Drag ${overlay.name} over ${base.name}`}
          aria-valuetext={`${overlay.name} offset ${Math.round(offset.x)}, ${Math.round(offset.y)}`} aria-valuemin={-Math.round(maxOffX)} aria-valuemax={Math.round(maxOffX)} aria-valuenow={Math.round(offset.x)} data-testid="true-size-slider"
          className="cursor-grab touch-none outline-none focus:opacity-90 active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={onKeyDown}
        >
          <rect x={-VIEW_W/2} y={-VIEW_H/2} width={VIEW_W} height={VIEW_H} fill="transparent" />{/* V7.20 focus/hit area for arrow keys */}<path
            d={outlinePath(overlayOutline.rings, scale)}
            fill="#FBBF24"
            fillOpacity="0.55"
            stroke="#FDE68A"
            strokeWidth="1.6"
            fillRule="evenodd"
          />
        </g>
        <text x="14" y={VIEW_H - 14} fill="#7DD3FC" fontSize="12" fontWeight="700">
          <PlaceFlag place={base} /> {base.name}
        </text>
        <text x={VIEW_W - 14} y="24" fill="#FDE68A" fontSize="12" fontWeight="700" textAnchor="end">
          <PlaceFlag place={overlay} /> {overlay.name}
        </text>
      </svg>

      <div className="mt-3 flex items-start justify-between gap-2">
        <p className="text-xs leading-relaxed text-slate-200" role="status">
          {ratio !== null && base.id !== overlay.id ? (
            <>
              <strong className="text-white">
                <PlaceFlag place={bigger} /> {bigger.name} is about {ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)}×
                bigger
              </strong>{' '}
              than <PlaceFlag place={smaller} /> {smaller.name} — about{' '}
              {ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)} {smaller.name} would fit inside{' '}
              {bigger.name}. {base.name}: {formatArea(baseOutline.areaKm2)} · {overlay.name}:{' '}
              {formatArea(overlayOutline.areaKm2)} (map-geometry area, simplified coastline).
              {droppedNote}
            </>
          ) : (
            <>Pick two different places to compare their true size.</>
          )}
        </p>
        <button
          type="button"
          onClick={() => setOffset({ x: 0, y: 0 })}
          className="flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl border border-slate-700 bg-[#0D1631] px-2.5 text-[11px] font-semibold text-sky-300"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Center
        </button>
      </div>
      <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-400">
        <Move className="h-3.5 w-3.5" aria-hidden="true" />
        Drag with finger or mouse, or focus the amber shape and use arrow keys. {eligible.length} places can be compared this way.
      </p>
    </section>
  );
}
