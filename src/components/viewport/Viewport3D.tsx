import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Eye, PanelRightOpen, Pause, Play, Wind } from 'lucide-react'
import { useSimulation } from '../../state/SimulationContext'
import { SCENARIOS } from '../../lib/physics'
import { useIsMobile } from '../../lib/useMediaQuery'
import { WindTurbineScene, type EnvironmentId } from './WindTurbineScene'
import CalloutPins from './CalloutPins'
import AutoTour from './AutoTour'
import SvgFallback from './SvgFallback'

const SPRING = { type: 'spring', stiffness: 380, damping: 32 } as const
const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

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

/** 底部情景切换条（S0–S4），桌面底部居中 / 移动端收进 Dock 内横向滑动 */
function ScenarioBar({ className = '' }: { className?: string }) {
  const { selectedTurbine, injectScenario } = useSimulation()
  return (
    <div
      className={`flex items-center gap-0.5 overflow-x-auto rounded-full p-1 no-scrollbar ${className}`}
    >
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
              className="relative h-1.5 w-1.5 shrink-0 rounded-full"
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
  )
}

export default function Viewport3D({
  drawerOpen = true,
  challengeRunning = false,
  onToggleDrawer,
}: {
  drawerOpen?: boolean
  challengeRunning?: boolean
  /** 移动端：拉起「数据 & AI」底部 Sheet 的回调（由 App 传入 MonitorDrawer 的 toggle） */
  onToggleDrawer?: () => void
}) {
  const isMobile = useIsMobile()
  const {
    viewMode,
    setViewMode,
    selectedTurbine,
    windSpeed,
    setWindSpeed,
    perspective,
    setPerspective,
    selectedPart,
    setSelectedPart,
    running,
    toggleRunning,
    injectScenario,
  } = useSimulation()

  const containerRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<WindTurbineScene | null>(null)
  const [webglOk, setWebglOk] = useState<boolean>(() => supportsWebGL())
  const [environment, setEnvironment] = useState<EnvironmentId>('offshore')

  // —— 移动端精简 Dock：环境/风速 Popover 外部点击关闭
  const [envPopOpen, setEnvPopOpen] = useState(false)
  const envPopRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!envPopOpen) return
    const onDown = (e: PointerEvent) => {
      if (!envPopRef.current?.contains(e.target as Node)) setEnvPopOpen(false)
    }
    window.addEventListener('pointerdown', onDown)
    return () => window.removeEventListener('pointerdown', onDown)
  }, [envPopOpen])

  // —— 移动端渐进引导胶囊（仅自由仿真模式 + localStorage 无记录时显示）
  // localStorage 写入时机：引导完成 / 用户点 × 关闭后写入，避免"展示前就锁死"
  const GUIDE_KEY = 'windlab:mobile-guide:v1'
  type GuideStep = 0 | 1 | 2 | 3 // 0=隐藏，1=故障, 2=透视, 3=闯关
  const [guideStep, setGuideStep] = useState<GuideStep>(() => {
    if (!isMobile || viewMode !== 'lab') return 0
    try {
      const flag = localStorage.getItem(GUIDE_KEY)
      return flag === 'done' || flag === 'skipped' ? 0 : 1
    } catch {
      return 0
    }
  })
  // 模式切换 / 桌面端强制隐藏
  useEffect(() => {
    if (!isMobile || viewMode !== 'lab') setGuideStep(0)
  }, [isMobile, viewMode])

  const closeGuide = (reason: 'done' | 'skipped') => {
    setGuideStep(0)
    try {
      localStorage.setItem(GUIDE_KEY, reason)
    } catch {
      /* ignore */
    }
  }

  // —— 引导 step 自动推进（监听关键动作的副作用，而不是在每个按钮里手动 setStep，保持单一入口）
  // Step 1 → 2：用户触发了非 normal 的故障（injectScenario 后 SimulationContext 更新 selectedTurbine.scenario）
  const lastScenarioRef = useRef(selectedTurbine.scenario)
  useEffect(() => {
    const prev = lastScenarioRef.current
    const curr = selectedTurbine.scenario
    lastScenarioRef.current = curr
    if (guideStep === 1 && curr !== 'S0' && curr !== prev) {
      setGuideStep(2)
    }
  }, [selectedTurbine.scenario, guideStep])
  // Step 2 → 3：用户打开了机舱透视
  const lastPerspectiveRef = useRef(perspective)
  useEffect(() => {
    const prev = lastPerspectiveRef.current
    lastPerspectiveRef.current = perspective
    if (guideStep === 2 && perspective && !prev) {
      setGuideStep(3)
    }
  }, [perspective, guideStep])

  // 创建场景（仅一次，StrictMode 下会重建，dispose 兜底）
  useEffect(() => {
    if (!containerRef.current || !webglOk) return
    let scene: WindTurbineScene | null = null
    try {
      scene = new WindTurbineScene(containerRef.current, {
        onPartClick: (p) => setSelectedPart(p),
        isMobile,
      })
      scene.setWindSpeed(windSpeed)
      scene.setScenario(selectedTurbine.scenario)
      scene.setPerspective(perspective)
      scene.setSelectedPart(selectedPart)
      // 移动端无右侧抽屉，相机不做居中微平衡，风机主体完整居中
      scene.setDrawerInset(!isMobile && drawerOpen ? DRAWER_INSET : 0)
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
  // 右侧抽屉展开/收起 → 相机居中微平衡（风机不被抽屉遮挡）；移动端不应用
  useEffect(() => {
    sceneRef.current?.setDrawerInset(!isMobile && drawerOpen ? DRAWER_INSET : 0)
  }, [drawerOpen, isMobile])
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

      {/* 移动端：精简 2 行轻浮岛（总高 ~108px，首屏中间 65% 纯净留给 3D 风机） */}
      <div
        className={`pointer-events-none absolute z-10 md:hidden ${
          challengeRunning ? 'bottom-[148px]' : 'bottom-[14px]'
        } left-3 right-3`}
      >
        {/* 渐进引导胶囊：10px gap 正上方（仅 lab 模式 + localStorage 未关闭时显示） */}
        <AnimatePresence>
          {guideStep > 0 && (
            <motion.button
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.22, ease: EASE }}
              whileTap={guideStep === 3 ? { scale: 0.97 } : undefined}
              onClick={() => {
                if (guideStep === 3) {
                  closeGuide('done')
                  setViewMode('challenge')
                }
              }}
              className="pointer-events-auto absolute -top-[44px] left-1/2 flex h-8 -translate-x-1/2 items-center gap-1.5 rounded-full bg-white/[0.08] px-3 text-[12px] font-medium text-zinc-100 backdrop-blur-md ring-1 ring-white/[0.12] shadow-lg"
            >
              {guideStep === 1 && <span>① 点下方「过热」试试触发故障</span>}
              {guideStep === 2 && <span>② 点「机舱透视」查看内部异常</span>}
              {guideStep === 3 && <span>③ 点我去「故障闯关」独立排查 →</span>}
              {/* 关闭按钮 × */}
              <span
                role="button"
                aria-label="关闭引导"
                onClick={(e) => {
                  e.stopPropagation()
                  closeGuide('skipped')
                }}
                className="ml-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[14px] leading-none text-zinc-400 hover:text-zinc-100"
              >
                ×
              </span>
            </motion.button>
          )}
        </AnimatePresence>

        <div className="island pointer-events-auto rounded-2xl p-2">
          {/* 第1行：5 颗等宽故障胶囊（短中文标签，12px，替代晦涩 S0–S4） */}
          <div className="flex items-center gap-1">
            {SCENARIOS.map((s, i) => {
              const active = selectedTurbine.scenario === s.id
              const SHORT = ['正常', '过热', '结冰', '偏航', '变流'] as const
              // 渐进引导 Step 1：给「过热」胶囊加琥珀色呼吸光环
              const guideRing = guideStep === 1 && i === 1 ? 'ring-2 ring-amber-400/70 animate-pulse' : ''
              return (
                <motion.button
                  key={s.id}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => injectScenario(s.id)}
                  title={`${s.label}`}
                  className={`relative flex flex-1 shrink-0 items-center justify-center gap-1 rounded-full py-1.5 text-[12px] font-medium transition-colors ${
                    active
                      ? 'bg-white/[0.12] text-zinc-50 ring-1 ring-white/[0.18]'
                      : 'text-zinc-400 hover:text-zinc-200'
                  } ${guideRing}`}
                >
                  {active && (
                    <motion.span
                      layoutId="scenario-pill-mobile"
                      transition={SPRING}
                      className="absolute inset-0 rounded-full bg-white/[0.10] ring-1 ring-white/[0.14]"
                    />
                  )}
                  <span
                    className="relative h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  <span className="relative whitespace-nowrap">{SHORT[i]}</span>
                </motion.button>
              )
            })}
          </div>

          {/* 第2行：3 颗高频主按钮（机舱透视 / 环境&风速 Popover / 数据&AI 主按钮） */}
          <div className="mt-1.5 flex items-center gap-2">
            {/* 左：机舱透视（一键开关高亮 + 自动聚焦机舱内部） */}
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={togglePerspective}
              // 渐进引导 Step 2：给「机舱透视」按钮加呼吸光环
              className={`flex flex-1 items-center justify-center gap-1 rounded-xl py-2 text-[12px] font-medium transition-colors ${
                perspective
                  ? 'bg-white/[0.12] text-zinc-50 ring-1 ring-white/[0.18]'
                  : 'bg-white/[0.04] text-zinc-300 hover:text-zinc-100'
              } ${guideStep === 2 ? 'ring-2 ring-amber-400/70 animate-pulse' : ''}`}
            >
              <Eye className="h-3.5 w-3.5" />
              机舱透视
            </motion.button>

            {/* 中：环境 / 风速 Popover（向上弹出，收纳低频操作） */}
            <div ref={envPopRef} className="relative">
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={() => setEnvPopOpen((v) => !v)}
                className={`flex h-[38px] w-[68px] items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors ${
                  envPopOpen
                    ? 'bg-white/[0.12] text-zinc-50 ring-1 ring-white/[0.18]'
                    : 'bg-white/[0.04] text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <Wind className="h-3.5 w-3.5" />
                <span className="font-mono tabular-nums">{windSpeed.toFixed(0)}</span>
              </motion.button>

              <AnimatePresence>
                {envPopOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 12, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.97 }}
                    transition={{ duration: 0.18, ease: EASE }}
                    className="island absolute bottom-[calc(100%+44px)] right-0 z-50 w-[220px] rounded-2xl p-2"
                  >
                    {/* 环境 3 选 1（layoutId 弹簧滑块） */}
                    <div className="flex items-center gap-0.5 rounded-full bg-white/[0.04] p-0.5 ring-1 ring-white/[0.06]">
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
                                layoutId="env-pill-mobile"
                                transition={SPRING}
                                className="absolute inset-0 rounded-full bg-white/[0.10] ring-1 ring-white/[0.14]"
                              />
                            )}
                            <span
                              className={`relative transition-colors ${
                                active ? 'text-zinc-50' : 'text-zinc-400'
                              }`}
                            >
                              {env.label}
                            </span>
                          </motion.button>
                        )
                      })}
                    </div>

                    {/* 风速滑块 + 实时数值 */}
                    <div className="mt-2 px-0.5">
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-[10px] text-zinc-500">风速</span>
                        <span className="font-mono text-[11px] tabular-nums text-zinc-100">
                          {windSpeed.toFixed(1)}
                          <span className="text-zinc-500"> m/s</span>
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

                    {/* 低频操作：聚焦机舱 / 视角重置 / 暂停 */}
                    <div className="mt-2 flex items-center gap-1">
                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        onClick={() => {
                          sceneRef.current?.focusNacelle(perspective)
                          setEnvPopOpen(false)
                        }}
                        className="flex-1 rounded-lg bg-white/[0.04] py-1 text-[10.5px] font-medium text-zinc-400 transition-colors hover:text-zinc-100"
                      >
                        聚焦
                      </motion.button>
                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        onClick={() => {
                          sceneRef.current?.resetCamera()
                          setEnvPopOpen(false)
                        }}
                        className="flex-1 rounded-lg bg-white/[0.04] py-1 text-[10.5px] font-medium text-zinc-400 transition-colors hover:text-zinc-100"
                      >
                        重置
                      </motion.button>
                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        onClick={() => {
                          toggleRunning()
                          setEnvPopOpen(false)
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/[0.04] text-zinc-400 transition-colors hover:text-zinc-100"
                      >
                        {running ? (
                          <Pause className="h-3 w-3" />
                        ) : (
                          <Play className="h-3 w-3" />
                        )}
                      </motion.button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* 右：数据 & AI 白色高对比主按钮，拉起底部 Sheet 查看 KPI / 曲线 / AI 导师 */}
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => onToggleDrawer?.()}
              className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-zinc-100 py-2 text-[12px] font-semibold text-zinc-900 shadow-sm"
            >
              <PanelRightOpen className="h-3.5 w-3.5" />
              数据 &amp; AI
            </motion.button>
          </div>
        </div>
      </div>

      {/* 左下：桌面端 3D 控制微浮岛（移动端由下方精简 2 行 Dock 接管） */}
      <div
        className={`pointer-events-none absolute left-4 z-10 hidden md:block md:bottom-4 ${
          drawerOpen ? 'right-[388px]' : 'right-4'
        }`}
      >
        <div className="island pointer-events-auto w-[272px] rounded-2xl p-2.5 max-md:w-auto">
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

          {/* 移动端：S0–S4 故障切换收进 Dock，横向滑动可触达；桌面端由底部居中条承载 */}
          <div className="mt-2.5 md:hidden">
            <ScenarioBar className="bg-white/[0.04] ring-1 ring-white/[0.06]" />
          </div>
        </div>
      </div>

      {/* 底部居中：悬浮情景控制条（仅桌面端；移动端收进 Dock，闯关模式导引条由 ChallengeView 覆盖） */}
      <div
        className={`pointer-events-none absolute bottom-4 left-[272px] z-10 hidden justify-center md:flex ${
          drawerOpen ? 'right-[388px]' : 'right-4'
        }`}
      >
        <ScenarioBar className="island pointer-events-auto max-w-full" />
      </div>

      {!webglOk && (
        <div className="pointer-events-none absolute left-1/2 top-16 z-10 -translate-x-1/2 rounded-full bg-amber-400/10 px-3 py-1 text-[10.5px] text-amber-400 ring-1 ring-amber-400/30">
          当前环境不支持 WebGL，已降级为 2D 动态视图
        </div>
      )}
    </div>
  )
}
