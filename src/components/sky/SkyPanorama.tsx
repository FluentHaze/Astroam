import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Compass, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import {
  SKY_STARS,
  SKY_GALAXIES,
  SKY_GROUPS,
  STAR_BY_HR,
  type SkyTarget,
} from '../../domain/sky/catalog';
import {
  interpolate,
  type Horizontal,
  type Location,
  makeHorizontal,
} from '../../domain/sky/projection';
import {
  constrainPanorama,
  panoramaProjection,
  INITIAL_PANORAMA,
  MIN_FOV,
  MAX_FOV,
  type PanoramaView,
} from '../../domain/sky/panorama';
import { starAppearance } from '../../domain/sky/starAppearance';
import { useMemo } from 'react';
type Props = {
  view: PanoramaView;
  setView: React.Dispatch<React.SetStateAction<PanoramaView>>;
  stars: Map<number, Horizontal>;
  galaxies: Map<string, Horizontal>;
  selected: SkyTarget;
  select: (target: SkyTarget) => void;
  grid: boolean;
  lines: boolean;
  labels: boolean;
  filter: 'all' | SkyTarget['kind'];
  utcMs: number;
  location: Location;
};
type Marker = { x: number; y: number; target: SkyTarget; priority: number };
const compass = [
  '北 N',
  '东北 NE',
  '东 E',
  '东南 SE',
  '南 S',
  '西南 SW',
  '西 W',
  '西北 NW',
];
const appearance = SKY_STARS.map((s) => starAppearance(s.mag, s.bv));
export function SkyPanorama({
  view,
  setView,
  stars,
  galaxies,
  selected,
  select,
  grid,
  lines,
  labels,
  filter,
  utcMs,
  location,
}: Props) {
  const container = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const markers = useRef<Marker[]>([]);
  const [size, setSize] = useState({ width: 1, height: 1 });
  const [dragging, setDragging] = useState(false);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(false),
    initial = useRef({ x: 0, y: 0 });
  const current = useRef(view);
  useEffect(() => {
    current.current = view;
  }, [view]);
  useEffect(() => {
    const el = container.current!;
    const observer = new ResizeObserver(([e]) =>
      setSize({ width: e.contentRect.width, height: e.contentRect.height }),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const segments = useMemo(() => {
    const horizontal = makeHorizontal(utcMs, location);
    return SKY_GROUPS.map((group) => ({
      group,
      paths: group.paths.flatMap((path) =>
        path
          .slice(1)
          .map((hr, i) =>
            interpolate(STAR_BY_HR.get(path[i])!, STAR_BY_HR.get(hr)!).map(
              horizontal,
            ),
          ),
      ),
    }));
  }, [utcMs, location]);
  useEffect(() => {
    const el = canvas.current!,
      ctx = el.getContext('2d');
    if (!ctx || size.width < 2 || size.height < 2) return;
    const { width: w, height: h } = size;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    el.width = Math.round(w * dpr);
    el.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const { project, horizon } = panoramaProjection(view, w, h);
    const glow = ctx.createLinearGradient(0, 0, 0, h);
    glow.addColorStop(0, '#02050d');
    glow.addColorStop(0.65, '#07101d');
    glow.addColorStop(1, '#142332');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    const inBounds = (
      p: { x: number; y: number } | null,
    ): p is { x: number; y: number } =>
      !!p && p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h;
    const drawPath = (points: Horizontal[], color: string, width = 1) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      let last = false;
      for (const pos of points) {
        const p = pos.altitude >= 0 ? project(pos) : null;
        if (!p) {
          last = false;
          continue;
        }
        if (last) ctx.lineTo(p.x, p.y);
        else ctx.moveTo(p.x, p.y);
        last = true;
      }
      ctx.stroke();
    };
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, Math.min(h, Math.max(0, horizon)));
    ctx.clip();
    if (grid) {
      for (let a = 0; a < 360; a += 30)
        drawPath(
          Array.from({ length: 46 }, (_, i) => ({
            azimuth: a,
            altitude: i * 2,
          })),
          '#8da9ce19',
        );
      for (let alt = 30; alt <= 60; alt += 30)
        drawPath(
          Array.from({ length: 181 }, (_, i) => ({
            azimuth: i * 2,
            altitude: alt,
          })),
          '#8da9ce19',
        );
    }
    const hits: Marker[] = [];
    if (lines)
      for (const { group, paths } of segments) {
        if (filter !== 'all' && filter !== 'group' && group.id !== selected.id)
          continue;
        for (const path of paths)
          drawPath(
            path,
            group.id === selected.id ? '#a8bbdf9e' : '#7c9dc149',
            group.id === selected.id ? 1.3 : 0.8,
          );
      }
    const ring = (p: { x: number; y: number }) => {
      ctx.strokeStyle = '#efd7a7';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    };
    const label = (
      p: { x: number; y: number },
      name: string,
      active = false,
    ) => {
      ctx.font = active ? '600 13px system-ui' : '11px system-ui';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = '#04070e';
      ctx.lineWidth = 3;
      ctx.strokeText(name, p.x + 11, p.y - 11);
      ctx.fillStyle = active ? '#f2dbaa' : '#9aaecb';
      ctx.fillText(name, p.x + 11, p.y - 11);
    };
    for (let i = 0; i < SKY_STARS.length; i++) {
      const star = SKY_STARS[i],
        pos = stars.get(star.hr)!;
      if (pos.altitude < 0) continue;
      const p = project(pos);
      if (!inBounds(p)) continue;
      const a = appearance[i],
        active = selected.id === star.id,
        member =
          selected.kind === 'group' && selected.members.includes(star.hr);
      const r = active ? 3 : member ? 2.5 : a.radius * 1.14;
      ctx.globalAlpha = active || member ? 1 : Math.min(1, a.opacity * 1.36);
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      if (a.level >= 3 || active) {
        ctx.globalAlpha = 0.16;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (active) {
        ring(p);
        label(p, star.name, true);
      } else if (labels && member) label(p, star.name);
      hits.push({ ...p, target: star, priority: active ? 3 : member ? 2 : 0 });
    }
    for (const galaxy of SKY_GALAXIES) {
      const pos = galaxies.get(galaxy.id)!;
      if (
        pos.altitude < 0 ||
        (filter !== 'all' && filter !== 'galaxy' && selected.id !== galaxy.id)
      )
        continue;
      const p = project(pos);
      if (!inBounds(p)) continue;
      ctx.strokeStyle = '#d8b98d';
      ctx.fillStyle = '#f4dcba';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 6.5, 3.5, -0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2);
      ctx.fill();
      if (selected.id === galaxy.id) ring(p);
      if (labels || selected.id === galaxy.id)
        label(p, galaxy.id, selected.id === galaxy.id);
      hits.push({ ...p, target: galaxy, priority: 3 });
    }
    if (labels)
      for (const group of SKY_GROUPS) {
        if (filter !== 'all' && filter !== 'group' && selected.id !== group.id)
          continue;
        const points = group.members
          .map((hr) => stars.get(hr)!)
          .filter((pos) => pos.altitude >= 0)
          .map(project)
          .filter(inBounds);
        if (!points.length) continue;
        const p = {
          x: points.reduce((s, p) => s + p.x, 0) / points.length,
          y: points.reduce((s, p) => s + p.y, 0) / points.length,
        };
        label(p, group.name, group.id === selected.id);
        hits.push({
          ...p,
          x: p.x + 18,
          y: p.y - 11,
          target: group,
          priority: 1,
        });
      }
    ctx.restore();
    if (horizon >= 0 && horizon < h) {
      ctx.fillStyle = '#070b10';
      ctx.fillRect(0, horizon, w, h - horizon);
      ctx.strokeStyle = '#688297';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, horizon);
      ctx.lineTo(w, horizon);
      ctx.stroke();
      if (h - horizon > 24) {
        ctx.fillStyle = '#8d9aaa';
        ctx.font = '11px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(
          '几何地平线 · 地平线下方不显示',
          w / 2,
          Math.min(h - 10, horizon + 22),
        );
        ctx.textAlign = 'left';
      }
    }
    markers.current = hits;
  }, [
    size,
    view,
    stars,
    galaxies,
    segments,
    selected,
    filter,
    grid,
    lines,
    labels,
  ]);
  const zoom = (factor: number) =>
    setView((v) => constrainPanorama({ ...v, fov: v.fov * factor }));
  useEffect(() => {
    const el = canvas.current!;
    const wheel = (event: WheelEvent) => {
      const v = current.current;
      if (
        !event.ctrlKey &&
        ((event.deltaY < 0 && v.fov <= MIN_FOV) ||
          (event.deltaY > 0 && v.fov >= MAX_FOV))
      )
        return;
      event.preventDefault();
      setView((prev) =>
        constrainPanorama({
          ...prev,
          fov:
            prev.fov *
            Math.exp(event.deltaY * (event.deltaMode === 1 ? 0.035 : 0.0015)),
        }),
      );
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [setView]);
  function point(e: PointerEvent<HTMLCanvasElement>) {
    return { x: e.clientX, y: e.clientY };
  }
  function down(e: PointerEvent<HTMLCanvasElement>) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, point(e));
    if (fingers.current.size === 1) {
      moved.current = false;
      initial.current = point(e);
    } else moved.current = true;
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const old = fingers.current.get(e.pointerId);
    if (!old) return;
    const p = point(e);
    if (Math.hypot(p.x - initial.current.x, p.y - initial.current.y) > 4)
      moved.current = true;
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    fingers.current.set(e.pointerId, p);
    if (!moved.current) return;
    setDragging(true);
    if (other) {
      const distance = Math.hypot(p.x - other.x, p.y - other.y),
        prevDist = Math.hypot(old.x - other.x, old.y - other.y);
      if (distance > 8 && prevDist > 8) zoom(prevDist / distance);
    } else {
      setView((v) =>
        constrainPanorama({
          ...v,
          azimuth: v.azimuth - ((p.x - old.x) * v.fov) / size.height,
          altitude: v.altitude + ((p.y - old.y) * v.fov) / size.height,
        }),
      );
    }
  }
  function up(e: PointerEvent<HTMLCanvasElement>) {
    if (!fingers.current.has(e.pointerId)) return;
    fingers.current.delete(e.pointerId);
    if (!moved.current && e.type === 'pointerup') {
      const r = e.currentTarget.getBoundingClientRect(),
        x = e.clientX - r.left,
        y = e.clientY - r.top;
      let best: Marker | undefined,
        score = Infinity;
      for (const marker of markers.current) {
        const d = Math.hypot(x - marker.x, y - marker.y);
        if (
          d < (marker.priority >= 2 ? 12 : 8) &&
          d - marker.priority * 1.5 < score
        ) {
          best = marker;
          score = d - marker.priority * 1.5;
        }
      }
      if (best) select(best.target);
    }
    if (!fingers.current.size) setDragging(false);
  }
  return (
    <div
      className="sky-panorama"
      ref={container}
    >
      <canvas
        ref={canvas}
        className={dragging ? 'is-dragging' : ''}
        tabIndex={0}
        aria-label="全景观星，方向键旋转，加减键缩放，Home 复位，使用目录选择目标"
        role="img"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onLostPointerCapture={up}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 20 : 5;
          if (
            ![
              'ArrowLeft',
              'ArrowRight',
              'ArrowUp',
              'ArrowDown',
              '+',
              '=',
              '-',
              'Home',
            ].includes(e.key)
          )
            return;
          e.preventDefault();
          if (e.key === 'Home') setView(INITIAL_PANORAMA);
          else if (['+', '=', '-'].includes(e.key))
            zoom(e.key === '-' ? 1.22 : 1 / 1.22);
          else
            setView((v) =>
              constrainPanorama({
                ...v,
                azimuth:
                  v.azimuth +
                  (e.key === 'ArrowLeft'
                    ? -step
                    : e.key === 'ArrowRight'
                      ? step
                      : 0),
                altitude:
                  v.altitude +
                  (e.key === 'ArrowUp'
                    ? step
                    : e.key === 'ArrowDown'
                      ? -step
                      : 0),
              }),
            );
        }}
      />
      <div className="sky-panorama-hud">
        <Compass size={16} />
        <strong>{compass[Math.round(view.azimuth / 45) % 8]}</strong>
        <span>
          {`${view.azimuth.toFixed(0)}° 方位 · ${view.altitude.toFixed(0)}° 仰角`}
        </span>
      </div>
      <div
        className="sky-panorama-zoom sky-zoom-controls"
        aria-label="全景缩放控制"
      >
        <button
          aria-label="缩小全景"
          disabled={view.fov >= MAX_FOV}
          onClick={() => zoom(1.22)}
        >
          <ZoomOut size={18} />
        </button>
        <output aria-label="垂直视角">{`${view.fov.toFixed(0)}°`}</output>
        <button
          aria-label="放大全景"
          disabled={view.fov <= MIN_FOV}
          onClick={() => zoom(1 / 1.22)}
        >
          <ZoomIn size={18} />
        </button>
        <button
          aria-label="复位全景"
          title="复位全景（Home）"
          onClick={() => setView(INITIAL_PANORAMA)}
        >
          <Maximize2 size={17} />
        </button>
      </div>
    </div>
  );
}
