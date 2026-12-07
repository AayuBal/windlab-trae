import { motion } from 'framer-motion'
import { Check, Send, Timer } from 'lucide-react'
import { useChallenge } from '../../state/ChallengeContext'
import {
  MEASURE_OPTIONS,
  PART_OPTIONS,
  ROOT_CAUSE_OPTIONS,
  type MeasureId,
  type RootCauseId,
} from '../../lib/diagnosis'
import type { PartId } from '../../types'

interface OptionRow {
  id: string
  label: string
  desc: string
}

function StepBlock({
  index,
  title,
  weight,
  options,
  selected,
  onSelect,
}: {
  index: number
  title: string
  weight: number
  options: OptionRow[]
  selected: string | null
  onSelect: (id: string) => void
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-2">
        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-[10px] font-semibold text-zinc-300">
          {index}
        </span>
        <span className="text-[12px] font-medium text-zinc-200">{title}</span>
        <span className="ml-auto font-mono text-[10px] text-zinc-500">{weight} 分</span>
      </div>
      <div className="grid gap-1.5">
        {options.map((o) => {
          const active = selected === o.id
          return (
            <motion.button
              key={o.id}
              whileTap={{ scale: 0.97 }}
              onClick={() => onSelect(o.id)}
              className={`flex items-start gap-2 rounded-xl px-2.5 py-2 text-left transition-colors ${
                active
                  ? 'bg-white/[0.09] ring-1 ring-white/[0.20]'
                  : 'bg-white/[0.03] hover:bg-white/[0.05]'
              }`}
            >
              <span
                className={`mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${
                  active ? 'border-zinc-100 bg-zinc-100 text-zinc-900' : 'border-zinc-600'
                }`}
              >
                {active && <Check className="h-2.5 w-2.5 stroke-[3]" />}
              </span>
              <span className="min-w-0">
                <span
                  className={`block text-[11.5px] font-medium leading-tight ${
                    active ? 'text-zinc-50' : 'text-zinc-200'
                  }`}
                >
                  {o.label}
                </span>
                <span className="mt-0.5 block text-[10px] leading-snug text-zinc-500">
                  {o.desc}
                </span>
              </span>
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}

export default function DiagnosisForm() {
  const { challengeCase, answers, updateAnswers, submitChallenge, liveElapsedSec } =
    useChallenge()

  const filled = [answers.part, answers.root, answers.measure].filter(Boolean).length
  const ready = filled === 3

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* 头部：目标机组 + 计时 */}
      <div className="mb-2 flex shrink-0 items-center gap-2 px-1">
        <span className="text-[12px] font-medium text-zinc-300">诊断工单</span>
        <span className="font-mono text-[11px] text-zinc-500">
          {challengeCase?.turbineId ?? '--'}
        </span>
        <span className="ml-auto flex items-center gap-1 font-mono text-[11px] tabular-nums text-amber-400">
          <Timer className="h-3 w-3" />
          {liveElapsedSec}s
        </span>
      </div>

      {/* 滚动选择区 */}
      <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-1 pb-2">
        <StepBlock
          index={1}
          title="选择异常核心部件"
          weight={30}
          options={PART_OPTIONS}
          selected={answers.part}
          onSelect={(id) => updateAnswers({ part: id as PartId })}
        />
        <StepBlock
          index={2}
          title="判断故障根因类型"
          weight={40}
          options={ROOT_CAUSE_OPTIONS}
          selected={answers.root}
          onSelect={(id) => updateAnswers({ root: id as RootCauseId })}
        />
        <StepBlock
          index={3}
          title="选择首要处置措施"
          weight={30}
          options={MEASURE_OPTIONS}
          selected={answers.measure}
          onSelect={(id) => updateAnswers({ measure: id as MeasureId })}
        />
      </div>

      {/* 提交栏 */}
      <div className="flex shrink-0 items-center gap-2 px-1 pt-2">
        <span className="text-[11px] text-zinc-500">
          已完成{' '}
          <span className={ready ? 'text-emerald-400' : 'text-amber-400'}>
            {filled}/3
          </span>
        </span>
        <motion.button
          whileTap={ready ? { scale: 0.97 } : undefined}
          disabled={!ready}
          onClick={submitChallenge}
          className={`ml-auto flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[11.5px] font-semibold transition-colors ${
            ready
              ? 'bg-zinc-100 text-zinc-900 hover:bg-white'
              : 'cursor-not-allowed bg-white/[0.04] text-zinc-600'
          }`}
        >
          <Send className="h-3.5 w-3.5" />
          提交诊断并评分
        </motion.button>
      </div>
    </div>
  )
}
