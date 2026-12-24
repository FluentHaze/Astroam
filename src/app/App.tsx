import {
  Component,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Compass,
  Crosshair,
  Eye,
  ArrowUpRight,
  HelpCircle,
  Orbit,
  RotateCcw,
  Sparkles,
  WandSparkles,
  X,
} from 'lucide-react';
import { BodyPicker } from '../components/BodyPicker';
import { BodyDetails } from '../components/BodyDetails';
import { TimeController } from '../components/TimeController';
import { CameraStatus } from '../components/CameraStatus';
import { MeteorEffects } from '../components/MeteorEffects';
import { useReducedMotion } from '../components/useReducedMotion';
import { useExplorer } from '../state/store';
import { useAstronomy } from './useAstronomy';

const SolarScene = lazy(() => import('../scene/SolarScene'));
const SkyExplorer = lazy(() => import('../components/sky/SkyExplorer'));

class SceneBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return (
        <div
          className="scene-fallback"
          role="alert"
        >
          <h2>三维场景暂不可用</h2>
          <p>你仍可选择天体、查看资料和改变时间。</p>
          <button onClick={() => this.setState({ failed: false })}>
            重试场景
          </button>
        </div>
      );
    return this.props.children;
  }
}

export default function App() {
  const { snapshot, paths, error, retry } = useAstronomy();
  const labels = useExplorer((state) => state.labels);
  const orbits = useExplorer((state) => state.orbits);
  const meteors = useExplorer((state) => state.meteors);
  const reducedMotion = useReducedMotion();
  const [help, setHelp] = useState(false);
  const [view, setView] = useState<'solar' | 'sky'>('solar');
  const helpTrigger = useRef<HTMLButtonElement>(null);
  const helpClose = useRef<HTMLButtonElement>(null);
  const closeHelp = useCallback(() => {
    setHelp(false);
    helpTrigger.current?.focus();
  }, []);
  useEffect(() => {
    if (help) helpClose.current?.focus();
  }, [help]);
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (help) closeHelp();
      else if (view === 'sky') return;
      else if (useExplorer.getState().selected)
        useExplorer.getState().select(null);
      else useExplorer.getState().releaseCamera();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [help, closeHelp, view]);

  return (
    <div className={`app-shell ${view === 'sky' ? 'sky-fullscreen-app' : ''}`}>
      <header className="topbar">
        <a
          className="brand"
          href="./"
          aria-label="Astroam 星际漫游首页"
        >
          <Orbit
            size={29}
            strokeWidth={1.4}
          />
          <span>ASTROAM</span>
          <span className="brand-divider" />
          <span className="brand-subtitle">星际漫游</span>
        </a>
        <div
          className="mode-tabs"
          aria-label="探索模式"
        >
          <button
            className={`mode-tab ${view === 'solar' ? 'current' : ''}`}
            aria-pressed={view === 'solar'}
            onClick={() => {
              setView('solar');
              setHelp(false);
            }}
          >
            <Orbit size={15} />
            <span>太阳系探索</span>
          </button>
          <button
            className={`mode-tab ${view === 'sky' ? 'current' : ''}`}
            aria-pressed={view === 'sky'}
            onClick={() => {
              setView('sky');
              setHelp(false);
            }}
          >
            <Sparkles size={14} />
            <span>真实星空</span>
          </button>
        </div>
        <button
          ref={helpTrigger}
          className="help-button"
          aria-label="操作指南"
          onClick={() => (help ? closeHelp() : setHelp(true))}
          aria-expanded={help}
          aria-controls={help ? 'operation-guide' : undefined}
        >
          <HelpCircle size={17} />
          <span>操作指南</span>
        </button>
      </header>
      <main
        className={view === 'solar' ? 'explorer' : 'sky-explorer'}
        aria-label={view === 'solar' ? '太阳系探索工作区' : '真实星空工作区'}
      >
        {view === 'solar' ? (
          <>
            <MeteorEffects />
            <div className="scene-container">
              <SceneBoundary>
                <Suspense
                  fallback={
                    <div className="scene-fallback">正在准备三维场景…</div>
                  }
                >
                  {snapshot && !error && (
                    <SolarScene
                      snapshot={snapshot}
                      paths={paths}
                    />
                  )}
                </Suspense>
              </SceneBoundary>
            </div>
            <div className="scene-intro">
              <span className="eyebrow mission-label">SOLAR SYSTEM / 01</span>
              <h1>从这里，望向宇宙。</h1>
              <p>以真实星历为引，沿时间探索太阳系。</p>
              <button
                className="intro-action"
                disabled={reducedMotion}
                title={
                  reducedMotion ? '系统已启用减少动态效果' : '播放装饰流星动画'
                }
                onClick={() => useExplorer.getState().triggerMeteor()}
              >
                <WandSparkles size={14} />
                <span>划过一颗流星</span>
              </button>
            </div>
            <BodyPicker />
            <BodyDetails snapshot={error ? null : snapshot} />
            <CameraStatus />
            <div
              className="scene-tools panel"
              aria-label="场景设置"
            >
              <button
                aria-pressed={orbits}
                aria-label="显示轨道"
                title="显示轨道"
                onClick={() => useExplorer.getState().toggleOrbits()}
              >
                <Orbit size={19} />
              </button>
              <button
                aria-pressed={labels}
                aria-label="显示名称"
                title="显示名称"
                onClick={() => useExplorer.getState().toggleLabels()}
              >
                <Eye size={19} />
              </button>
              <span />
              <button
                aria-pressed={meteors && !reducedMotion}
                aria-label="流星特效"
                title={
                  reducedMotion ? '系统已启用减少动态效果' : '流星特效（装饰）'
                }
                disabled={reducedMotion}
                onClick={() => useExplorer.getState().toggleMeteors()}
              >
                <WandSparkles size={19} />
              </button>
              <button
                aria-label="重置视角"
                title="重置视角"
                onClick={() => useExplorer.getState().resetCamera()}
              >
                <Crosshair size={19} />
              </button>
            </div>
            <div className="scene-notes">
              <Compass size={14} />
              <span>示意比例 · 天体大小与距离已调整</span>
              <span className="notes-secondary">
                轨道为启动时刻起的一周参考轨迹 · 星野与流星为装饰
              </span>
            </div>
            {!snapshot && !error && (
              <div
                className="status-banner"
                role="status"
              >
                正在计算太阳系位置…
              </div>
            )}
            {error && (
              <div
                className="status-banner error"
                role="alert"
              >
                <span>{error}</span>
                <button onClick={retry}>
                  <RotateCcw size={14} />
                  <span>重试计算</span>
                </button>
              </div>
            )}
          </>
        ) : (
          <Suspense
            fallback={
              <div
                role="status"
                className="sky-loading"
              >
                正在加载真实星表…
              </div>
            }
          >
            <SkyExplorer />
          </Suspense>
        )}
        {help && (
          <section
            id="operation-guide"
            className="help-panel panel"
            aria-label="操作指南"
          >
            <div className="section-heading">
              <span>开始你的探索</span>
              <button
                ref={helpClose}
                className="icon-button"
                aria-label="关闭操作指南"
                onClick={closeHelp}
              >
                <X size={17} />
              </button>
            </div>
            {view === 'sky' ? (
              <>
                <p>
                  选择星群、恒星或星系，查看档案和当地地平坐标。输入目标中文、英文、M
                  或 HR 编号可搜索。
                </p>
                <p>
                  默认全景观星：拖动360°环视，滚轮或双指改变视角；选择目录目标后聚焦转向。地平线下目标可切换全天星图查看，圆形星图总览也保留自由缩放。
                </p>
                <p>
                  星图内滚轮、触控板或双指捏合可自由缩放（1–8×），放大后拖拽平移。也可使用加减按钮；键盘
                  +／− 缩放、方向键平移、Home 恢复总览。图外正常滚动页面。
                </p>
                <p>
                  地图为仰视地平投影，北上、东左；中央是天顶。全天视图的虚线圈代表地平线。
                </p>
                <p>
                  默认使用武汉参考点。可以手动设置经纬度，也可主动请求设备定位，仅本地计算。下方时间控制与太阳系共享，显示设备时区，编辑使用
                  UTC。
                </p>
                <p className="muted">
                  星表位置不等于实际可见性；未计光污染、云层、日光、大气折射、地形及恒星自行。星座连线是导览示意，星系标记不表示真实尺寸。
                </p>
              </>
            ) : (
              <>
                <p>拖动旋转 · 滚轮缩放 · 右键拖动平移</p>
                <p>触控：单指旋转，双指缩放与平移。</p>
                <p>单击天体或左侧列表查看资料。点击空白取消选择。</p>
                <p>
                  双击天体或点击“聚焦天体”靠近观察；“跟随天体”保持目标居中，旋转和缩放仍可用，平移退出跟随。返回总览保留当前时间。
                </p>
                <p>
                  档案球体可以拖动旋转。流星是装饰动画，可通过魔棒图标关闭；减少动态效果时自动停用。
                </p>
                <p>
                  场景获得焦点后：方向键旋转，＋／－缩放，Home 重置，Esc
                  关闭详情。
                </p>
                <p>
                  选择速度后点击播放。修改日期会暂停；回到现在恢复实时 1 倍。
                </p>
                <p>
                  日期编辑使用
                  UTC，主时间按设备时区显示。后台暂停绘制与模拟推进，返回后实时模式重新读取系统时钟。
                </p>
                <p className="muted">
                  位置使用 Astronomy Engine；表面贴图来自 Solar System
                  Scope，并非实时影像。已完成 50 组 JPL Horizons
                  独立几何星历对照、80 组 ERFA
                  星空方向对照；详见项目验证报告，不代表实测望远镜指向精度。
                </p>
              </>
            )}
          </section>
        )}
      </main>
      {view === 'sky' ? (
        <details className="sky-time-expander panel">
          <summary>日期与倍率</summary>
          <TimeController />
        </details>
      ) : (
        <TimeController />
      )}
      <div className="app-footer">
        <span>ASTROAM / SOLAR EXPLORER</span>
        <a
          href="https://github.com/FluentHaze/Astroam"
          target="_blank"
          rel="noreferrer"
        >
          <span>开源项目 · GitHub</span>
          <ArrowUpRight size={12} />
        </a>
      </div>
    </div>
  );
}
