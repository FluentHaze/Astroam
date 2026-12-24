import { useMemo, useRef, useState } from 'react';
import {
  Compass,
  Crosshair,
  Globe2,
  LocateFixed,
  MapPin,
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
import { useExplorer } from '../../state/store';
import { useReducedMotion } from '../useReducedMotion';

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
  const [location, setLocation] = useState<Location>(DEFAULT_LOCATION);
  const [locationLabel, setLocationLabel] = useState('武汉参考点');
  const [editing, setEditing] = useState(false);
  const [locating, setLocating] = useState(false);
  const mapRef = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const [latitude, setLatitude] = useState(String(DEFAULT_LOCATION.latitude));
  const [longitude, setLongitude] = useState(
    String(DEFAULT_LOCATION.longitude),
  );
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<SkyTarget>(SKY_GROUPS[0]);
  const [whole, setWhole] = useState(false);
  const [lines, setLines] = useState(true);
  const [labels, setLabels] = useState(true);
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
  const visibleStars = useMemo(
    () =>
      SKY_STARS.filter(
        (star) => whole || starPositions.get(star.hr)!.altitude >= 0,
      ),
    [whole, starPositions],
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
  const selectedMembers =
    selected.kind === 'group' ? new Set(selected.members) : new Set<number>();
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
  function locate() {
    if (
      selected.kind === 'group'
        ? above < selected.members.length
        : (selectedPosition?.altitude ?? 0) < 0
    )
      setWhole(true);
    setLines(true);
    setLabels(true);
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
  return (
    <div className="sky-workbench">
      <section className="sky-heading">
        <div>
          <span className="eyebrow mission-label">CELESTIAL ATLAS / 02</span>
          <h1>从地球，仰望真实星空。</h1>
          <p>
            基于真实 J2000 星表与当地地平坐标计算，探索恒星、星座与遥远星系。
          </p>
        </div>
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
        <nav
          aria-label="星空目录"
          className="sky-catalog panel"
        >
          <div className="section-heading">
            <span>01 / 星空目录</span>
            <span>{results.length}</span>
          </div>
          <div className="sky-search">
            <Search size={16} />
            <input
              aria-label="搜索星空目标"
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
            {results.map((t) => (
              <button
                key={t.id}
                className="sky-result"
                aria-pressed={selected.id === t.id}
                onClick={() => setSelected(t)}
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
        <section
          className="sky-map-panel panel"
          ref={mapRef}
          tabIndex={-1}
          aria-label="真实星空星图"
        >
          <div className="sky-map-toolbar">
            <div>
              <span className="eyebrow">LOCAL HORIZON</span>
              <strong>{whole ? '全天星图' : '地平线上方'}</strong>
            </div>
            <div className="sky-map-controls">
              <button
                aria-pressed={whole}
                onClick={() => setWhole((v) => !v)}
              >
                {whole ? '切换地平线' : '查看全天'}
              </button>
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
            </div>
          </div>
          <svg
            className="sky-map"
            viewBox="0 0 600 600"
            role="img"
            aria-label="北上东左的仰视地平星图，可通过星空目录选择目标"
          >
            <defs>
              <radialGradient id="sky-radial">
                <stop
                  offset="0"
                  stopColor="#172349"
                />
                <stop
                  offset="1"
                  stopColor="#080e1c"
                />
              </radialGradient>
            </defs>
            <circle
              cx={CENTER}
              cy={CENTER}
              r={MAP_RADIUS}
              fill="url(#sky-radial)"
              stroke="#7283b64a"
            />
            {whole && (
              <circle
                cx={CENTER}
                cy={CENTER}
                r={MAP_RADIUS / 2}
                fill="#17234980"
                stroke="#a39cfa"
                strokeDasharray="5 4"
              />
            )}
            {[30, 60].map((alt) => (
              <circle
                key={alt}
                cx={CENTER}
                cy={CENTER}
                r={((90 - alt) / (whole ? 180 : 90)) * MAP_RADIUS}
                fill="none"
                stroke="#8093c82e"
                strokeDasharray="3 6"
              />
            ))}
            <path
              d={`M37 300H563M300 37V563`}
              stroke="#8093c833"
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
            <circle
              cx={CENTER}
              cy={CENTER}
              r="3"
              fill="#bcaaff"
            />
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
            {visibleStars.map((star) => {
              const pos = starPositions.get(star.hr)!;
              const p = project(pos, whole),
                active =
                  selected.id === star.id || selectedMembers.has(star.hr);
              return (
                <circle
                  key={star.hr}
                  className={active ? 'sky-star selected' : 'sky-star'}
                  cx={p.x}
                  cy={p.y}
                  r={
                    active
                      ? Math.max(3, (5.5 - star.mag) * 0.55)
                      : Math.max(0.8, (5.5 - star.mag) * 0.48)
                  }
                  opacity={
                    pos.altitude < 0
                      ? 0.25
                      : Math.min(1, 0.35 + (5.5 - star.mag) * 0.13)
                  }
                  onClick={() => setSelected(star)}
                >
                  <title>{`${star.name} · V ${star.mag.toFixed(2)}`}</title>
                </circle>
              );
            })}
            {SKY_GALAXIES.map((galaxy) => {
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
                  transform={`translate(${p.x} ${p.y})`}
                  className={active ? 'sky-galaxy selected' : 'sky-galaxy'}
                  opacity={position.altitude < 0 ? 0.45 : 1}
                  onClick={() => setSelected(galaxy)}
                >
                  <circle
                    r="11"
                    fill="transparent"
                  />
                  <ellipse
                    rx="6"
                    ry="3.5"
                    transform="rotate(-30)"
                  />
                  <circle
                    r="1.4"
                    fill="#e5aafe"
                  />
                  {(labels || active) && (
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
                      onClick={() => setSelected(group)}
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
                    transform={`translate(${p.x} ${p.y})`}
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
          <div className="sky-map-legend">
            <span>
              <i className="legend-star" />
              恒星（亮度示意）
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
            <span>{`仰视：东左西右 · ${whole ? '虚线圈为地平线，外侧为地平线下方' : '外圈为几何地平线'} · 仅位置示意，不预测肉眼可见性`}</span>
          </div>
        </section>
        <aside
          className="sky-details panel"
          aria-label="星空目标详情"
        >
          <div className="section-heading">
            <span>02 / 天体档案</span>
            <span>{kinds[selected.kind]}</span>
          </div>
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
                      onClick={() => setSelected(STAR_BY_HR.get(hr)!)}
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
                  <div>
                    <dt>视星等</dt>
                    <dd>{selected.mag.toFixed(2)}</dd>
                  </div>
                  {selected.kind === 'galaxy' && (
                    <>
                      <div>
                        <dt>距地球约</dt>
                        <dd>
                          {`${selected.distanceMly.toLocaleString('zh-CN')} 百万光年`}
                        </dd>
                      </div>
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
  );
}
