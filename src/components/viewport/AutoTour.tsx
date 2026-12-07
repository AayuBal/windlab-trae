// ===== 风语 WindLab · 「10 秒自动导览」高光演示模式 =====
// 自动编排：海上全景注入故障 → 机舱透视推近 → 拉回全景切换三环境 → 交还自由探索。
// 用户任意手动点击 / 按键立即中止导览（保留当前状态，不做强制回滚）。

import { useEffect, useRef, useState, type RefObject } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { useSimulation } from '../../state/SimulationContext'
import { useTour } from '../../state/TourContext'
import type { ScenarioId } from '../../types'
import type { EnvironmentId, WindTurbineScene } from './WindTurbineScene'

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]
const TOUR_MS = 10000
/** 导览结束后「已完成」轻提示的停留时长 */
const DONE_MS = 2600

const STAGES = [
  '海上全景 · 注入「齿轮箱过热」',
  '机舱透视 · 聚焦内部故障与悬浮标注',
  '拉回全景 · 切换戈壁风场光影',
  '切换高原草地光影',
  '回到海上风场',
  '导览完成 · 已交还自由探索',
]

type Phase = 'idle' | 'running' | 'done'

export default function AutoTour({
  sceneRef,
  onEnvironment,
}: {
  sceneRef: RefObject<WindTurbineScene | null>
  onEnvironment: (env: EnvironmentId) => void
}) {
  const { active, stop } = useTour()
  const { injectScenario, setPerspective, selectedTurbine } = useSimulation()
  const [phase, setPhase] = useState<Phase>('idle')
  const [stage, setStage] = useState(STAGES[0])
  const barRef = useRef<HTMLSpanElement>(null)

  // 最新回调 / 状态用 ref 持有，避免时间轴因 1Hz 仿真重渲染被重置
  const injectRef = useRef(injectScenario)
  const perspRef = useRef(setPerspective)
  const envRef = useRef(onEnvironment)
  const stopRef = useRef(stop)
  const scenarioRef = useRef<ScenarioId>(selectedTurbine.scenario)
  injectRef.current = injectScenario
  perspRef.current = setPerspective
  envRef.current = onEnvironment
  stopRef.current = stop
  scenarioRef.current = selectedTurbine.scenario

  // 导览时间轴
  useEffect(() => {
    if (!active) return
    const prevScenario = scenarioRef.current
    const timers: number[] = []
    const at = (ms: number, fn: () => void) => {
      timers.push(window.setTimeout(fn, ms))
    }

    // 0~3s：海上全景 → 注入齿轮箱过热（曲线飙升变红）
    setPhase('running')
    setStage(STAGES[0])
    envRef.current('offshore')
    perspRef.current(false)
    sceneRef.current?.resetCamera()
    injectRef.current('S1')

    // 3~6s：机舱透视 + 丝滑推近（热浪粒子 + 悬浮实时标注）
    at(3000, () => {
      perspRef.current(true)
      sceneRef.current?.focusNacelle(true)
      setStage(STAGES[1])
    })

    // 6~9s：拉回全景并依次切换戈壁 → 草原 → 海上
    at(6000, () => {
      perspRef.current(false)
      sceneRef.current?.resetCamera()
      envRef.current('desert')
      setStage(STAGES[2])
    })
    at(7000, () => {
      envRef.current('grassland')
      setStage(STAGES[3])
    })
    at(8000, () => {
      envRef.current('offshore')
      setStage(STAGES[4])
    })

    // 9~10s：恢复导览前情景，提示完成并交还控制权
    at(9000, () => {
      injectRef.current(prevScenario === 'S1' ? 'S0' : prevScenario)
      setStage(STAGES[5])
    })
    at(TOUR_MS, () => {
      stopRef.current()
      setPhase('done')
    })

    // 进度条（直接写 DOM，避免每帧重渲染）
    const t0 = performance.now()
    let raf = 0
    const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / TOUR_MS)
      if (barRef.current) barRef.current.style.width = `${(k * 100).toFixed(1)}%`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    return () => {
      timers.forEach((t) => window.clearTimeout(t))
      cancelAnimationFrame(raf)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  // 用户任意手动点击 / 按键 → 立即中止导览
  useEffect(() => {
    if (!active) return
    const abort = () => stopRef.current()
    window.addEventListener('pointerdown', abort, true)
    window.addEventListener('keydown', abort, true)
    return () => {
      window.removeEventListener('pointerdown', abort, true)
      window.removeEventListener('keydown', abort, true)
    }
  }, [active])

  // 被用户中止（非自然结束）→ 立即收起提示条
  useEffect(() => {
    if (!active && phase === 'running') setPhase('idle')
  }, [active, phase])

  // 自然结束 → 轻提示停留片刻后自动收起
  useEffect(() => {
    if (phase !== 'done') return
    const timer = window.setTimeout(() => setPhase('idle'), DONE_MS)
    return () => window.clearTimeout(timer)
  }, [phase])

  return (
    <AnimatePresence>
      {phase !== 'idle' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[68px] z-20 flex justify-center">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.26, ease: EASE }}
            className="island pointer-events-auto flex items-center gap-3 rounded-full py-1.5 pl-4 pr-2"
          >
            <span className="whitespace-nowrap text-[11.5px] text-zinc-200">
              {stage}
            </span>
            <span className="h-1 w-28 overflow-hidden rounded-full bg-white/[0.10]">
              <span
                ref={barRef}
                className="block h-full w-0 rounded-full bg-white/80"
              />
            </span>
            {phase === 'running' ? (
              <button
                onClick={stop}
                className="flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] text-zinc-300 transition-colors hover:bg-white/[0.12] hover:text-zinc-50"
              >
                <X className="h-3 w-3" />
                随时退出导览
              </button>
            ) : (
              <span className="px-2 text-[11px] text-zinc-500">自由探索</span>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
