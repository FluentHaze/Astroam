import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type MouseEvent,
  type RefObject,
} from 'react';
import {
  clampViewport,
  MIN_VIEW_SIZE,
  OVERVIEW,
  panViewport,
  sameViewport,
  zoomViewport,
  type Point,
  type SkyViewport,
} from '../../domain/sky/viewport';

type Pointer = { start: Point; current: Point };
const position = (event: { clientX: number; clientY: number }): Point => ({
  x: event.clientX,
  y: event.clientY,
});
const midpoint = (a: Point, b: Point): Point => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const difference = (a: Point, b: Point, unit: number): Point => ({
  x: (a.x - b.x) / unit,
  y: (a.y - b.y) / unit,
});

function geometry(svg: SVGSVGElement) {
  const rect = svg.getBoundingClientRect();
  const side = Math.min(rect.width, rect.height);
  return {
    side,
    left: rect.left + (rect.width - side) / 2,
    top: rect.top + (rect.height - side) / 2,
  };
}
function anchorAt(svg: SVGSVGElement, p: Point) {
  const rect = geometry(svg);
  return { x: (p.x - rect.left) / rect.side, y: (p.y - rect.top) / rect.side };
}

/** Native wheel listener is non-passive only on the SVG. The surrounding page
 * and a wheel gesture at zoom bounds remain normally scrollable. */
export function useSkyViewport(
  base: SkyViewport,
  onManual: () => void,
  svgRef: RefObject<SVGSVGElement | null>,
  enabled = true,
) {
  const [manual, setManual] = useState<SkyViewport | null>(null);
  const [dragging, setDragging] = useState(false);
  const viewport = manual ?? base;
  const latest = useRef(viewport);
  const animation = useRef<number | null>(null);
  const pointers = useRef(new Map<number, Pointer>());
  const moved = useRef(false);
  const suppressClick = useRef(false);
  useLayoutEffect(() => {
    latest.current = viewport;
  }, [viewport]);

  const cancelAnimation = useCallback(() => {
    if (animation.current !== null) {
      cancelAnimationFrame(animation.current);
      animation.current = null;
    }
  }, []);
  useEffect(() => cancelAnimation, [cancelAnimation]);

  const commit = useCallback(
    (next: SkyViewport) => {
      const clamped = clampViewport(next);
      if (sameViewport(clamped, latest.current)) return false;
      cancelAnimation();
      latest.current = clamped;
      setManual(clamped.size === OVERVIEW.size ? null : clamped);
      onManual();
      return true;
    },
    [onManual, cancelAnimation],
  );

  const reset = useCallback(() => {
    cancelAnimation();
    latest.current = OVERVIEW;
    setManual(null);
  }, [cancelAnimation]);

  const freeze = useCallback(() => {
    cancelAnimation();
    if (latest.current.size < OVERVIEW.size) setManual(latest.current);
  }, [cancelAnimation]);

  // Short target transition which can be immediately interrupted by a user
  // gesture. Overview resets and projection changes remain instantaneous.
  const focusTo = useCallback(
    (target: SkyViewport, animate: boolean) => {
      cancelAnimation();
      const from = latest.current;
      if (!animate || sameViewport(from, target)) {
        latest.current = target;
        setManual(null);
        return;
      }
      setManual(from);
      const start = performance.now();
      const frame = (now: number) => {
        const t = Math.min(1, (now - start) / 230),
          p = 1 - (1 - t) ** 3;
        const next = clampViewport({
          x: from.x + (target.x - from.x) * p,
          y: from.y + (target.y - from.y) * p,
          size: from.size + (target.size - from.size) * p,
        });
        latest.current = next;
        if (t < 1) {
          setManual(next);
          animation.current = requestAnimationFrame(frame);
        } else {
          animation.current = null;
          setManual(null);
        }
      };
      animation.current = requestAnimationFrame(frame);
    },
    [cancelAnimation],
  );

  const zoomBy = useCallback(
    (factor: number) => commit(zoomViewport(latest.current, factor)),
    [commit],
  );

  useEffect(() => {
    const svg = enabled ? svgRef.current : null;
    if (!svg) return;
    const wheel = (event: WheelEvent) => {
      if (!event.deltaY) return;
      const anchor = anchorAt(svg, position(event));
      if (
        !Number.isFinite(anchor.x) ||
        anchor.x < 0 ||
        anchor.x > 1 ||
        anchor.y < 0 ||
        anchor.y > 1
      )
        return;
      const px =
        event.deltaMode === 1
          ? event.deltaY * 16
          : event.deltaMode === 2
            ? event.deltaY * 80
            : event.deltaY;
      const factor = Math.exp(-Math.max(-160, Math.min(160, px)) * 0.0045);
      const changed = commit(zoomViewport(latest.current, factor, anchor));
      // Trackpad pinch is exposed as ctrl+wheel. Do not let that zoom the browser.
      if (changed || event.ctrlKey || event.metaKey) event.preventDefault();
    };
    svg.addEventListener('wheel', wheel, { passive: false });
    return () => svg.removeEventListener('wheel', wheel);
  }, [commit, svgRef, enabled]);

  function capture(svg: SVGSVGElement, id: number) {
    if (!svg.hasPointerCapture(id)) {
      try {
        svg.setPointerCapture(id);
      } catch {
        /* Pointer may have ended. */
      }
    }
  }

  function onPointerDown(event: PointerEvent<SVGSVGElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (pointers.current.size === 0) {
      moved.current = false;
      suppressClick.current = false;
    }
    const p = position(event);
    pointers.current.set(event.pointerId, { start: p, current: p });
    if (pointers.current.size === 2) {
      moved.current = true;
      suppressClick.current = true;
      setDragging(true);
      for (const id of pointers.current.keys())
        capture(event.currentTarget, id);
    }
  }

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    const tracked = pointers.current.get(event.pointerId);
    if (!tracked) return;
    const svg = event.currentTarget;
    const next = position(event);
    const prior = tracked.current;
    const side = geometry(svg).side;
    if (side <= 0) return;

    const pair = [...pointers.current.values()].slice(0, 2);
    const priorPair =
      pair.length === 2 ? ([pair[0].current, pair[1].current] as const) : null;
    tracked.current = next;

    if (priorPair && pair.includes(tracked)) {
      const oldCenter = midpoint(...priorPair);
      const newCenter = midpoint(pair[0].current, pair[1].current);
      const oldDistance = distance(...priorPair);
      const newDistance = distance(pair[0].current, pair[1].current);
      if (oldDistance > 2 && newDistance > 2) {
        const zoomed = zoomViewport(
          latest.current,
          newDistance / oldDistance,
          anchorAt(svg, oldCenter),
        );
        commit(panViewport(zoomed, difference(newCenter, oldCenter, side)));
      }
      moved.current = true;
      suppressClick.current = true;
      event.preventDefault();
      return;
    }
    if (pointers.current.size !== 1) return;
    if (!moved.current && distance(tracked.start, next) < 5) return;
    if (latest.current.size < OVERVIEW.size) {
      moved.current = true;
      suppressClick.current = true;
      setDragging(true);
      capture(svg, event.pointerId);
      commit(panViewport(latest.current, difference(next, prior, side)));
      event.preventDefault();
    } else if (distance(tracked.start, next) >= 5) {
      // A gesture at overview is not a star click, even when no pan is possible.
      suppressClick.current = true;
    }
  }

  function onPointerEnd(event: PointerEvent<SVGSVGElement>) {
    pointers.current.delete(event.pointerId);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (pointers.current.size === 0) setDragging(false);
    if (pointers.current.size === 1) {
      const remaining = pointers.current.values().next().value;
      if (remaining) remaining.start = remaining.current;
    }
  }

  function onClickCapture(event: MouseEvent<SVGSVGElement>) {
    if (suppressClick.current) {
      event.preventDefault();
      event.stopPropagation();
      suppressClick.current = false;
    }
  }

  function onKeyDown(event: KeyboardEvent<SVGSVGElement>) {
    const key = event.key;
    let handled = true;
    if (key === '+' || key === '=') zoomBy(1.35);
    else if (key === '-' || key === '_') zoomBy(1 / 1.35);
    else if (key === 'Home' || key === '0') {
      reset();
      onManual();
    } else if (
      key === 'ArrowLeft' ||
      key === 'ArrowRight' ||
      key === 'ArrowUp' ||
      key === 'ArrowDown'
    ) {
      commit(
        panViewport(latest.current, {
          x: key === 'ArrowLeft' ? 0.13 : key === 'ArrowRight' ? -0.13 : 0,
          y: key === 'ArrowUp' ? 0.13 : key === 'ArrowDown' ? -0.13 : 0,
        }),
      );
    } else handled = false;
    if (handled) event.preventDefault();
  }

  return {
    viewport,
    manual: manual !== null,
    dragging,
    isMin: viewport.size >= OVERVIEW.size - 0.001,
    isMax: viewport.size <= MIN_VIEW_SIZE + 0.001,
    zoomBy,
    reset,
    freeze,
    focusTo,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onLostPointerCapture: (event: PointerEvent<SVGSVGElement>) => {
        if (event.target === event.currentTarget) onPointerEnd(event);
      },
      onClickCapture,
      onKeyDown,
    },
  };
}
