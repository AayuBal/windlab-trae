import { CheckCircle2, ClipboardCheck, Send, Timer } from 'lucide-react'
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
  cols,
  selected,
  onSelect,
}: {
  index: number
  title: string
  weight: number
  options: OptionRow[]
  cols: number
  selected: string | null
  onSelect: (id: string) => void
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-2">
        <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-tech-cyan/15 text-[10px] font-bold text-tech-cyan ring-1 ring-tech-cyan/40">
          {index}
        </span>
        <span className="text-[11px] font-semibold text-slate-200">{title}</span>
        <span className="ml-auto rounded bg-scada-bg px-1.5 py-0.5 font-mono text-[9px] text-amber-400 ring-1 ring-scada-border">
          {weight} 分
        </span>
      </div>
      <div className={`grid gap-1.5 ${cols === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {options.map((o) => {
          const active = selected === o.id
          return (
            <button
              key={o.id}
              onClick={() => onSelect(o.id)}
              className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-left transition ${
                active
                  ? 'border-tech-cyan/70 bg-tech-cyan/10 ring-1 ring-tech-cyan/50'
                  : 'border-scada-border bg-scada-bg/50 hover:border-slate-600'
              }`}
            >
              <span
                className={`mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${
                  active ? 'border-tech-cyan bg-tech-cyan/20' : 'border-slate-600'
                }`}
              >
                {active && <CheckCircle2 className="h-3 w-3 text-tech-cyan" />}
              </span>
              <span className="min-w-0">
                <span className={`block text-[11px] font-medium leading-tight ${active ? 'text-tech-cyan' : 'text-slate-200'}`}>
                  {o.label}
                </span>
                <span className="mt-0.5 block text-[9.5px] leading-snug text-slate-500">
                  {o.desc}
                </span>
              </span>
            </button>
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
    <div className="flex h-full min-h-0 flex-col rounded-xl border border-scada-border bg-scada-panel/70">
      {/* 头部 */}
      <div className="flex items-center justify-between border-b border-scada-border px-3 py-2">
        <span className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-100">
          <ClipboardCheck className="h-4 w-4 text-tech-cyan" />
          诊断工单提交区
        </span>
        <div className="flex items-center gap-2">
          <span className="rounded bg-scada-bg px-2 py-0.5 font-mono text-[10px] text-slate-300 ring-1 ring-scada-border">
            目标 {challengeCase?.turbineId ?? '--'}
          </span>
          <span className="flex items-center gap-1 rounded bg-scada-bg px-2 py-0.5 font-mono text-[10px] text-amber-400 ring-1 ring-scada-border">
            <Timer className="h-3 w-3" />
            {liveElapsedSec}s
          </span>
        </div>
      </div>

      {/* 滚动选择区 */}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-2.5">
        <StepBlock
          index={1}
          title="选择异常核心部件"
          weight={30}
          cols={1}
          options={PART_OPTIONS}
          selected={answers.part}
          onSelect={(id) => updateAnswers({ part: id as PartId })}
        />
        <StepBlock
          index={2}
          title="判断故障根因类型"
          weight={40}
          cols={1}
          options={ROOT_CAUSE_OPTIONS}
          selected={answers.root}
          onSelect={(id) => updateAnswers({ root: id as RootCauseId })}
        />
        <StepBlock
          index={3}
          title="选择首要处置措施"
          weight={30}
          cols={2}
          options={MEASURE_OPTIONS}
          selected={answers.measure}
          onSelect={(id) => updateAnswers({ measure: id as MeasureId })}
        />
      </div>

      {/* 提交栏 */}
      <div className="flex items-center gap-2 border-t border-scada-border px-3 py-2">
        <span className="text-[10px] text-slate-500">
          已完成 <span className={ready ? 'text-emerald-400' : 'text-amber-400'}>{filled}/3</span>
        </span>
        <button
          disabled={!ready}
          onClick={submitChallenge}
          className={`ml-auto flex items-center gap-1.5 rounded-md px-4 py-1.5 text-[11px] font-semibold transition ${
            ready
              ? 'bg-tech-cyan/20 text-tech-cyan ring-1 ring-tech-cyan/50 hover:bg-tech-cyan/30'
              : 'cursor-not-allowed bg-scada-bg text-slate-600 ring-1 ring-scada-border'
          }`}
        >
          <Send className="h-3.5 w-3.5" />
          提交诊断并评分
        </button>
      </div>
    </div>
  )
}
