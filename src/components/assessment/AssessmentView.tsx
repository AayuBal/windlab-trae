// ===== 风语 WindLab · 前测 / 后测学习效果验证闭环 =====
// Step1 前测（不剧透答案）→ Step2 实训引导跳转 → Step3 后测 + 学习增益报告卡。
// 会话与历史记录均持久化在浏览器 localStorage，纯前端实现。

import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Check,
  ClipboardList,
  Copy,
  Download,
  FlaskConical,
  Lightbulb,
  RotateCcw,
  Target,
  Timer,
  TrendingUp,
  X,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useSimulation } from '../../state/SimulationContext'
import {
  appendRecord,
  buildAssessmentMarkdown,
  buildRecordFromSession,
  clearSession,
  createDefaultSession,
  isQuizComplete,
  loadSession,
  POST_QUESTIONS,
  PRE_QUESTIONS,
  saveSession,
  scoreQuiz,
  type AnswersMap,
  type AssessmentQuestion,
  type AssessmentRecord,
  type AssessmentSession,
  type AssessmentStep,
} from '../../lib/assessment'

const OPTION_LETTERS = ['A', 'B', 'C', 'D']
const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

const STEPS: { id: AssessmentStep; label: string; short: string }[] = [
  { id: 'pre', label: '① 前测 · 体验前', short: '前测' },
  { id: 'guide', label: '② WindLab 实训', short: '实训' },
  { id: 'post', label: '③ 后测 · 增益报告', short: '后测' },
]

function useElapsed(startedAt: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  if (!startedAt) return 0
  return Math.max(0, Math.round((now - startedAt) / 1000))
}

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

function downloadJson(record: AssessmentRecord): void {
  const blob = new Blob([JSON.stringify(record, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `windlab-assessment-${record.id}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

// ---------- 顶部步骤条 ----------
function Stepper({ step }: { step: AssessmentStep }) {
  const activeIndex = step === 'report' ? 2 : STEPS.findIndex((s) => s.id === step)
  return (
    <div className="island flex items-center gap-2 rounded-2xl px-4 py-3 max-md:gap-1 max-md:px-3 max-md:py-2">
      {STEPS.map((s, i) => {
        const done = i < activeIndex
        const active = i === activeIndex
        const labelColor = active
          ? 'text-zinc-50'
          : done
            ? 'text-emerald-400'
            : 'text-zinc-500'
        return (
          <div key={s.id} className="flex flex-1 items-center gap-2 max-md:gap-1">
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ring-1 ${
                active
                  ? 'bg-zinc-100 text-zinc-900 ring-zinc-100'
                  : done
                    ? 'bg-emerald-400/15 text-emerald-400 ring-emerald-400/30'
                    : 'bg-white/[0.04] text-zinc-500 ring-white/[0.08]'
              }`}
            >
              {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </span>
            {/* 桌面端完整标签；移动端精简为短标签，确保 390px 内不向右裁切 */}
            <span
              className={`whitespace-nowrap text-[11.5px] font-medium max-md:hidden ${labelColor}`}
            >
              {s.label}
            </span>
            <span
              className={`whitespace-nowrap text-[11px] font-medium md:hidden ${labelColor}`}
            >
              {s.short}
            </span>
            {i < STEPS.length - 1 && (
              <span className="mx-1 h-px flex-1 bg-white/[0.08] max-md:mx-0.5" />
            )}
          </div>
        )
      })}
    </div>
  )
}

// ---------- 答题器（作答期只显示中性编号，不暴露考点） ----------
function QuizRunner({
  questions,
  answers,
  startedAt,
  submitLabel,
  hint,
  onSelect,
  onSubmit,
}: {
  questions: AssessmentQuestion[]
  answers: AnswersMap
  startedAt: number
  submitLabel: string
  hint: string
  onSelect: (questionId: string, optionIndex: number) => void
  onSubmit: () => void
}) {
  const elapsed = useElapsed(startedAt)
  const answered = questions.filter((q) => typeof answers[q.id] === 'number').length
  const complete = isQuizComplete(questions, answers)

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.03] px-3.5 py-2.5 ring-1 ring-white/[0.06]">
        <span className="text-[11.5px] leading-relaxed text-zinc-400">{hint}</span>
        <span className="flex shrink-0 items-center gap-1 font-mono text-[11.5px] tabular-nums text-amber-400">
          <Timer className="h-3 w-3" />
          {elapsed}s
        </span>
      </div>

      {questions.map((q, qi) => (
        <div
          key={q.id}
          className="rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/[0.06]"
        >
          <div className="mb-2.5 flex items-start gap-2.5">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-[10px] font-semibold text-zinc-200">
              {qi + 1}
            </span>
            <div className="min-w-0">
              <span className="font-mono text-[10.5px] tracking-wide text-zinc-500">
                SCADA 诊断题 {qi + 1}/{questions.length}
              </span>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-zinc-100">{q.scenario}</p>
            </div>
          </div>
          <div className="mt-2 grid gap-1.5">
            {q.options.map((opt, oi) => {
              const selected = answers[q.id] === oi
              return (
                <motion.button
                  key={oi}
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onSelect(q.id, oi)}
                  className={`flex items-start gap-2 rounded-xl px-3 py-2.5 text-left transition-colors ${
                    selected
                      ? 'bg-white/[0.09] ring-1 ring-white/[0.20]'
                      : 'bg-white/[0.02] hover:bg-white/[0.05]'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[9px] font-semibold ${
                      selected
                        ? 'border-zinc-100 bg-zinc-100 text-zinc-900'
                        : 'border-zinc-600 text-zinc-500'
                    }`}
                  >
                    {OPTION_LETTERS[oi]}
                  </span>
                  <span
                    className={`text-[12px] leading-snug ${
                      selected ? 'text-zinc-50' : 'text-zinc-300'
                    }`}
                  >
                    {opt}
                  </span>
                </motion.button>
              )
            })}
          </div>
        </div>
      ))}

      <div className="flex items-center gap-3 rounded-2xl bg-white/[0.03] px-4 py-3 ring-1 ring-white/[0.06]">
        <span className="text-[11.5px] text-zinc-400">
          已完成{' '}
          <span className={complete ? 'text-emerald-400' : 'text-amber-400'}>
            {answered}/{questions.length}
          </span>
        </span>
        <motion.button
          type="button"
          whileTap={complete ? { scale: 0.97 } : undefined}
          disabled={!complete}
          onClick={onSubmit}
          className={`ml-auto flex items-center gap-1.5 rounded-full px-5 py-2 text-[12px] font-semibold transition-colors ${
            complete
              ? 'bg-zinc-100 text-zinc-900 hover:bg-white'
              : 'cursor-not-allowed bg-white/[0.04] text-zinc-600'
          }`}
        >
          {submitLabel}
          <ArrowRight className="h-3.5 w-3.5" />
        </motion.button>
      </div>
    </div>
  )
}

// ---------- Step2 实训引导卡 ----------
function GuideCard({
  preScore,
  onGoLab,
  onGoChallenge,
  onNext,
}: {
  preScore: number
  onGoLab: () => void
  onGoChallenge: () => void
  onNext: () => void
}) {
  const tips = [
    '在 3D 实验室切换「机舱透视」，点击主轴、齿轮箱等部件观察异常光效',
    '对照 SCADA 功率 / 油温振动曲线与阈值线，建立“现象 → 监测量”的关联',
    '在故障诊断闯关中完成一次完整工单作答，体验 AI 导师的苏格拉底式引导',
  ]
  return (
    <div className="island rounded-3xl p-6">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/[0.06] ring-1 ring-white/[0.08]">
          <Lightbulb className="h-5 w-5 text-zinc-200" />
        </div>
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-zinc-50">
            前测已记录，开始 5 分钟 WindLab 实训
          </h2>
          <p className="text-[11.5px] text-zinc-400">
            前测得分{' '}
            <span className="font-mono text-zinc-100">{preScore} / 100</span>{' '}
            已暂存（答案未公开），实训后再做同考点变式后测
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        {tips.map((t, i) => (
          <div
            key={i}
            className="flex items-start gap-2 rounded-xl bg-white/[0.03] px-3 py-2.5 ring-1 ring-white/[0.06]"
          >
            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-[9px] font-semibold text-zinc-300">
              {i + 1}
            </span>
            <span className="text-[12px] leading-relaxed text-zinc-300">{t}</span>
          </div>
        ))}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={onGoLab}
          className="flex items-center justify-center gap-2 rounded-full bg-white/[0.06] px-4 py-3 text-[12.5px] font-semibold text-zinc-100 ring-1 ring-white/[0.10] transition-colors hover:bg-white/[0.10]"
        >
          <FlaskConical className="h-4 w-4" />
          前往 3D 实验室实训 5 分钟
        </motion.button>
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={onGoChallenge}
          className="flex items-center justify-center gap-2 rounded-full bg-white/[0.06] px-4 py-3 text-[12.5px] font-semibold text-zinc-100 ring-1 ring-white/[0.10] transition-colors hover:bg-white/[0.10]"
        >
          <Target className="h-4 w-4" />
          前往闯关台实训 5 分钟
        </motion.button>
      </div>

      <motion.button
        type="button"
        whileTap={{ scale: 0.97 }}
        onClick={onNext}
        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-full bg-zinc-100 px-4 py-2.5 text-[12px] font-semibold text-zinc-900 transition-colors hover:bg-white"
      >
        我已完成实训，进入后测
        <ArrowRight className="h-3.5 w-3.5" />
      </motion.button>
      <p className="mt-2.5 text-center text-[10.5px] text-zinc-500">
        切换到其他 Tab 实训时，本页进度已自动保存在浏览器本地，返回后可继续。
      </p>
    </div>
  )
}

// ---------- Step3 学习增益报告卡 ----------
function StatBlock({
  label,
  value,
  sub,
  accent,
}: {
  label: string
  value: string
  sub: string
  accent: string
}) {
  return (
    <div className="rounded-2xl bg-white/[0.03] px-3 py-3 ring-1 ring-white/[0.06]">
      <div className="text-[11px] text-zinc-500">{label}</div>
      <div
        className={`mt-1.5 font-mono text-2xl font-semibold leading-none tabular-nums ${accent}`}
      >
        {value}
      </div>
      <div className="mt-1.5 text-[10.5px] text-zinc-500">{sub}</div>
    </div>
  )
}

function ReportCard({
  record,
  feedback,
  onFeedbackChange,
  onRestart,
}: {
  record: AssessmentRecord
  feedback: string
  onFeedbackChange: (v: string) => void
  onRestart: () => void
}) {
  const [copied, setCopied] = useState(false)
  const chartData = [
    { name: '前测', 得分: record.pre.score },
    { name: '后测', 得分: record.post.score },
  ]
  const gain = record.gainPctPoints
  const faster = record.deltaElapsedSec <= 0

  const onCopy = async () => {
    const ok = await copyText(buildAssessmentMarkdown({ ...record, feedback: feedback.trim() }))
    if (ok) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    }
  }

  const onExport = () => {
    downloadJson({ ...record, feedback: feedback.trim() })
  }

  return (
    <div className="space-y-3">
      {/* 报告主卡 */}
      <div className="island overflow-hidden rounded-3xl">
        <div className="p-6">
          <div className="flex items-center gap-2 text-[10.5px] uppercase tracking-[0.18em] text-zinc-500">
            <TrendingUp className="h-3.5 w-3.5 text-zinc-500" />
            学习增益对比报告卡
          </div>
          <h2 className="mt-1.5 text-lg font-semibold tracking-tight text-zinc-50">
            前测 {record.pre.score} 分 → 后测 {record.post.score} 分
          </h2>

          {/* 核心数字：移动端 2 列留足呼吸感，桌面端保持 4 列 */}
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-2">
            <StatBlock
              label="前测得分"
              value={`${record.pre.score}`}
              sub={`正确率 ${record.pre.accuracyPct}% · ${record.pre.elapsedSec}s`}
              accent="text-zinc-100"
            />
            <StatBlock
              label="后测得分"
              value={`${record.post.score}`}
              sub={`正确率 ${record.post.accuracyPct}% · ${record.post.elapsedSec}s`}
              accent="text-emerald-400"
            />
            <StatBlock
              label="正确率提升"
              value={`${gain >= 0 ? '+' : ''}${gain}pp`}
              sub={`答对 ${record.pre.correct}/4 → ${record.post.correct}/4`}
              accent={gain >= 0 ? 'text-emerald-400' : 'text-red-400'}
            />
            <StatBlock
              label="耗时变化"
              value={`${record.deltaElapsedSec > 0 ? '+' : ''}${record.deltaElapsedSec}s`}
              sub={
                faster
                  ? `加快 ${Math.abs(record.deltaElapsedSec)} 秒`
                  : `增加 ${Math.abs(record.deltaElapsedSec)} 秒`
              }
              accent={faster ? 'text-zinc-100' : 'text-amber-400'}
            />
          </div>

          {/* 对比柱状图 */}
          <div className="mt-4 rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/[0.06]">
            <div className="mb-1 text-[12px] font-medium text-zinc-300">
              前测 vs 后测得分对比（满分 100）
            </div>
            <ResponsiveContainer width="100%" height={210}>
              <BarChart data={chartData} margin={{ top: 26, right: 24, left: -12, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.05)"
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#A1A1AA', fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: '#71717A', fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  contentStyle={{
                    backgroundColor: 'rgba(18,18,22,0.92)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    borderRadius: 10,
                    fontSize: 11,
                  }}
                  labelStyle={{ color: '#A1A1AA' }}
                />
                <Bar dataKey="得分" radius={[8, 8, 0, 0]} barSize={64}>
                  {chartData.map((d, i) => (
                    <Cell key={d.name} fill={i === 0 ? '#71717A' : '#34D399'} />
                  ))}
                  <LabelList
                    dataKey="得分"
                    position="top"
                    fill="#FAFAFA"
                    fontSize={14}
                    fontWeight={600}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* 体验反馈 */}
          <label className="mt-4 block">
            <span className="mb-1.5 flex items-center gap-1 text-[12px] font-medium text-zinc-300">
              <Lightbulb className="h-3.5 w-3.5 text-zinc-500" />
              一句真实体验反馈
            </span>
            <textarea
              value={feedback}
              onChange={(e) => onFeedbackChange(e.target.value)}
              rows={2}
              maxLength={140}
              placeholder="例如：通过油温+振动的组合证据，我能更快锁定齿轮箱故障了……"
              className="w-full resize-none rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-[12px] text-zinc-100 outline-none transition-colors placeholder:text-zinc-600 focus:border-white/25"
            />
          </label>

          {/* 操作按钮 */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onCopy}
              className={`flex max-md:flex-1 max-md:justify-center items-center gap-1.5 rounded-full px-4 py-2 text-[11.5px] font-semibold transition-colors ${
                copied
                  ? 'bg-emerald-400/15 text-emerald-400 ring-1 ring-emerald-400/30'
                  : 'bg-zinc-100 text-zinc-900 hover:bg-white'
              }`}
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? '已复制 Markdown' : '复制 Markdown 实测结果'}
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onExport}
              className="flex max-md:flex-1 max-md:justify-center items-center gap-1.5 rounded-full bg-white/[0.06] px-4 py-2 text-[11.5px] font-semibold text-zinc-200 ring-1 ring-white/[0.10] transition-colors hover:bg-white/[0.10]"
            >
              <Download className="h-3.5 w-3.5" />
              导出 JSON
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onRestart}
              className="ml-auto flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[11.5px] font-medium text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-zinc-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              重新测试
            </motion.button>
          </div>
        </div>
      </div>

      {/* 后测考点解析（提交后才揭示考点） */}
      <div className="island rounded-3xl p-6">
        <h3 className="mb-3.5 flex items-center gap-1.5 text-[12.5px] font-semibold text-zinc-100">
          <ClipboardList className="h-4 w-4 text-zinc-400" />
          后测考点解析（提交后解锁）
        </h3>
        <div className="space-y-2.5">
          {POST_QUESTIONS.map((q) => {
            const chosen = record.post.answers[q.id]
            const ok = chosen === q.answer
            return (
              <div
                key={q.id}
                className="rounded-2xl bg-white/[0.03] p-3.5 ring-1 ring-white/[0.06]"
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full ${
                      ok ? 'bg-emerald-400/15 text-emerald-400' : 'bg-red-400/15 text-red-400'
                    }`}
                  >
                    {ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[12px] font-medium text-zinc-100">
                      <span className="mr-1.5 rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-normal text-zinc-300">
                        {q.topicLabel}
                      </span>
                      {q.scenario}
                    </div>
                    <div className="mt-1.5 text-[11px] text-zinc-400">
                      你的选择：
                      <span className={ok ? 'text-emerald-400' : 'text-red-400'}>
                        {typeof chosen === 'number'
                          ? `${OPTION_LETTERS[chosen]}. ${q.options[chosen]}`
                          : '未作答'}
                      </span>
                      {!ok && (
                        <>
                          {' '}｜正确答案：
                          <span className="text-emerald-400">
                            {OPTION_LETTERS[q.answer]}. {q.options[q.answer]}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="mt-1.5 flex items-start gap-1 text-[11px] leading-relaxed text-zinc-500">
                      <Lightbulb className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" />
                      {q.explain}
                    </p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ---------- 主容器 ----------
export default function AssessmentView() {
  const { setViewMode } = useSimulation()
  const [session, setSession] = useState<AssessmentSession>(
    () => loadSession() ?? createDefaultSession(),
  )

  useEffect(() => {
    saveSession(session)
  }, [session])

  const preScore = useMemo(
    () => scoreQuiz(PRE_QUESTIONS, session.preAnswers).score,
    [session.preAnswers],
  )

  const patch = (p: Partial<AssessmentSession>) =>
    setSession((s) => ({ ...s, ...p }))

  const handleSelect = (key: 'preAnswers' | 'postAnswers', questionId: string, optionIndex: number) => {
    setSession((s) => ({ ...s, [key]: { ...s[key], [questionId]: optionIndex } }))
  }

  const submitPre = () => {
    if (!isQuizComplete(PRE_QUESTIONS, session.preAnswers)) return
    const elapsedSec = Math.max(1, Math.round((Date.now() - session.preStartedAt) / 1000))
    patch({ step: 'guide', preElapsedSec: elapsedSec })
  }

  const enterPost = () => {
    patch({ step: 'post', postStartedAt: Date.now(), postAnswers: {}, postElapsedSec: 0 })
  }

  const submitPost = () => {
    if (!isQuizComplete(POST_QUESTIONS, session.postAnswers)) return
    const elapsedSec = Math.max(1, Math.round((Date.now() - session.postStartedAt) / 1000))
    const provisional: AssessmentSession = {
      ...session,
      step: 'report',
      postElapsedSec: elapsedSec,
    }
    const record = buildRecordFromSession(provisional)
    appendRecord(record)
    setSession({ ...provisional, recordId: record.id })
  }

  const restart = () => {
    clearSession()
    setSession(createDefaultSession())
  }

  const record = buildRecordFromSession(session)

  return (
    <div className="absolute inset-0 overflow-y-auto px-6 pb-8 pt-20 max-md:px-4 max-md:pt-[108px]">
      <div className="mx-auto w-full max-w-3xl space-y-3">
        <Stepper step={session.step} />

        <motion.div
          key={session.step}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE }}
        >
          {session.step === 'pre' && (
            <QuizRunner
              questions={PRE_QUESTIONS}
              answers={session.preAnswers}
              startedAt={session.preStartedAt}
              submitLabel="提交前测"
              hint="前测：仅凭现有经验识别 SCADA 故障特征，提交前不显示答案，完成后记录得分与用时。"
              onSelect={(qid, oi) => handleSelect('preAnswers', qid, oi)}
              onSubmit={submitPre}
            />
          )}

          {session.step === 'guide' && (
            <GuideCard
              preScore={preScore}
              onGoLab={() => setViewMode('lab')}
              onGoChallenge={() => setViewMode('challenge')}
              onNext={enterPost}
            />
          )}

          {session.step === 'post' && (
            <QuizRunner
              questions={POST_QUESTIONS}
              answers={session.postAnswers}
              startedAt={session.postStartedAt}
              submitLabel="提交后测并生成报告"
              hint="后测：同考点变式场景题，提交后立即生成学习增益对比报告卡。"
              onSelect={(qid, oi) => handleSelect('postAnswers', qid, oi)}
              onSubmit={submitPost}
            />
          )}

          {session.step === 'report' && (
            <ReportCard
              record={record}
              feedback={session.feedback}
              onFeedbackChange={(v) => patch({ feedback: v })}
              onRestart={restart}
            />
          )}
        </motion.div>
      </div>
    </div>
  )
}
