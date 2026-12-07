import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Pause, Play, Wind } from 'lucide-react'
import { useSimulation } from '../../state/SimulationContext'
import { SCENARIOS } from '../../lib/physics'
import { WindTurbineScene, type EnvironmentId } from './WindTurbineScene'
import CalloutPins from './CalloutPins'
import AutoTour from './AutoTour'
import SvgFallback from './SvgFallback'

const SPRING = { type: 'spring', stiffness: 380, damping: 32 } as const

/** 右侧监测抽屉占位宽度（360px 抽屉 + 16px 边距），用于 3D 相机居中微平衡 */
const DRAWER_INSET = 376

/** 三环境胶囊（紧凑 3 选 1，layoutId 弹簧滑块） */
const ENVIRONMENTS: { id: EnvironmentId; label: string }[] = [
  { id: 'offshore', label: '海上' },
  { id: 'desert', label: '戈壁' },
  { id: 'grassland', label: '草原' },
]

function supportsWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

export default function Viewport3D({ drawerOpen = true }: { drawerOpen?: boolean }) {
  const {
    selectedTurbine,
    windSpeed,
    setWindSpeed,
    perspective,
    setPerspective,
    selectedPart,
    setSelectedPart,
    injectScenario,
    running,
    toggleRunning,
  } = useSimulation()

  const containerRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<WindTurbineScene | null>(null)
  const [webglOk, setWebglOk] = useState<boolean>(() => supportsWebGL())
  const [environment, setEnvironment] = useState<EnvironmentId>('offshore')

  // 创建场景（仅一次，StrictMode 下会重建，dispose 兜底）
  useEffect(() => {
    if (!containerRef.current || !webglOk) return
    let scene: WindTurbineScene | null = null
    try {
      scene = new WindTurbineScene(containerRef.current, {
        onPartClick: (p) => setSelectedPart(p),
      })
      scene.setWindSpeed(windSpeed)
      scene.setScenario(selectedTurbine.scenario)
      scene.setPerspective(perspective)
      scene.setSelectedPart(selectedPart)
      scene.setDrawerInset(drawerOpen ? DRAWER_INSET : 0)
      sceneRef.current = scene
    } catch (err) {
      console.warn('[WindLab] WebGL 初始化失败，降级为 2D SVG：', err)
      setWebglOk(false)
    }
    return () => {
      scene?.dispose()
      sceneRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglOk])

  // 属性同步
  useEffect(() => {
    sceneRef.current?.setWindSpeed(windSpeed)
  }, [windSpeed])
  useEffect(() => {
    sceneRef.current?.setScenario(selectedTurbine.scenario)
  }, [selectedTurbine.scenario])
  useEffect(() => {
    sceneRef.current?.setPerspective(perspective)
  }, [perspective])
  useEffect(() => {
    sceneRef.current?.setSelectedPart(selectedPart)
    // 点击部件 → 相机丝滑推近至该部件特写
    if (selectedPart) sceneRef.current?.focusPart(selectedPart)
  }, [selectedPart])
  // 右侧抽屉展开/收起 → 相机居中微平衡（风机不被抽屉遮挡）
  useEffect(() => {
    sceneRef.current?.setDrawerInset(drawerOpen ? DRAWER_INSET : 0)
  }, [drawerOpen])
  // 环境切换（海上 / 戈壁 / 草原）：光照、雾、天空与基座平滑过渡，不重建 WebGL 上下文
  useEffect(() => {
    sceneRef.current?.setEnvironment(environment)
  }, [environment])

  /** 机舱透视联动：开启自动飞入机舱特写（内部），关闭平滑拉回全景 */
  const togglePerspective = () => {
    const next = !perspective
    setPerspective(next)
    if (next) sceneRef.current?.focusNacelle(true)
    else sceneRef.current?.resetCamera()
  }

  return (
    <div className="stage-atmosphere absolute inset-0 overflow-hidden">
      {/* 3D / 2D 主体：全屏铺底 */}
      {webglOk ? (
        <div ref={containerRef} className="absolute inset-0" />
      ) : (
        <SvgFallback
          windSpeed={windSpeed}
          scenario={selectedTurbine.scenario}
          perspective={perspective}
          selectedPart={selectedPart}
          onPartClick={setSelectedPart}
        />
      )}

      {/* 透视悬浮部件标签（仅机舱透视 / 聚焦机舱后淡入） */}
      {webglOk && <CalloutPins sceneRef={sceneRef} />}

      {/* 10 秒自动导览（进度提示条 + 随时退出） */}
      <AutoTour sceneRef={sceneRef} onEnvironment={setEnvironment} />

      {/* 左下：3D 控制微浮岛 */}
      <div className="pointer-events-none absolute bottom-4 left-4 z-10">
        <div className="island pointer-events-auto w-[272px] rounded-2xl p-2.5">
          <div className="flex items-center gap-1">
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={togglePerspective}
              title="机舱透视：开启后自动推近机舱特写"
              className={`flex flex-1 items-center justify-center rounded-xl px-1.5 py-1.5 text-[11px] font-medium transition-colors ${
                perspective
                  ? 'bg-white/[0.12] text-zinc-50 ring-1 ring-white/[0.18]'
                  : 'bg-white/[0.04] text-zinc-400 hover:text-zinc-100'
              }`}
            >
              机舱透视
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => sceneRef.current?.focusNacelle(perspective)}
              title="聚焦机舱：镜头推近至机舱黄金特写（透视开启时看内部，否则看外观）"
              className="flex flex-1 items-center justify-center rounded-xl bg-white/[0.04] px-1.5 py-1.5 text-[11px] font-medium text-zinc-400 transition-colors hover:text-zinc-100"
            >
              聚焦机舱
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => sceneRef.current?.resetCamera()}
              title="视角重置：平滑拉回居中全景"
              className="flex flex-1 items-center justify-center rounded-xl bg-white/[0.04] px-1.5 py-1.5 text-[11px] font-medium text-zinc-400 transition-colors hover:text-zinc-100"
            >
              视角重置
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={toggleRunning}
              title={running ? '暂停仿真' : '运行仿真'}
              aria-label={running ? '暂停仿真' : '运行仿真'}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white/[0.04] text-zinc-300 transition-colors hover:text-zinc-50"
            >
              {running ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
            </motion.button>
          </div>

          {/* 环境 3 选 1 胶囊（layoutId 弹簧滑块） */}
          <div className="mt-2 flex items-center gap-0.5 rounded-full bg-white/[0.04] p-0.5 ring-1 ring-white/[0.06]">
            {ENVIRONMENTS.map((env) => {
              const active = environment === env.id
              return (
                <motion.button
                  key={env.id}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setEnvironment(env.id)}
                  className="relative flex-1 rounded-full py-1 text-[11px] font-medium"
                >
                  {active && (
                    <motion.span
                      layoutId="env-pill"
                      transition={SPRING}
                      className="absolute inset-0 rounded-full bg-white/[0.10] ring-1 ring-white/[0.14]"
                    />
                  )}
                  <span
                    className={`relative transition-colors ${
                      active ? 'text-zinc-50' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {env.label}
                  </span>
                </motion.button>
              )
            })}
          </div>

          <div className="mt-2.5 px-0.5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="flex items-center gap-1 text-[10.5px] text-zinc-500">
                <Wind className="h-3 w-3" /> 风速
              </span>
              <span className="font-mono text-[11.5px] tabular-nums text-zinc-100">
                {windSpeed.toFixed(1)}
                <span className="text-[9.5px] text-zinc-500"> m/s</span>
              </span>
            </div>
            <input
              type="range"
              min={3}
              max={22}
              step={0.5}
              value={windSpeed}
              onChange={(e) => setWindSpeed(parseFloat(e.target.value))}
              className="obsidian-range w-full cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* 底部居中：悬浮情景控制条（闯关模式导引条改由 ChallengeView 提供） */}
      <div
        className={`pointer-events-none absolute bottom-4 left-[272px] z-10 flex justify-center ${
          drawerOpen ? 'right-[388px]' : 'right-4'
        }`}
      >
        <div className="island pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full p-1">
          {SCENARIOS.map((s) => {
            const active = selectedTurbine.scenario === s.id
            return (
              <motion.button
                key={s.id}
                whileTap={{ scale: 0.97 }}
                onClick={() => injectScenario(s.id)}
                title={`${s.label}（作用于 ${selectedTurbine.id}）`}
                className="relative flex shrink-0 items-center gap-1 rounded-full px-1.5 py-1.5 text-[11px] font-medium xl:gap-1.5 xl:px-3 xl:text-[11.5px]"
              >
                {active && (
                  <motion.span
                    layoutId="scenario-pill"
                    transition={SPRING}
                    className="absolute inset-0 rounded-full bg-white/[0.10] ring-1 ring-white/[0.14]"
                  />
                )}
                <span
                  className="relative h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: s.color }}
                />
                <span
                  className={`relative whitespace-nowrap transition-colors ${
                    active ? 'text-zinc-50' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {/* ≥1024px 始终显示简洁中文名称，仅更窄时才缩写为编号 */}
                  <span className="hidden lg:inline">{s.short.replace(/^S\d\s*/, '')}</span>
                  <span className="lg:hidden">{s.id}</span>
                </span>
              </motion.button>
            )
          })}
        </div>
      </div>

      {!webglOk && (
        <div className="pointer-events-none absolute left-1/2 top-16 z-10 -translate-x-1/2 rounded-full bg-amber-400/10 px-3 py-1 text-[10.5px] text-amber-400 ring-1 ring-amber-400/30">
          当前环境不支持 WebGL，已降级为 2D 动态视图
        </div>
      )}
    </div>
  )
}
