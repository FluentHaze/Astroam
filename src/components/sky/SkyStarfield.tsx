import { memo, useMemo } from 'react';
import type { SkyStar } from '../../domain/sky/catalog';
import { starAppearance } from '../../domain/sky/starAppearance';
import type { Horizontal } from '../../domain/sky/projection';
import { project } from '../../domain/sky/projection';

export interface SkyGlyph {
  star: SkyStar;
  x: number;
  y: number;
  below: boolean;
}
export function buildStarGlyphs(
  stars: SkyStar[],
  positions: Map<number, Horizontal>,
  whole: boolean,
): SkyGlyph[] {
  return stars.flatMap((star) => {
    const pos = positions.get(star.hr)!;
    if (!whole && pos.altitude < 0) return [];
    const { x, y } = project(pos, whole);
    return [{ star, x, y, below: pos.altitude < 0 }];
  });
}

/** Faint stars share rounded SVG paths while bright, named and selected
 * targets keep individual interactive markers. Geometry is cached in model
 * coordinates so zoom/pan only transforms the existing paths. */
export const SkyStarfield = memo(function SkyStarfield({
  glyphs,
  active,
  scale,
  select,
}: {
  glyphs: SkyGlyph[];
  active: Set<number>;
  scale: number;
  select: (star: SkyStar) => void;
}) {
  const { batches, individuals } = useMemo(() => {
    const batches = new Map<
      string,
      { d: string; color: string; radius: number; opacity: number }
    >();
    const individuals: SkyGlyph[] = [];
    for (const g of glyphs) {
      const appearance = starAppearance(g.star.mag, g.star.bv);
      if (g.star.mag <= 3.5 || active.has(g.star.hr)) {
        individuals.push(g);
        continue;
      }
      const opacity = appearance.opacity * (g.below ? 0.35 : 1),
        key = `${appearance.color}/${appearance.radius}/${opacity}`;
      const batch = batches.get(key) ?? {
        d: '',
        color: appearance.color,
        radius: appearance.radius,
        opacity,
      };
      batch.d += `M${g.x.toFixed(2)} ${g.y.toFixed(2)}h.001 `;
      batches.set(key, batch);
    }
    return { batches: [...batches.entries()], individuals };
  }, [glyphs, active]);
  return (
    <g className="sky-starfield">
      <defs>
        <radialGradient id="star-glow">
          <stop
            offset="0"
            stopColor="#f1eafa"
            stopOpacity=".8"
          />
          <stop
            offset=".28"
            stopColor="#dec7a7"
            stopOpacity=".24"
          />
          <stop
            offset="1"
            stopColor="#9ebdf4"
            stopOpacity="0"
          />
        </radialGradient>
      </defs>
      {batches.map(([key, b]) => (
        <path
          key={key}
          className="sky-faint-stars"
          d={b.d}
          stroke={b.color}
          strokeWidth={b.radius * 2 * scale}
          strokeLinecap="round"
          fill="none"
          opacity={b.opacity}
          pointerEvents="none"
        />
      ))}
      {individuals.map(({ x, y, star, below }) => {
        const paint = starAppearance(star.mag, star.bv),
          selected = active.has(star.hr),
          radius =
            scale * (selected ? Math.max(2.1, paint.radius) : paint.radius);
        return (
          <g
            key={star.hr}
            className={
              selected ? 'sky-star-marker is-selected' : 'sky-star-marker'
            }
            transform={`translate(${x} ${y})`}
            opacity={below && !selected ? 0.32 : 1}
            onClick={() => select(star)}
          >
            {star.mag < 1.3 && (
              <circle
                r={radius * 4.4}
                fill="url(#star-glow)"
                opacity=".72"
                pointerEvents="none"
              />
            )}
            <circle
              className={selected ? 'sky-star selected' : 'sky-star'}
              r={radius}
              style={{ fill: paint.color }}
              opacity={selected ? 1 : paint.opacity}
            />
            {selected && (
              <circle
                r={radius + 2 * scale}
                stroke="#f7d598"
                strokeOpacity=".8"
                strokeWidth={0.6 * scale}
                fill="none"
              />
            )}
            <circle
              r={Math.max(radius, 3.5 * scale)}
              fill="transparent"
            />
            <title>{`${star.name} · V ${star.mag.toFixed(2)}`}</title>
          </g>
        );
      })}
    </g>
  );
});
