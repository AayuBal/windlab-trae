import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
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

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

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
  if (total >= 90) return '#34D399'
  if (total >= 70) return '#E2E8F0'
  if (total >= 40) return '#FBBF24'
  return '#F87171'
}

function SectionTitle({ children }: { children: string }) {
  return <h4 className="mb-2.5 text-[12px] font-medium text-zinc-300">{children}</h4>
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
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2, ease: EASE }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 8 }}
          transition={{ duration: 0.28, ease: EASE }}
          className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/[0.08] bg-zinc-900/90 shadow-2xl backdrop-blur-xl"
        >
          {/* 顶部细线：仅用得分语义色点缀 */}
          <div
            className="h-px w-full"
            style={{
              background: `linear-gradient(90deg, ${color}, rgba(255,255,255,0))`,
            }}
          />

          <div className="min-h-0 flex-1 overflow-y-auto">
            {/* 工单头 */}
            <div className="border-b border-white/[0.06] px-6 py-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-[10.5px] uppercase tracking-[0.18em] text-zinc-500">
                    <FileText className="h-3.5 w-3.5 text-zinc-500" />
                    标准风电运维工单 &amp; 诊断复盘卡
                  </div>
                  <div className="mt-1.5 font-mono text-lg font-semibold text-zinc-50">
                    {submission.orderNo}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                    <span className="rounded-full bg-white/[0.04] px-2.5 py-0.5 ring-1 ring-white/[0.08]">
                      机组 {challengeCase.turbineId}
                    </span>
                    <span className="flex items-center gap-1 rounded-full bg-red-400/10 px-2.5 py-0.5 text-red-400 ring-1 ring-red-400/25">
                      <ShieldAlert className="h-3 w-3" />
                      {key.severity}
                    </span>
                    <span className="rounded-full bg-white/[0.04] px-2.5 py-0.5 ring-1 ring-white/[0.08]">
                      时限 {key.responseSla}
                    </span>
                    <span className="rounded-full bg-white/[0.04] px-2.5 py-0.5 font-mono tabular-nums ring-1 ring-white/[0.08]">
                      用时 {submission.elapsedSec}s
                    </span>
                  </div>
                </div>

                {/* 分数圆环 */}
                <div className="flex shrink-0 flex-col items-center">
                  <div
                    className="flex h-20 w-20 items-center justify-center rounded-full"
                    style={{
                      background: `conic-gradient(${color} ${submission.result.total * 3.6}deg, rgba(255,255,255,0.08) 0deg)`,
                    }}
                  >
                    <div className="flex h-16 w-16 flex-col items-center justify-center rounded-full bg-zinc-900">
                      <span
                        className="font-mono text-xl font-semibold leading-none tabular-nums"
                        style={{ color }}
                      >
                        {submission.result.total}
                      </span>
                      <span className="mt-0.5 text-[9px] text-zinc-500">/ 100</span>
                    </div>
                  </div>
                  <span
                    className="mt-2 text-[11px] font-medium"
                    style={{ color: grade.color }}
                  >
                    {grade.label}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-3 px-6 py-5">
              {/* 标准结论 */}
              <section className="rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/[0.06]">
                <SectionTitle>一、标准诊断结论</SectionTitle>
                <div className="grid grid-cols-2 gap-3 text-[11.5px]">
                  <div>
                    <div className="text-zinc-500">异常核心部件</div>
                    <div className="mt-0.5 font-medium text-zinc-100">
                      {PART_LABEL[key.part]}
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-500">故障根因类型</div>
                    <div className="mt-0.5 font-medium text-zinc-100">
                      {rootLabel(key.root)}
                    </div>
                  </div>
                  <div className="col-span-2">
                    <div className="text-zinc-500">故障现象 / 机理概述</div>
                    <div className="mt-0.5 leading-relaxed text-zinc-200">
                      {meta.label}：{meta.desc}
                    </div>
                  </div>
                </div>
                {p && (
                  <div className="mt-3 grid grid-cols-4 gap-1.5">
                    {[
                      { k: '油温', v: `${p.gearboxTemp.toFixed(0)}°C` },
                      { k: '振动', v: `${p.vibration.toFixed(1)}` },
                      { k: '偏航', v: `${Math.abs(p.yawError).toFixed(0)}°` },
                      { k: 'IGBT', v: `${p.igbtTemp.toFixed(0)}°C` },
                    ].map((m) => (
                      <div
                        key={m.k}
                        className="rounded-xl bg-white/[0.03] px-2 py-1.5 text-center ring-1 ring-white/[0.06]"
                      >
                        <div className="text-[10px] text-zinc-500">{m.k}</div>
                        <div className="mt-0.5 font-mono text-[12px] font-semibold tabular-nums text-zinc-100">
                          {m.v}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* 逐项对比 */}
              <section className="rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/[0.06]">
                <SectionTitle>二、逐项评分对比（你的判断 vs 标准答案）</SectionTitle>
                <div className="space-y-2">
                  {compareRows.map((r) => (
                    <div
                      key={r.name}
                      className={`rounded-xl px-3 py-2.5 ring-1 ${
                        r.ok
                          ? 'bg-emerald-400/[0.05] ring-emerald-400/20'
                          : 'bg-red-400/[0.05] ring-red-400/20'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11.5px] font-medium text-zinc-200">
                          {r.name}
                          <span className="ml-1 text-zinc-500">（{r.weight}分）</span>
                        </span>
                        <span
                          className={`flex items-center gap-1 text-[10.5px] font-semibold ${
                            r.ok ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {r.ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                          {r.ok ? `正确 +${r.gain}` : `失分 +${r.gain}`}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="rounded-lg bg-white/[0.04] px-2 py-1 text-zinc-300">
                          你的判断：{r.mine}
                        </span>
                        <ArrowRight className="h-3 w-3 shrink-0 text-zinc-600" />
                        <span className="rounded-lg bg-white/[0.08] px-2 py-1 text-zinc-100">
                          标准答案：{r.std}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 处置工单 */}
              <section className="rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/[0.06]">
                <SectionTitle>三、标准处置工单</SectionTitle>
                <ol className="space-y-1.5">
                  {[
                    `首要措施：${measureLabel(key.measure)}`,
                    `处置时限：${key.responseSla}`,
                    '复检标准：监测量回落基线并稳定 ≥10 分钟，告警全部复归',
                    '闭环要求：留存曲线截图，填写检修记录并提交值班工程师归档',
                  ].map((step, i) => (
                    <li key={i} className="flex gap-2 text-[11.5px] leading-relaxed text-zinc-300">
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-[9px] font-semibold text-zinc-300">
                        {i + 1}
                      </span>
                      {step}
                    </li>
                  ))}
                </ol>
              </section>

              {/* 复盘小结 */}
              <section className="rounded-2xl bg-amber-400/[0.05] p-4 ring-1 ring-amber-400/20">
                <h4 className="mb-1.5 text-[12px] font-medium text-amber-400">四、复盘小结</h4>
                <p className="text-[11.5px] leading-relaxed text-zinc-300">{grade.comment}</p>
              </section>
            </div>
          </div>

          {/* 底部操作 */}
          <div className="flex items-center gap-2 border-t border-white/[0.06] px-6 py-3.5">
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={onCopy}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[11.5px] font-semibold transition-colors ${
                copied
                  ? 'bg-emerald-400/15 text-emerald-400 ring-1 ring-emerald-400/30'
                  : 'bg-white/[0.06] text-zinc-200 ring-1 ring-white/[0.10] hover:bg-white/[0.10]'
              }`}
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? '已复制 Markdown' : '复制 Markdown 报告'}
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={nextChallenge}
              className="flex items-center gap-1.5 rounded-full bg-zinc-100 px-4 py-2 text-[11.5px] font-semibold text-zinc-900 transition-colors hover:bg-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              再来一关
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={exitChallenge}
              className="ml-auto flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[11.5px] font-medium text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-zinc-100"
            >
              <Home className="h-3.5 w-3.5" />
              返回自由仿真
            </motion.button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
