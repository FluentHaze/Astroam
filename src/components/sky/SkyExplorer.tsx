import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import {
  Compass,
  Crosshair,
  Globe2,
  LocateFixed,
  MapPin,
  Maximize2,
  X,
  SlidersHorizontal,
  ZoomIn,
  ZoomOut,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  MESSIER_SOURCE,
  SKY_SOURCE,
  SKY_STARS,
  SKY_GALAXIES,
  SKY_GROUPS,
  SKY_TARGETS,
  STAR_BY_HR,
  type SkyTarget,
} from '../../domain/sky/catalog';
import {
  CENTER,
  MAP_RADIUS,
  DEFAULT_LOCATION,
  makeHorizontal,
  project,
  validLocation,
  interpolate,
  type Location,
} from '../../domain/sky/projection';
import { MIN_UTC_MS, MAX_UTC_MS } from '../../domain/astronomy/engine';
import { useExplorer } from '../../state/store';
import { useReducedMotion } from '../useReducedMotion';
import {
  OVERVIEW,
  viewBoxFor,
  type SkyViewport,
} from '../../domain/sky/viewport';
import { useSkyViewport } from './useSkyViewport';
import { SkyStarfield, buildStarGlyphs } from './SkyStarfield';
import { SkyReferenceImage } from './SkyReferenceImage';
import { SkyPanorama } from './SkyPanorama';
import { INITIAL_PANORAMA, panoramaFocus } from '../../domain/sky/panorama';

const kinds = { group: '星座 / 星群', star: '恒星', galaxy: '星系' };
type Filter = 'all' | SkyTarget['kind'];
const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, '');
const matches = (target: SkyTarget, query: string) =>
  normalize(
    [
      target.name,
      target.english,
      target.id,
      target.kind === 'galaxy' ? target.ngc : '',
    ].join(' '),
  ).includes(normalize(query));
const direction = (az: number) =>
  ['北', '东北', '东', '东南', '南', '西南', '西', '西北'][
    Math.round(az / 45) % 8
  ];
const starLabel = (hr: number) => STAR_BY_HR.get(hr)?.name ?? `HR ${hr}`;

export default function SkyExplorer() {
  const utcMs = useExplorer((state) => Math.floor(state.utcMs / 60000) * 60000);
  const timeMode = useExplorer((state) => state.mode);
  const [location, setLocation] = useState<Location>(DEFAULT_LOCATION);
  const [locationLabel, setLocationLabel] = useState('武汉参考点');
  const [editing, setEditing] = useState(false);
  const [locating, setLocating] = useState(false);
  const mapRef = useRef<HTMLElement>(null);
  const sideRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [latitude, setLatitude] = useState(String(DEFAULT_LOCATION.latitude));
  const [longitude, setLongitude] = useState(
    String(DEFAULT_LOCATION.longitude),
  );
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<SkyTarget>(SKY_GROUPS[0]);
  const [side, setSide] = useState<'catalog' | 'detail'>('catalog');
  const [focused, setFocused] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const directoryTrigger = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [gridVisible, setGridVisible] = useState(false);
  const [whole, setWhole] = useState(false);
  const [panorama, setPanorama] = useState(true);
  const [panoramaView, setPanoramaView] = useState(INITIAL_PANORAMA);
  const [panoramaNotice, setPanoramaNotice] = useState('');
  const [lines, setLines] = useState(true);
  const [labels, setLabels] = useState(true);
  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || document.getElementById('operation-guide'))
        return;
      if (editing) setEditing(false);
      else if (settingsOpen) setSettingsOpen(false);
      else if (drawerOpen) {
        setDrawerOpen(false);
        directoryTrigger.current?.focus();
      }
    }
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [editing, settingsOpen, drawerOpen]);
  const horizontal = useMemo(
    () => makeHorizontal(utcMs, location),
    [utcMs, location],
  );
  const starPositions = useMemo(
    () => new Map(SKY_STARS.map((star) => [star.hr, horizontal(star)])),
    [horizontal],
  );
  const galaxyPositions = useMemo(
    () =>
      new Map(SKY_GALAXIES.map((galaxy) => [galaxy.id, horizontal(galaxy)])),
    [horizontal],
  );
  const starGlyphs = useMemo(
    () => buildStarGlyphs(SKY_STARS, starPositions, whole),
    [starPositions, whole],
  );
  const results = useMemo(() => {
    const source = query.trim()
      ? [...SKY_GROUPS, ...SKY_GALAXIES, ...SKY_STARS]
      : SKY_TARGETS;
    return source
      .filter(
        (t) => (filter === 'all' || t.kind === filter) && matches(t, query),
      )
      .slice(0, 100);
  }, [query, filter]);
  const selectedPosition =
    selected.kind === 'group' ? null : horizontal(selected);
  const above =
    selected.kind === 'group'
      ? selected.members.filter((hr) => starPositions.get(hr)!.altitude >= 0)
          .length
      : 0;
  const selectedMembers = useMemo(
    () =>
      new Set(
        selected.kind === 'group'
          ? selected.members
          : selected.kind === 'star'
            ? [selected.hr]
            : [],
      ),
    [selected],
  );
  const targetLabel = (group: (typeof SKY_GROUPS)[number]) => {
    const positions = group.members
      .map((hr) => starPositions.get(hr)!)
      .filter((p) => whole || p.altitude >= 0)
      .map((p) => project(p, whole));
    if (!positions.length) return null;
    return {
      x: positions.reduce((s, p) => s + p.x, 0) / positions.length,
      y: positions.reduce((s, p) => s + p.y, 0) / positions.length,
    };
  };
  const lineSegments = useMemo(
    () =>
      SKY_GROUPS.map((group) => ({
        group,
        paths: group.paths.flatMap((path) =>
          path.slice(1).map((hr, i) => {
            const points = interpolate(
              STAR_BY_HR.get(path[i])!,
              STAR_BY_HR.get(hr)!,
            ).map(horizontal);
            let d = '',
              last: { x: number; y: number } | null = null;
            for (const point of points) {
              if (!whole && point.altitude < 0) {
                last = null;
                continue;
              }
              const p = project(point, whole);
              d += `${last && Math.hypot(p.x - last.x, p.y - last.y) < 80 ? 'L' : 'M'}${p.x.toFixed(2)},${p.y.toFixed(2)} `;
              last = p;
            }
            return d;
          }),
        ),
      })),
    [horizontal, whole],
  );
  const targetViewport = useCallback(
    (allSky: boolean): SkyViewport => {
      const points =
        selected.kind === 'group'
          ? selected.members
              .map((hr) => starPositions.get(hr)!)
              .filter((p) => allSky || p.altitude >= 0)
          : selectedPosition && (allSky || selectedPosition.altitude >= 0)
            ? [selectedPosition]
            : [];
      if (!points.length) return OVERVIEW;
      const projected = points.map((p) => project(p, allSky));
      const xs = projected.map((p) => p.x),
        ys = projected.map((p) => p.y);
      const minX = Math.min(...xs),
        maxX = Math.max(...xs),
        minY = Math.min(...ys),
        maxY = Math.max(...ys);
      const span = Math.min(
        600,
        Math.max(180, maxX - minX + 95, maxY - minY + 95),
      );
      const x = Math.max(0, Math.min(600 - span, (minX + maxX - span) / 2));
      const y = Math.max(0, Math.min(600 - span, (minY + maxY - span) / 2));
      return { x, y, size: span };
    },
    [selected, selectedPosition, starPositions],
  );
  const baseViewport = useMemo(
    () => (focused ? targetViewport(whole) : OVERVIEW),
    [focused, targetViewport, whole],
  );
  const endTargetFocus = useCallback(() => setFocused(false), []);
  const svgRef = useRef<SVGSVGElement>(null);
  const camera = useSkyViewport(
    baseViewport,
    endTargetFocus,
    svgRef,
    !panorama,
  );
  const viewBox = viewBoxFor(camera.viewport);
  const markerScale = Math.max(0.36, camera.viewport.size / 600);
  function resetOverview() {
    camera.reset();
    setFocused(false);
  }
  function selectTarget(target: SkyTarget, keepView = false) {
    if (keepView) camera.freeze();
    else camera.reset();
    setSelected(target);
    setPanoramaNotice('');
    setSide('detail');
    setDrawerOpen(true);
    setFocused(false);
  }
  function selectNearestStar(event: React.MouseEvent<SVGSVGElement>) {
    const target = event.target as Element;
    if (
      target.closest(
        '.sky-star-marker,.sky-galaxy,.sky-group-label,.sky-focus-marker',
      )
    )
      return;
    const svg = event.currentTarget,
      ctm = svg.getScreenCTM();
    if (!ctm) return;
    const p = svg.createSVGPoint();
    p.x = event.clientX;
    p.y = event.clientY;
    const local = p.matrixTransform(ctm.inverse());
    const hitRadius = 5 / Math.max(0.01, Math.abs(ctm.a));
    let nearest: (typeof starGlyphs)[number] | undefined,
      best = hitRadius;
    for (const glyph of starGlyphs) {
      const d = Math.hypot(glyph.x - local.x, glyph.y - local.y);
      if (d < best) {
        best = d;
        nearest = glyph;
      }
    }
    if (nearest) selectTarget(nearest.star, true);
  }
  function locate() {
    if (panorama) {
      const positions =
        selected.kind === 'group'
          ? selected.members.map((hr) => starPositions.get(hr)!)
          : [selectedPosition!];
      const next = panoramaFocus(positions, panoramaView);
      if (!next) {
        setPanoramaNotice('目标在几何地平线下方，切换星图总览查看。');
        return;
      }
      setPanoramaNotice('');
      setPanoramaView(next);
      setDrawerOpen(false);
      setLines(true);
      setLabels(true);
      mapRef.current?.focus({ preventScroll: true });
      return;
    }
    const nextWhole =
      whole ||
      (selected.kind === 'group'
        ? above < selected.members.length
        : (selectedPosition?.altitude ?? 0) < 0);
    setDrawerOpen(false);
    camera.focusTo(targetViewport(nextWhole), !reduced && nextWhole === whole);
    if (nextWhole !== whole) setWhole(nextWhole);
    setLines(true);
    setLabels(true);
    setFocused(true);
    mapRef.current?.focus({ preventScroll: true });
    mapRef.current?.scrollIntoView({
      block: 'nearest',
      behavior: reduced ? 'auto' : 'smooth',
    });
  }
  function openLocation() {
    setLatitude(String(location.latitude));
    setLongitude(String(location.longitude));
    setError('');
    setEditing((v) => !v);
  }
  function useDeviceLocation() {
    if (!navigator.geolocation) {
      setError('当前浏览器不支持定位，请手动输入经纬度。');
      setEditing(true);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocation({ latitude: coords.latitude, longitude: coords.longitude });
        setLocating(false);
        setLocationLabel('设备定位');
        setEditing(false);
        setError('');
      },
      () => {
        setLocating(false);
        setError('无法获取设备位置，可手动填写经纬度。');
        setEditing(true);
      },
      { timeout: 10000, maximumAge: 300000 },
    );
  }
  const compactTime = `UTC ${new Date(utcMs).toISOString().slice(11, 16)}`;
  const fullTime = `UTC ${new Date(utcMs).toISOString().slice(0, 16).replace('T', ' ')}`;
  return (
    <div
      className={`sky-workbench sky-edge ${drawerOpen ? 'has-drawer' : ''} ${panorama ? 'is-panorama' : ''}`}
    >
      <section className="sky-heading">
        <h1 className="sky-sr">真实星空观测台</h1>
        <div className="sky-location">
          <button
            className="sky-location-trigger"
            onClick={openLocation}
            aria-expanded={editing}
          >
            <MapPin size={18} />
            <span>
              <strong>{locationLabel}</strong>
              <small>
                {`${location.latitude.toFixed(2)}° 纬度 · ${location.longitude.toFixed(2)}° 经度`}
              </small>
            </span>
          </button>
          <button
            title="使用设备定位"
            aria-label={locating ? '正在获取设备定位' : '使用设备定位'}
            disabled={locating}
            onClick={useDeviceLocation}
          >
            <LocateFixed size={17} />
          </button>
          {editing && (
            <form
              className="sky-location-form panel"
              onSubmit={(event) => {
                event.preventDefault();
                const lat = Number(latitude),
                  lon = Number(longitude);
                if (
                  !latitude.trim() ||
                  !longitude.trim() ||
                  !validLocation(lat, lon)
                ) {
                  setError('请输入 −90 至 90 的纬度和 −180 至 180 的经度。');
                  return;
                }
                setLocation({ latitude: lat, longitude: lon });
                setLocationLabel('自定义观测点');
                setEditing(false);
                setError('');
              }}
            >
              <strong>观测位置</strong>
              <label>
                纬度（北为正）
                <input
                  type="number"
                  step="any"
                  min="-90"
                  max="90"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  required
                />
              </label>
              <label>
                经度（东为正）
                <input
                  type="number"
                  step="any"
                  min="-180"
                  max="180"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  required
                />
              </label>
              <p>
                仅用于本地计算，不上传。默认是武汉参考坐标，不代表你的实际位置。
              </p>
              {error && <p role="alert">{error}</p>}
              <button type="submit">应用坐标</button>
              <button
                type="button"
                onClick={() => {
                  setLocation(DEFAULT_LOCATION);
                  setLocationLabel('武汉参考点');
                  setEditing(false);
                  setError('');
                }}
              >
                恢复默认
              </button>
            </form>
          )}
        </div>
      </section>
      <div className="sky-grid">
        <section
          className="sky-map-panel panel"
          ref={mapRef}
          tabIndex={-1}
          aria-label="真实星空星图"
        >
          <div className="sky-map-toolbar">
            <div className="sky-map-controls">
              <button
                ref={directoryTrigger}
                className="sky-open-directory"
                aria-expanded={drawerOpen && side === 'catalog'}
                onClick={() => {
                  setSide('catalog');
                  setDrawerOpen(true);
                  requestAnimationFrame(() =>
                    searchInput.current?.focus({ preventScroll: true }),
                  );
                }}
              >
                <Search size={16} />
                <span>搜索天体</span>
                <kbd>⌕</kbd>
              </button>
              <button
                aria-pressed={panorama}
                className="sky-view-switch"
                onClick={() => {
                  setPanorama((v) => !v);
                  setPanoramaNotice('');
                  resetOverview();
                }}
              >
                {panorama ? '星图总览' : '全景观星'}
              </button>
              {!panorama && (
                <button
                  aria-pressed={whole}
                  onClick={() => {
                    setWhole((v) => !v);
                    resetOverview();
                  }}
                >
                  {whole ? '切换地平线' : '查看全天'}
                </button>
              )}
              {!panorama && (focused || camera.manual) ? (
                <button onClick={resetOverview}>星图总览</button>
              ) : (
                <button onClick={locate}>聚焦目标</button>
              )}
              <button
                aria-expanded={settingsOpen}
                onClick={() => setSettingsOpen((v) => !v)}
              >
                <SlidersHorizontal size={15} />
                <span>显示设置</span>
              </button>
            </div>
          </div>
          <button
            className="sky-selected-summary sky-current-target"
            aria-label="查看当前目标详情"
            onClick={() => {
              setSide('detail');
              setDrawerOpen(true);
            }}
          >
            <span className="eyebrow">{`${kinds[selected.kind]} · 当前目标`}</span>
            <strong>{selected.name}</strong>
            <span className="sky-selected-status">
              {selected.kind === 'group'
                ? `${above}/${selected.members.length} 颗位于地平线上方`
                : `${direction(selectedPosition!.azimuth)}方 · 高度 ${selectedPosition!.altitude.toFixed(1)}°`}
            </span>
          </button>
          {settingsOpen && (
            <div className="sky-display-settings">
              <button
                aria-pressed={lines}
                onClick={() => setLines((v) => !v)}
              >
                星座连线
              </button>
              <button
                aria-pressed={labels}
                onClick={() => setLabels((v) => !v)}
              >
                名称
              </button>
              <button
                aria-pressed={gridVisible}
                onClick={() => setGridVisible((v) => !v)}
              >
                坐标网格
              </button>
            </div>
          )}
          {panorama ? (
            <>
              <SkyPanorama
                view={panoramaView}
                setView={setPanoramaView}
                stars={starPositions}
                galaxies={galaxyPositions}
                selected={selected}
                select={(target) => selectTarget(target, true)}
                grid={gridVisible}
                lines={lines}
                labels={labels}
                filter={filter}
                utcMs={utcMs}
                location={location}
              />
              {panoramaNotice && (
                <div
                  role="status"
                  className="sky-panorama-notice"
                >
                  {panoramaNotice}
                  <button
                    onClick={() => {
                      setPanorama(false);
                      setDrawerOpen(false);
                      setWhole(true);
                      setPanoramaNotice('');
                      resetOverview();
                    }}
                  >
                    查看全天星图
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <svg
                className={`sky-map ${focused ? 'is-focused' : ''} ${camera.manual ? 'is-zoomed' : ''} ${camera.dragging ? 'is-dragging' : ''}`}
                viewBox={viewBox}
                ref={svgRef}
                tabIndex={0}
                role="img"
                aria-label="北上东左的仰视地平星图；滚轮或加减键缩放、拖拽或方向键平移、Home 恢复总览，也可使用目录选择目标"
                style={{ '--sky-marker-scale': markerScale } as CSSProperties}
                {...camera.handlers}
                onClick={selectNearestStar}
              >
                <defs>
                  <radialGradient id="sky-radial">
                    <stop
                      offset="0"
                      stopColor="#10192d"
                    />
                    <stop
                      offset="1"
                      stopColor="#03050c"
                    />
                  </radialGradient>
                </defs>
                <circle
                  cx={CENTER}
                  cy={CENTER}
                  r={MAP_RADIUS}
                  fill="url(#sky-radial)"
                  stroke="#7585a62c"
                />
                {whole && (
                  <circle
                    cx={CENTER}
                    cy={CENTER}
                    r={MAP_RADIUS / 2}
                    fill="#0e192c7a"
                    stroke="#91a9cc5c"
                    strokeDasharray="5 4"
                  />
                )}
                {gridVisible &&
                  [30, 60].map((alt) => (
                    <circle
                      key={alt}
                      cx={CENTER}
                      cy={CENTER}
                      r={((90 - alt) / (whole ? 180 : 90)) * MAP_RADIUS}
                      fill="none"
                      stroke="#8296bf19"
                      strokeDasharray="3 6"
                    />
                  ))}
                <path
                  d={`M37 300H563M300 37V563`}
                  stroke={gridVisible ? '#8296bf20' : 'transparent'}
                  strokeDasharray="3 6"
                />
                <g className="sky-cardinals">
                  <text
                    x="300"
                    y="22"
                  >
                    北 N
                  </text>
                  <text
                    x="300"
                    y="590"
                  >
                    南 S
                  </text>
                  <text
                    x="16"
                    y="304"
                    transform="rotate(-90 16 304)"
                  >
                    东 E
                  </text>
                  <text
                    x="584"
                    y="304"
                    transform="rotate(90 584 304)"
                  >
                    西 W
                  </text>
                </g>
                {!focused && !camera.manual && (
                  <circle
                    cx={CENTER}
                    cy={CENTER}
                    r="3"
                    fill="#d9b987"
                  />
                )}
                <text
                  x="307"
                  y="290"
                  className="sky-zenith"
                >
                  天顶
                </text>
                {lines &&
                  lineSegments.map(
                    ({ group, paths }) =>
                      (!focused || selected.id === group.id) &&
                      (filter === 'all' ||
                        filter === 'group' ||
                        selected.id === group.id) && (
                        <g
                          key={group.id}
                          className={
                            selected.id === group.id
                              ? 'sky-constellation selected'
                              : 'sky-constellation'
                          }
                        >
                          {paths.map((d, i) => (
                            <path
                              key={i}
                              d={d}
                            />
                          ))}
                        </g>
                      ),
                  )}
                <SkyStarfield
                  glyphs={starGlyphs}
                  active={selectedMembers}
                  scale={markerScale}
                  select={(star) => selectTarget(star, true)}
                />
                {focused &&
                  selected.kind === 'group' &&
                  selected.members.map((hr, i) => {
                    const pos = starPositions.get(hr)!;
                    if (!whole && pos.altitude < 0) return null;
                    const p = project(pos, whole);
                    return (
                      <text
                        key={hr}
                        className="sky-member-label"
                        x={p.x + 4}
                        y={p.y + (i % 2 ? -6 : 10)}
                      >
                        {starLabel(hr)}
                      </text>
                    );
                  })}
                {SKY_GALAXIES.map((galaxy) => {
                  if (focused && selected.id !== galaxy.id) return null;
                  const position = galaxyPositions.get(galaxy.id)!;
                  if (
                    (!whole && position.altitude < 0) ||
                    (!['all', 'galaxy'].includes(filter) &&
                      selected.id !== galaxy.id)
                  )
                    return null;
                  const p = project(position, whole),
                    active = selected.id === galaxy.id;
                  return (
                    <g
                      key={galaxy.id}
                      transform={`translate(${p.x} ${p.y}) scale(${markerScale})`}
                      className={active ? 'sky-galaxy selected' : 'sky-galaxy'}
                      opacity={position.altitude < 0 && !active ? 0.45 : 1}
                      onClick={() => selectTarget(galaxy, true)}
                    >
                      <circle
                        r="11"
                        fill="transparent"
                      />
                      {active && (
                        <circle
                          r="10"
                          fill="none"
                          stroke="#efd7a7"
                          strokeWidth="0.7"
                          strokeDasharray="2 2"
                        />
                      )}
                      <ellipse
                        rx="6"
                        ry="3.5"
                        transform="rotate(-30)"
                      />
                      <circle
                        r="1.4"
                        fill="#ecd6ad"
                      />
                      {((labels &&
                        !focused &&
                        (filter === 'galaxy' || selected.kind === 'galaxy')) ||
                        active) && (
                        <text
                          x="9"
                          y="-4"
                        >
                          {galaxy.id}
                        </text>
                      )}
                      <title>{galaxy.name}</title>
                    </g>
                  );
                })}
                {labels &&
                  SKY_GROUPS.map((group) => {
                    if (focused && selected.id !== group.id) return null;
                    if (
                      !['all', 'group'].includes(filter) &&
                      selected.id !== group.id
                    )
                      return null;
                    const p = targetLabel(group);
                    return (
                      p && (
                        <text
                          key={group.id}
                          className={
                            selected.id === group.id
                              ? 'sky-group-label selected'
                              : 'sky-group-label'
                          }
                          x={p.x}
                          y={p.y - 10}
                          onClick={() => selectTarget(group, true)}
                        >
                          {group.name}
                        </text>
                      )
                    );
                  })}
                {selected.kind === 'star' &&
                  (whole || selectedPosition!.altitude >= 0) &&
                  (() => {
                    const p = project(selectedPosition!, whole);
                    return (
                      <g
                        transform={`translate(${p.x} ${p.y}) scale(${markerScale})`}
                        className="sky-focus-marker"
                      >
                        <circle r="10" />
                        <text
                          x="12"
                          y="-8"
                        >
                          {selected.name}
                        </text>
                      </g>
                    );
                  })()}
              </svg>
              <div
                className="sky-zoom-controls"
                aria-label="星图缩放控制"
              >
                <button
                  aria-label="缩小星图"
                  title="缩小（−）"
                  disabled={camera.isMin}
                  onClick={() => camera.zoomBy(1 / 1.35)}
                >
                  <ZoomOut size={18} />
                </button>
                <output aria-label="星图缩放比例">{`${(600 / camera.viewport.size).toFixed(1)}×`}</output>
                <button
                  aria-label="放大星图"
                  title="放大（+）"
                  disabled={camera.isMax}
                  onClick={() => camera.zoomBy(1.35)}
                >
                  <ZoomIn size={18} />
                </button>
                <button
                  aria-label="适配星图总览"
                  title="适配总览（Home）"
                  disabled={camera.isMin && !focused}
                  onClick={resetOverview}
                >
                  <Maximize2 size={17} />
                </button>
              </div>
            </>
          )}
          <div className="sky-quick-time">
            <span
              className="sky-quick-mode"
              data-testid="sky-time-mode"
            >
              {timeMode === 'live'
                ? '实时'
                : timeMode === 'playing'
                  ? '模拟播放'
                  : '模拟暂停'}
            </span>
            <span className="sky-time-full">{fullTime}</span>
            <span
              className="sky-time-compact"
              aria-label={fullTime}
            >
              {compactTime}
            </span>
            <button
              aria-label="星图时间退一小时"
              onClick={() =>
                useExplorer
                  .getState()
                  .setTime(
                    Math.max(
                      MIN_UTC_MS,
                      useExplorer.getState().utcMs - 3600000,
                    ),
                  )
              }
            >
              −1h
            </button>
            <button
              aria-label="星图时间进一小时"
              onClick={() =>
                useExplorer
                  .getState()
                  .setTime(
                    Math.min(
                      MAX_UTC_MS,
                      useExplorer.getState().utcMs + 3600000,
                    ),
                  )
              }
            >
              +1h
            </button>
            <button
              aria-label="星图回到当前时间"
              onClick={() => useExplorer.getState().now()}
            >
              现在
            </button>
          </div>
          <div className="sky-map-legend">
            <span>
              <i className="legend-star" />
              恒星 / 星等与星色示意
            </span>
            <span>
              <i className="legend-group" />
              星座 / 星群连线
            </span>
            <span>
              <i className="legend-galaxy" />
              深空星系
            </span>
          </div>
          <div className="sky-map-note">
            <Compass size={14} />
            <span>
              {panorama
                ? '拖动环视 360° · 滚轮 / 双指缩放 · 几何地平线 · 仅位置示意，不预测肉眼可见性'
                : focused
                  ? '局部放大 · 可继续滚轮或双指缩放、拖拽平移'
                  : `滚轮 / 双指缩放 · 拖拽平移 · 东左西右 · ${whole ? '虚线圈为地平线，外侧为地平线下方' : '外圈为几何地平线'} · 仅位置示意，不预测肉眼可见性`}
            </span>
          </div>
        </section>
        <div
          className="sky-side panel"
          hidden={!drawerOpen}
          ref={sideRef}
          tabIndex={-1}
        >
          <div
            className="sky-side-tabs"
            aria-label="星空工作区"
          >
            <button
              aria-pressed={side === 'catalog'}
              onClick={() => setSide('catalog')}
            >
              目标目录
            </button>
            <button
              aria-pressed={side === 'detail'}
              onClick={() => setSide('detail')}
            >
              目标详情
            </button>
            <button
              className="sky-close-drawer"
              aria-label="关闭星空面板"
              title="关闭（Esc）"
              onClick={() => {
                setDrawerOpen(false);
                directoryTrigger.current?.focus();
              }}
            >
              <X size={18} />
            </button>
          </div>
          <nav
            aria-label="星空目录"
            className="sky-catalog"
            hidden={side !== 'catalog'}
          >
            <div className="sky-search">
              <Search size={16} />
              <input
                aria-label="搜索星空目标"
                ref={searchInput}
                placeholder="北斗七星 / M31 / Vega"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div
              className="sky-filters"
              aria-label="目标分类"
            >
              {(['all', 'group', 'star', 'galaxy'] as Filter[]).map((k) => (
                <button
                  key={k}
                  aria-pressed={filter === k}
                  onClick={() => setFilter(k)}
                >
                  {k === 'all' ? '全部' : k === 'group' ? '星群' : kinds[k]}
                </button>
              ))}
            </div>
            <div className="sky-results">
              {!query.trim() && filter === 'all' && (
                <div className="sky-discovery">
                  <div className="sky-discovery-title">
                    <Sparkles size={15} />
                    <span>发现深空</span>
                  </div>
                  <SkyReferenceImage
                    id="M51"
                    featured
                    onExplore={() =>
                      selectTarget(SKY_GALAXIES.find((g) => g.id === 'M51')!)
                    }
                  />
                  <div className="sky-discovery-links">
                    {['M31', 'M81', 'M104'].map((id) => {
                      const g = SKY_GALAXIES.find((item) => item.id === id)!;
                      return (
                        <button
                          key={id}
                          onClick={() => selectTarget(g)}
                        >
                          {`${g.id} · ${g.name}`}
                        </button>
                      );
                    })}
                  </div>
                  <div className="sky-directory-label">星空目录 · 精选目标</div>
                </div>
              )}
              {results.map((t) => (
                <button
                  key={t.id}
                  className="sky-result"
                  aria-pressed={selected.id === t.id}
                  onClick={() => selectTarget(t)}
                >
                  {t.kind === 'galaxy' ? (
                    <Globe2 size={16} />
                  ) : t.kind === 'group' ? (
                    <Sparkles size={16} />
                  ) : (
                    <Star size={16} />
                  )}
                  <span>
                    <strong>{t.name}</strong>
                    <small>
                      {t.kind === 'galaxy'
                        ? `${t.id} · ${t.english}`
                        : t.english || t.id}
                    </small>
                  </span>
                </button>
              ))}
              {!results.length && (
                <p className="muted">
                  未找到目标，请尝试中文、英文、M 编号或 HR 编号。
                </p>
              )}
            </div>
            <div className="picker-footer">
              <span className="status-dot" />
              <span>{`星表本地计算 · ${SKY_STARS.length} 颗恒星`}</span>
            </div>
          </nav>
          <aside
            className="sky-details"
            hidden={side !== 'detail'}
            aria-label="星空目标详情"
          >
            <div className="sky-detail-content">
              <span className="eyebrow">
                {selected.kind === 'galaxy'
                  ? selected.id
                  : selected.kind === 'star'
                    ? selected.id
                    : 'ASTERISM / CONSTELLATION'}
              </span>
              <h2>{selected.name}</h2>
              <p className="sky-english">{selected.english}</p>
              {selected.kind === 'galaxy' && (
                <SkyReferenceImage id={selected.id} />
              )}
              {selected.kind === 'galaxy' && (
                <div className="sky-galaxy-facts">
                  <div>
                    <span>距地球约</span>
                    <strong>{`${selected.distanceMly.toLocaleString('zh-CN')} 百万光年`}</strong>
                  </div>
                  <div>
                    <span>视星等</span>
                    <strong>{selected.mag.toFixed(2)}</strong>
                  </div>
                  <div>
                    <span>角直径（目录）</span>
                    <strong>{selected.angularSize}</strong>
                  </div>
                  <div>
                    <span>类型</span>
                    <strong>{selected.morphology}</strong>
                  </div>
                </div>
              )}
              <button
                className="sky-locate"
                onClick={locate}
              >
                <Crosshair size={16} />
                <span>在星图定位</span>
              </button>
              <p className="sky-info">
                {selected.kind === 'star'
                  ? '位置与视星等取自 Bright Star Catalogue，星等可能随时间变化。'
                  : selected.description}
              </p>
              {selected.kind === 'group' ? (
                <>
                  <div className="sky-observation">
                    <strong>{`${above}/${selected.members.length}`}</strong>
                    <span>颗成员位于几何地平线上方</span>
                  </div>
                  <div className="sky-members">
                    {selected.members.map((hr) => (
                      <button
                        key={hr}
                        onClick={() => selectTarget(STAR_BY_HR.get(hr)!)}
                      >
                        <Star size={13} />
                        {starLabel(hr)}
                        <span>{`${starPositions.get(hr)!.altitude.toFixed(1)}°`}</span>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <div
                    className="sky-observation"
                    data-testid="horizon-status"
                  >
                    <strong>
                      {selectedPosition!.altitude >= 0
                        ? '地平线上方'
                        : '地平线下方'}
                    </strong>
                    <span>
                      {`${direction(selectedPosition!.azimuth)}方 · 高度 ${selectedPosition!.altitude.toFixed(1)}°`}
                    </span>
                  </div>
                  <dl className="body-stats sky-stats">
                    <div>
                      <dt>方位角（北起顺时针）</dt>
                      <dd>{`${selectedPosition!.azimuth.toFixed(1)}°`}</dd>
                    </div>
                    <div>
                      <dt>赤经（J2000）</dt>
                      <dd>{`${(selected.ra / 15).toFixed(3)} h`}</dd>
                    </div>
                    <div>
                      <dt>赤纬（J2000）</dt>
                      <dd>{`${selected.dec.toFixed(3)}°`}</dd>
                    </div>
                    {selected.kind === 'star' && (
                      <div>
                        <dt>视星等</dt>
                        <dd>{selected.mag.toFixed(2)}</dd>
                      </div>
                    )}
                    {selected.kind === 'galaxy' && (
                      <>
                        <div>
                          <dt>星座方向</dt>
                          <dd>{selected.constellation}</dd>
                        </div>
                        <div>
                          <dt>NGC 编号</dt>
                          <dd>{selected.ngc}</dd>
                        </div>
                      </>
                    )}
                  </dl>
                </>
              )}
              {selected.kind === 'galaxy' && (
                <div className="sky-related">
                  <span>继续探索</span>
                  {SKY_GALAXIES.filter(
                    (g) =>
                      g.id !== selected.id &&
                      (g.constellation === selected.constellation ||
                        (['M31', 'M33'].includes(g.id) &&
                          ['M31', 'M33'].includes(selected.id))),
                  ).map((g) => (
                    <button
                      key={g.id}
                      onClick={() => selectTarget(g)}
                    >
                      {`${g.id} ${g.name}`}
                    </button>
                  ))}
                  <a
                    href={selected.source}
                    target="_blank"
                    rel="noreferrer"
                  >
                    查看 NASA Hubble 实拍与资料 ↗
                  </a>
                </div>
              )}
              <p className="sky-time">
                计算时刻（UTC，分钟级）：
                <br />
                {new Date(utcMs).toISOString().slice(0, 16).replace('T', ' ')}
              </p>
              <p className="sky-disclaimer">
                星群是天球上的恒星组合，连线仅帮助识别；星系标记不代表真实尺寸、距离比例或可见性。未计大气折射、地形、天气、光污染和自行。
              </p>
              <a
                className="data-source"
                href={selected.kind === 'galaxy' ? MESSIER_SOURCE : SKY_SOURCE}
                target="_blank"
                rel="noreferrer"
              >
                坐标 / 星等 · NASA HEASARC ↗
              </a>
              {selected.kind === 'galaxy' && (
                <a
                  className="data-source"
                  href={selected.source}
                  target="_blank"
                  rel="noreferrer"
                >
                  距离估计 · NASA Hubble ↗
                </a>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
