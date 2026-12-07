import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Send, X } from 'lucide-react'
import { useSimulation } from '../../state/SimulationContext'
import { useChallenge } from '../../state/ChallengeContext'
import {
  MEASURE_OPTIONS,
  PART_OPTIONS,
  ROOT_CAUSE_OPTIONS,
  type MeasureId,
  type RootCauseId,
} from '../../lib/diagnosis'
import type { PartId } from '../../types'

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]
const SPRING = { type: 'spring', stiffness: 380, damping: 32 } as const

interface OptionCard {
  id: string
  label: string
  desc: string
}

function OptionGrid({
  options,
  selected,
  onSelect,
}: {
  options: OptionCard[]
  selected: string | null
  onSelect: (id: string) => void
}) {
  // 移动端单列自适应高度（彻底解决文字截断）；≥768px 恢复 4 / 5 列网格
  const cols = options.length <= 4 ? 'grid-cols-1 md:grid-cols-4' : 'grid-cols-1 md:grid-cols-5'
  return (
    <div className={`grid ${cols} gap-2`}>
      {options.map((o) => {
        const active = selected === o.id
        return (
          <motion.button
            key={o.id}
            whileTap={{ scale: 0.96 }}
            onClick={() => onSelect(o.id)}
            className={`flex min-h-[64px] flex-col items-start rounded-xl px-3 py-2 text-left transition-all md:h-[84px] ${
              active
                ? 'bg-white/[0.11] ring-1 ring-white/[0.26] shadow-[0_0_0_1px_rgba(255,255,255,0.08)_inset]'
                : 'bg-white/[0.035] ring-1 ring-white/[0.07] hover:bg-white/[0.06] hover:ring-white/[0.14]'
            }`}
          >
            <span
              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                active ? 'border-zinc-100 bg-zinc-100 text-zinc-900' : 'border-zinc-600'
              }`}
            >
              {active && <Check className="h-2.5 w-2.5 stroke-[3]" />}
            </span>
            <span
              className={`mt-1.5 line-clamp-2 text-[11.5px] font-semibold leading-tight ${
                active ? 'text-zinc-50' : 'text-zinc-200'
              }`}
            >
              {o.label}
            </span>
            <span className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-zinc-500">
              {o.desc}
            </span>
          </motion.button>
        )
      })}
    </div>
  )
}

export default function DiagnosisModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const { selectedTurbine } = useSimulation()
  const { challengeCase, answers, updateAnswers, submitChallenge, liveElapsedSec, phase } =
    useChallenge()

  const filled = [answers.part, answers.root, answers.measure].filter(Boolean).length
  const ready = filled === 3

  // 滚动穿透控制
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  // ESC 关闭
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  // 已提交（phase submitted）时自动关闭——让 ResultModal 接管
  useEffect(() => {
    if (phase === 'submitted' && open) onClose()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  const p = selectedTurbine.latest
  const efficiency = p && p.theoreticalPower > 0 ? p.actualPower / p.theoreticalPower : 1
  const turbineId = challengeCase?.turbineId ?? selectedTurbine.id

  const handleSubmit = () => {
    if (!ready) return
    submitChallenge()
  }

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8 max-md:px-3 max-md:py-6"
          onClick={onClose}
        >
          {/* 半透明暗色遮罩——不遮死背景，3D 仍可见 */}
          <div className="absolute inset-0 bg-zinc-950/55 backdrop-blur-sm" />

          <motion.div
            key="modal-card"
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.3, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            className="island relative flex w-[580px] max-w-full flex-col overflow-hidden rounded-3xl p-5 max-md:max-h-[90dvh] max-md:w-[calc(100vw-24px)] max-md:p-4"
          >
            {/* 头部：机组 + 计时 + 关闭（吸顶，不随内容滚动） */}
            <div className="flex shrink-0 items-center gap-2">
              <div className="flex items-baseline gap-2">
                <span className="text-[13px] font-semibold text-zinc-50">
                  诊断工单 · {turbineId}
                </span>
                <span className="font-mono text-[11px] text-zinc-500">
                  闯关用时{' '}
                  <span className="tabular-nums text-amber-400">{liveElapsedSec}s</span>
                </span>
              </div>
              <button
                onClick={onClose}
                aria-label="关闭诊断工单"
                title="关闭后已选项目保留，可随时重新打开"
                className="ml-auto flex h-7 w-7 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-white/[0.08] hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 中部可滚动区：遥测 + 三步选择（移动端内部滚动，头部/底部固定） */}
            <div className="flex-1 min-h-0 max-md:overflow-y-auto max-md:overscroll-contain">
              {/* 实时遥测速览 */}
              <div className="mt-3 grid grid-cols-4 gap-2 max-md:gap-1.5">
              {[
                {
                  label: '风速',
                  value: p ? `${p.windSpeed.toFixed(1)}` : '--',
                  unit: 'm/s',
                },
                {
                  label: '功率效率',
                  value: p ? `${(efficiency * 100).toFixed(1)}` : '--',
                  unit: '%',
                  warn: efficiency < 0.9,
                },
                {
                  label: '齿轮箱油温',
                  value: p ? `${p.gearboxTemp.toFixed(1)}` : '--',
                  unit: '°C',
                  warn: !!p && p.gearboxTemp > 75,
                },
                {
                  label: '主轴振动',
                  value: p ? `${p.vibration.toFixed(2)}` : '--',
                  unit: 'mm/s',
                  warn: !!p && p.vibration > 4,
                },
              ].map((r) => (
                <div
                  key={r.label}
                  className="rounded-xl bg-white/[0.03] px-2.5 py-1.5 ring-1 ring-white/[0.06]"
                >
                  <div className="text-[10px] text-zinc-500">{r.label}</div>
                  <div
                    className={`mt-0.5 font-mono tabular-nums text-[14px] font-semibold leading-tight ${
                      r.warn ? 'text-amber-300' : 'text-zinc-100'
                    }`}
                  >
                    {r.value}
                    <span className="ml-0.5 text-[10px] font-normal text-zinc-500">
                      {r.unit}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* 三步工单 */}
            <div className="mt-4 space-y-4">
              {/* Step 1 — 30 分 */}
              <div>
                <div className="mb-2 flex items-center gap-2">
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/[0.09] text-[10px] font-semibold text-zinc-200">
                    1
                  </span>
                  <span className="text-[12px] font-medium text-zinc-100">
                    选择异常核心部件
                  </span>
                  <span className="ml-auto font-mono text-[10px] text-zinc-500">30 分</span>
                </div>
                <OptionGrid
                  options={PART_OPTIONS}
                  selected={answers.part}
                  onSelect={(id) => updateAnswers({ part: id as PartId })}
                />
              </div>

              {/* Step 2 — 40 分 */}
              <div>
                <div className="mb-2 flex items-center gap-2">
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/[0.09] text-[10px] font-semibold text-zinc-200">
                    2
                  </span>
                  <span className="text-[12px] font-medium text-zinc-100">
                    判断故障根因类型
                  </span>
                  <span className="ml-auto font-mono text-[10px] text-zinc-500">40 分</span>
                </div>
                <OptionGrid
                  options={ROOT_CAUSE_OPTIONS}
                  selected={answers.root}
                  onSelect={(id) => updateAnswers({ root: id as RootCauseId })}
                />
              </div>

              {/* Step 3 — 30 分 */}
              <div>
                <div className="mb-2 flex items-center gap-2">
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/[0.09] text-[10px] font-semibold text-zinc-200">
                    3
                  </span>
                  <span className="text-[12px] font-medium text-zinc-100">
                    选择首要处置措施
                  </span>
                  <span className="ml-auto font-mono text-[10px] text-zinc-500">30 分</span>
                </div>
                <OptionGrid
                  options={MEASURE_OPTIONS}
                  selected={answers.measure}
                  onSelect={(id) => updateAnswers({ measure: id as MeasureId })}
                />
              </div>
            </div>
            </div>

            {/* 底部：进度 + 提交（吸底，不随内容滚动） */}
            <div className="shrink-0">
              {/* 提交栏 */}
              <div className="mt-4 flex items-center gap-2 rounded-2xl bg-white/[0.03] px-3 py-2.5 ring-1 ring-white/[0.06]">
              <div className="flex items-center gap-1 text-[11px] text-zinc-400">
                进度
                <span
                  className={`ml-0.5 font-mono font-semibold tabular-nums ${
                    ready ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {filled}/3
                </span>
              </div>
              <div className="mx-2 h-1 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                <motion.div
                  layout
                  transition={SPRING}
                  className={`h-full rounded-full ${ready ? 'bg-emerald-400' : 'bg-amber-400'}`}
                  style={{ width: `${(filled / 3) * 100}%` }}
                />
              </div>
              <motion.button
                whileTap={ready ? { scale: 0.97 } : undefined}
                disabled={!ready}
                onClick={handleSubmit}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-[12px] font-semibold transition-colors ${
                  ready
                    ? 'bg-zinc-100 text-zinc-900 hover:bg-white'
                    : 'cursor-not-allowed bg-white/[0.05] text-zinc-600'
                }`}
              >
                <Send className="h-3.5 w-3.5" />
                提交诊断并评分
              </motion.button>
            </div>

              {/* 底部提示 */}
              <p className="mt-2 text-center text-[10px] text-zinc-600">
                关闭后已选项自动保留 · 点击遮罩或 ESC 均可随时返回观察 3D / 曲线 / AI 导师
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
