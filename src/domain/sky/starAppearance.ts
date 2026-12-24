/** Schematic display palette derived from catalog B-V, not colorimetry.
 * Unknown or flagged color is neutral. Visual magnitude controls the
 * relative point hierarchy; the exponential flux is compressed for legibility.
 */
export function starColor(bv: number | null) {
  if (bv === null) return '#dce4f2';
  if (bv < 0) return '#aecbff';
  if (bv < 0.35) return '#d5e3ff';
  if (bv < 0.75) return '#fff2d6';
  if (bv < 1.2) return '#ffdbad';
  return '#f6b78f';
}
export function starAppearance(mag: number, bv: number | null) {
  const normalized = Math.min(1, Math.max(0, (6 - mag) / 7.5));
  const level = Math.max(0, Math.min(4, Math.floor(normalized * 5)));
  // Discrete bins allow faint marks to share a single SVG path per group.
  const sizes = [0.66, 0.88, 1.15, 1.62, 2.35];
  const opacity = [0.25, 0.37, 0.53, 0.76, 0.96];
  return {
    color: starColor(bv),
    radius: sizes[level],
    opacity: opacity[level],
    level,
  };
}
