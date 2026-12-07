import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { useSimulation } from '../../state/SimulationContext'
import { markGuideDismissed } from '../../lib/guide'

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

const STEPS = [
  '点击底部任意故障（如「齿轮箱过热」），观察曲线与告警联动',
  '点击左下角「机舱透视」，自动聚焦查看内部故障与悬浮标注',
  '点击顶部「故障闯关」，体验苏格拉底 AI 导师独立排查',
]

/**
 * 首次进入的「3 步交互式极速指引」：
 * 用户真实触发对应操作后自动打勾，全部完成后提示并在 3 秒后淡出。
 * 仅统计挂载之后发生的真实操作变化，重新唤起时步骤从零开始。
 */
export default function QuickGuide({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const { injectCount, perspective, viewMode } = useSimulation()
  const [done, setDone] = useState<[boolean, boolean, boolean]>([
    false,
    false,
    false,
  ])
  /** 全部真实操作已完成（派生状态，避免在 effect 中同步 setState） */
  const finished = open && done.every(Boolean)
  /** 特写视角：自动微缩为 1 行极简胶囊，避免遮挡机舱部件标注 */
  const collapsed = open && perspective

  // 记录挂载时的基线，只把「之后发生的真实操作」计为完成
  const injectBase = useRef(injectCount)
  const perspectivePrev = useRef(perspective)
  const viewPrev = useRef(viewMode)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  // Step 1：真实注入故障情景
  useEffect(() => {
    if (injectCount > injectBase.current) {
      setDone((d) => (d[0] ? d : [true, d[1], d[2]]))
    }
    injectBase.current = injectCount
  }, [injectCount])
  // Step 2：真实开启机舱透视
  useEffect(() => {
    if (perspective && !perspectivePrev.current) {
      setDone((d) => (d[1] ? d : [d[0], true, d[2]]))
    }
    perspectivePrev.current = perspective
  }, [perspective])
  // Step 3：真实进入故障闯关
  useEffect(() => {
    if (viewMode === 'challenge' && viewPrev.current !== 'challenge') {
      setDone((d) => (d[2] ? d : [d[0], d[1], true]))
    }
    viewPrev.current = viewMode
  }, [viewMode])

  // 全部完成 → 写入 localStorage 并在 3 秒后淡出（用 ref 持有回调，避免 1Hz 重渲染重置定时器）
  useEffect(() => {
    if (!finished) return
    markGuideDismissed()
    const timer = window.setTimeout(() => onCloseRef.current(), 3000)
    return () => window.clearTimeout(timer)
  }, [finished])

  const skip = () => {
    markGuideDismissed()
    onClose()
  }

  return (
    <AnimatePresence>
      {open &&
        (collapsed ? (
          // —— 特写视角：1 行极简胶囊，避免遮挡机舱标注
          <motion.button
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: EASE }}
            onClick={skip}
            className="island pointer-events-auto flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] text-zinc-400 transition-colors hover:text-zinc-100"
            title="点击展开完整快速指引"
          >
            <span className="text-zinc-400">上手进度</span>
            <span className="font-mono tabular-nums text-zinc-200">
              {done.filter(Boolean).length}/3
            </span>
            <span className="text-zinc-600">· 展开</span>
          </motion.button>
        ) : (
          // —— 全景视角：完整 3 步任务卡
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="island pointer-events-auto w-[212px] rounded-2xl p-2.5"
          >
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-medium text-zinc-300">
                快速上手 · 3 步体验
              </span>
              <button
                onClick={skip}
                className="rounded-full px-1.5 py-0.5 text-[10.5px] text-zinc-500 transition-colors hover:bg-white/[0.06] hover:text-zinc-200"
              >
                跳过
              </button>
            </div>

            <ol className="mt-1.5 space-y-1">
              {STEPS.map((text, i) => {
                const isDone = done[i]
                const isNext = !isDone && done.slice(0, i).every(Boolean)
                return (
                  <li
                    key={text}
                    className={`flex items-start gap-2 rounded-xl px-2 py-1.5 transition-colors ${
                      isNext
                        ? 'bg-white/[0.06] ring-1 ring-white/[0.12]'
                        : isDone
                          ? 'opacity-60'
                          : ''
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold transition-colors ${
                        isDone
                          ? 'bg-emerald-400/20 text-emerald-400 ring-1 ring-emerald-400/40'
                          : isNext
                            ? 'bg-white/[0.14] text-zinc-100'
                            : 'bg-white/[0.08] text-zinc-500'
                      }`}
                    >
                      {isDone ? <Check className="h-2.5 w-2.5" /> : i + 1}
                    </span>
                    <span
                      className={`text-[11px] leading-snug ${
                        isDone ? 'text-zinc-500' : 'text-zinc-300'
                      }`}
                    >
                      {text}
                    </span>
                  </li>
                )
              })}
            </ol>

            {finished && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.26, ease: EASE }}
                className="mt-1.5 flex items-center gap-1.5 rounded-xl bg-emerald-400/10 px-2 py-1.5 text-[11px] text-emerald-400 ring-1 ring-emerald-400/25"
              >
                <Check className="h-3 w-3 shrink-0" />
                已完成核心体验
              </motion.div>
            )}
          </motion.div>
        ))}
    </AnimatePresence>
  )
}
