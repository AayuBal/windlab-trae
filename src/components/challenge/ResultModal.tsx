import { useState } from 'react'
import {
  ArrowRight,
  Check,
  Copy,
  FileText,
  Home,
  RotateCcw,
  ShieldAlert,
  X,
} from 'lucide-react'
import { useChallenge } from '../../state/ChallengeContext'
import { useSimulation } from '../../state/SimulationContext'
import {
  ANSWER_KEY,
  gradeOf,
  measureLabel,
  PART_LABEL,
  rootLabel,
  type FaultScenarioId,
} from '../../lib/diagnosis'
import { getScenario } from '../../lib/physics'

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      return true
    } catch {
      return false
    }
  }
}

function scoreColor(total: number): string {
  if (total >= 90) return '#10B981'
  if (total >= 70) return '#06B6D4'
  if (total >= 40) return '#F59E0B'
  return '#EF4444'
}

export default function ResultModal() {
  const { submission, challengeCase, answers, nextChallenge, exitChallenge } = useChallenge()
  const { turbines } = useSimulation()
  const [copied, setCopied] = useState(false)

  if (!submission || !challengeCase) return null
  const scenario = challengeCase.scenario as FaultScenarioId
  const key = ANSWER_KEY[scenario]
  const meta = getScenario(scenario)
  const grade = gradeOf(submission.result.total)
  const color = scoreColor(submission.result.total)
  const target = turbines.find((t) => t.id === challengeCase.turbineId)
  const p = target?.latest

  const compareRows = [
    {
      name: '异常部件定位',
      weight: 30,
      mine: answers.part ? PART_LABEL[answers.part] : '未作答',
      std: PART_LABEL[key.part],
      ok: submission.result.partCorrect,
      gain: submission.result.partScore,
    },
    {
      name: '故障根因归因',
      weight: 40,
      mine: rootLabel(answers.root),
      std: rootLabel(key.root),
      ok: submission.result.rootCorrect,
      gain: submission.result.rootScore,
    },
    {
      name: '首要处置措施',
      weight: 30,
      mine: measureLabel(answers.measure),
      std: measureLabel(key.measure),
      ok: submission.result.measureCorrect,
      gain: submission.result.measureScore,
    },
  ]

  const onCopy = async () => {
    const ok = await copyText(submission.markdown)
    if (ok) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-scada-border bg-scada-panel shadow-2xl">
        {/* 顶部彩条 */}
        <div className="h-1 w-full" style={{ background: `linear-gradient(90deg, ${color}, #06b6d4)` }} />

        <div className="min-h-0 flex-1 overflow-y-auto">
          {/* 工单头 */}
          <div className="relative border-b border-scada-border bg-gradient-to-br from-scada-bg to-scada-panel px-5 py-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-slate-500">
                  <FileText className="h-3.5 w-3.5 text-tech-cyan" />
                  标准风电运维工单 &amp; 诊断复盘卡
                </div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-100">
                  {submission.orderNo}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                  <span className="rounded bg-scada-bg px-2 py-0.5 ring-1 ring-scada-border">
                    机组 {challengeCase.turbineId}
                  </span>
                  <span className="flex items-center gap-1 rounded bg-red-500/10 px-2 py-0.5 text-red-400 ring-1 ring-red-500/30">
                    <ShieldAlert className="h-3 w-3" />
                    {key.severity}
                  </span>
                  <span className="rounded bg-scada-bg px-2 py-0.5 ring-1 ring-scada-border">
                    时限 {key.responseSla}
                  </span>
                  <span className="rounded bg-scada-bg px-2 py-0.5 ring-1 ring-scada-border">
                    用时 {submission.elapsedSec}s
                  </span>
                </div>
              </div>

              {/* 分数圆环 */}
              <div className="flex shrink-0 flex-col items-center">
                <div
                  className="flex h-20 w-20 items-center justify-center rounded-full"
                  style={{
                    background: `conic-gradient(${color} ${submission.result.total * 3.6}deg, #1e293b 0deg)`,
                  }}
                >
                  <div className="flex h-16 w-16 flex-col items-center justify-center rounded-full bg-scada-panel">
                    <span className="font-mono text-xl font-bold leading-none" style={{ color }}>
                      {submission.result.total}
                    </span>
                    <span className="text-[9px] text-slate-500">/ 100</span>
                  </div>
                </div>
                <span className="mt-1.5 text-[11px] font-semibold" style={{ color }}>
                  {grade.label}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-4 px-5 py-4">
            {/* 标准结论 */}
            <section className="rounded-xl border border-scada-border bg-scada-bg/50 p-3">
              <h4 className="mb-2 text-[11px] font-semibold text-tech-cyan">一、标准诊断结论</h4>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <div className="text-slate-500">异常核心部件</div>
                  <div className="font-medium text-slate-200">{PART_LABEL[key.part]}</div>
                </div>
                <div>
                  <div className="text-slate-500">故障根因类型</div>
                  <div className="font-medium text-slate-200">{rootLabel(key.root)}</div>
                </div>
                <div className="col-span-2">
                  <div className="text-slate-500">故障现象 / 机理概述</div>
                  <div className="font-medium text-slate-200">
                    {meta.label}：{meta.desc}
                  </div>
                </div>
              </div>
              {p && (
                <div className="mt-2 grid grid-cols-4 gap-1.5">
                  {[
                    { k: '油温', v: `${p.gearboxTemp.toFixed(0)}°C` },
                    { k: '振动', v: `${p.vibration.toFixed(1)}` },
                    { k: '偏航', v: `${Math.abs(p.yawError).toFixed(0)}°` },
                    { k: 'IGBT', v: `${p.igbtTemp.toFixed(0)}°C` },
                  ].map((m) => (
                    <div key={m.k} className="rounded bg-scada-panel px-2 py-1 text-center ring-1 ring-scada-border">
                      <div className="text-[9px] text-slate-500">{m.k}</div>
                      <div className="font-mono text-[12px] font-semibold text-slate-200">{m.v}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 逐项对比 */}
            <section className="rounded-xl border border-scada-border bg-scada-bg/50 p-3">
              <h4 className="mb-2 text-[11px] font-semibold text-tech-cyan">二、逐项评分对比（你的判断 vs 标准答案）</h4>
              <div className="space-y-2">
                {compareRows.map((r) => (
                  <div
                    key={r.name}
                    className={`rounded-lg border px-3 py-2 ${
                      r.ok ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-red-500/30 bg-red-500/5'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-slate-200">
                        {r.name}
                        <span className="ml-1 text-slate-500">（{r.weight}分）</span>
                      </span>
                      <span
                        className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          r.ok ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'
                        }`}
                      >
                        {r.ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                        {r.ok ? `正确 +${r.gain}` : `失分 +${r.gain}`}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2 text-[10.5px]">
                      <span className="rounded bg-scada-panel px-2 py-1 text-slate-300 ring-1 ring-scada-border">
                        你的判断：{r.mine}
                      </span>
                      <ArrowRight className="h-3 w-3 shrink-0 text-slate-600" />
                      <span className="rounded bg-tech-cyan/10 px-2 py-1 text-tech-cyan ring-1 ring-tech-cyan/30">
                        标准答案：{r.std}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* 处置工单 */}
            <section className="rounded-xl border border-scada-border bg-scada-bg/50 p-3">
              <h4 className="mb-2 text-[11px] font-semibold text-tech-cyan">三、标准处置工单</h4>
              <ol className="space-y-1.5">
                {[
                  `首要措施：${measureLabel(key.measure)}`,
                  `处置时限：${key.responseSla}`,
                  '复检标准：监测量回落基线并稳定 ≥10 分钟，告警全部复归',
                  '闭环要求：留存曲线截图，填写检修记录并提交值班工程师归档',
                ].map((step, i) => (
                  <li key={i} className="flex gap-2 text-[11px] text-slate-300">
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-tech-cyan/15 text-[9px] font-bold text-tech-cyan">
                      {i + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
            </section>

            {/* 复盘小结 */}
            <section className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
              <h4 className="mb-1 text-[11px] font-semibold text-amber-400">四、复盘小结</h4>
              <p className="text-[11px] leading-relaxed text-slate-300">{grade.comment}</p>
            </section>
          </div>
        </div>

        {/* 底部操作 */}
        <div className="flex items-center gap-2 border-t border-scada-border bg-scada-panel px-5 py-3">
          <button
            onClick={onCopy}
            className={`flex items-center gap-1.5 rounded-md px-3 py-2 text-[11px] font-semibold ring-1 transition ${
              copied
                ? 'bg-emerald-500/15 text-emerald-400 ring-emerald-500/40'
                : 'bg-tech-cyan/15 text-tech-cyan ring-tech-cyan/40 hover:bg-tech-cyan/25'
            }`}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? '已复制 Markdown' : '复制 Markdown 报告'}
          </button>
          <button
            onClick={nextChallenge}
            className="flex items-center gap-1.5 rounded-md bg-tech-cyan/20 px-3 py-2 text-[11px] font-semibold text-tech-cyan ring-1 ring-tech-cyan/50 transition hover:bg-tech-cyan/30"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            再来一关
          </button>
          <button
            onClick={exitChallenge}
            className="ml-auto flex items-center gap-1.5 rounded-md bg-scada-bg px-3 py-2 text-[11px] font-medium text-slate-300 ring-1 ring-scada-border transition hover:text-slate-100"
          >
            <Home className="h-3.5 w-3.5" />
            返回自由仿真
          </button>
        </div>
      </div>
    </div>
  )
}
