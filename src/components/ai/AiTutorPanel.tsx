import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  Bot,
  ChevronLeft,
  Cpu,
  GraduationCap,
  Lightbulb,
  Link2,
  ListChecks,
  Loader2,
  Lock,
  Send,
  Sparkles,
  Target,
  Wrench,
} from 'lucide-react'
import { useSimulation } from '../../state/SimulationContext'
import { useChallenge } from '../../state/ChallengeContext'
import { isRemoteReady, loadAiConfig } from '../../lib/aiConfig'
import {
  runDiagnosis,
  type AiChatMessage,
  type AiDiagnosisCard,
  type AiEvidenceItem,
  type AiMetricStatus,
  type AiQuickAction,
  type AiView,
} from '../../lib/aiEngine'

const QUICK_ACTIONS: { id: AiQuickAction; label: string }[] = [
  { id: 'analyze', label: '帮我分析异常指标' },
  { id: 'hint', label: '给我排查提示' },
  { id: 'mechanism', label: '解释物理机理' },
]

const STATUS_DOT: Record<AiMetricStatus, string> = {
  ok: 'bg-emerald-500',
  warn: 'bg-amber-500',
  fault: 'bg-red-500',
}

const STATUS_TEXT: Record<AiMetricStatus, string> = {
  ok: 'text-emerald-400',
  warn: 'text-amber-400',
  fault: 'text-red-400',
}

function uid(): string {
  return Math.random().toString(36).slice(2, 10)
}

/** 远程引擎未返回线索时的苏格拉底式通用排查引导（不含故障名称） */
const SOCRATIC_GENERIC_CLUE =
  '请按苏格拉底式四步自主排查：① 哪些监测量越过预警/故障线？② 越限量分别指向哪个部件系统？③ 对照正常基线排除无关系统；④ 形成「部件 → 根因 → 处置」的假设并填入诊断工单。提交诊断评分后，导师再解锁完整根因排序与处置工单。'

function EvidenceSection({ evidence }: { evidence: AiEvidenceItem[] }) {
  return (
    <section className="mb-2">
      <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold text-tech-cyan">
        <Link2 className="h-3 w-3" />
        ① 异常证据链（实时值 vs 正常基线）
      </div>
      <div className="space-y-1">
        {evidence.map((e) => (
          <div key={e.label} className="flex items-center gap-2 rounded bg-scada-panel/70 px-2 py-1 ring-1 ring-scada-border/60">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_DOT[e.status]}`} />
            <span className="w-20 shrink-0 text-[10px] text-slate-400">{e.label}</span>
            <span className={`font-mono text-[11px] font-semibold ${STATUS_TEXT[e.status]}`}>{e.value}</span>
            <span className="ml-auto text-right text-[9px] text-slate-500">{e.baseline}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

function DiagnosisCardView({ card, socratic }: { card: AiDiagnosisCard; socratic: boolean }) {
  return (
    <div className="rounded-xl border border-scada-border bg-scada-bg/70 p-2.5">
      {/* 引擎标记 */}
      <div className="mb-2 flex items-center justify-between">
        <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-100">
          {card.engine === 'remote' ? (
            <Sparkles className="h-3.5 w-3.5 text-tech-cyan" />
          ) : (
            <Cpu className="h-3.5 w-3.5 text-tech-cyan" />
          )}
          {card.title}
        </span>
        <span
          className={`rounded px-1.5 py-0.5 text-[9px] font-medium ring-1 ${
            card.engine === 'remote'
              ? 'bg-tech-cyan/15 text-tech-cyan ring-tech-cyan/40'
              : 'bg-slate-500/15 text-slate-400 ring-scada-border'
          }`}
        >
          {card.engine === 'remote' ? '增强大模型' : '本地机理引擎'}
        </span>
      </div>

      {card.intro && <p className="mb-2 text-[10.5px] leading-relaxed text-slate-400">{card.intro}</p>}

      {/* 闯关苏格拉底引导态提示条 */}
      {socratic && (
        <div className="mb-2 flex items-start gap-1.5 rounded-lg bg-amber-500/10 px-2 py-1.5 text-[9.5px] leading-snug text-amber-400 ring-1 ring-amber-500/30">
          <Lock className="mt-0.5 h-3 w-3 shrink-0" />
          苏格拉底引导态：仅展示异常证据链与排查线索，故障根因排名、机理解释与处置工单在你提交诊断评分后解锁。
        </div>
      )}

      {/* ① 异常证据链（两种模式均展示） */}
      <EvidenceSection evidence={card.evidence} />

      {socratic ? (
        <>
          {/* 引导式排查线索（不泄露最终故障名称与置信度排名） */}
          <section className="mb-2">
            <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold text-tech-cyan">
              <Lightbulb className="h-3 w-3" />
              引导式排查线索
            </div>
            <p className="rounded bg-scada-panel/70 px-2 py-1.5 text-[10.5px] leading-relaxed text-slate-300 ring-1 ring-scada-border/60">
              {card.clue ?? SOCRATIC_GENERIC_CLUE}
            </p>
          </section>

          {/* 锁定占位：提交评分后解锁 */}
          <section className="rounded-lg border border-dashed border-scada-border bg-scada-bg/50 px-2.5 py-2.5 text-center">
            <Lock className="mx-auto mb-1 h-3.5 w-3.5 text-slate-500" />
            <p className="text-[10px] leading-snug text-slate-500">
              ② 疑似根因排序 · ③ 物理解释 · ④ 处置步骤已锁定
              <br />
              提交诊断评分后立即解锁完整根因与标准运维工单
            </p>
          </section>
        </>
      ) : (
        <>
          {/* ② 疑似根因排序 */}
          <section className="mb-2">
            <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold text-tech-cyan">
              <Target className="h-3 w-3" />
              ② 疑似根因排序与置信度
            </div>
            <div className="space-y-1.5">
              {card.suspects.map((s, i) => {
                const pct = Math.round(s.confidence * 100)
                return (
                  <div key={s.scenario} className="rounded bg-scada-panel/70 px-2 py-1.5 ring-1 ring-scada-border/60">
                    <div className="flex items-center justify-between text-[10.5px]">
                      <span className="flex items-center gap-1.5 font-medium text-slate-200">
                        <span className="font-mono text-slate-500">#{i + 1}</span>
                        {s.label}
                      </span>
                      <span className={`font-mono font-semibold ${i === 0 ? 'text-tech-cyan' : 'text-slate-400'}`}>
                        {pct}%
                      </span>
                    </div>
                    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-scada-bg">
                      <div
                        className={`h-full rounded-full ${i === 0 ? 'bg-tech-cyan' : 'bg-slate-600'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[9.5px] leading-snug text-slate-500">{s.reason}</p>
                  </div>
                )
              })}
            </div>
          </section>

          {/* ③ 物理解释 */}
          <section className="mb-2">
            <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold text-tech-cyan">
              <Lightbulb className="h-3 w-3" />
              ③ 物理解释
            </div>
            <p className="rounded bg-scada-panel/70 px-2 py-1.5 text-[10.5px] leading-relaxed text-slate-300 ring-1 ring-scada-border/60">
              {card.mechanism}
            </p>
          </section>

          {/* ④ 处置步骤 */}
          <section>
            <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold text-tech-cyan">
              <ListChecks className="h-3 w-3" />
              ④ 建议处置步骤
            </div>
            <ol className="space-y-1">
              {card.actions.map((a, i) => (
                <li key={i} className="flex gap-1.5 text-[10.5px] leading-snug text-slate-300">
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-tech-cyan/15 text-[9px] font-bold text-tech-cyan">
                    {i + 1}
                  </span>
                  {a}
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
    </div>
  )
}

export default function AiTutorPanel() {
  const { selectedTurbine } = useSimulation()
  const { stealth } = useChallenge()
  const [view, setView] = useState<AiView>('beginner')
  const [collapsed, setCollapsed] = useState(false)
  const [messages, setMessages] = useState<AiChatMessage[]>([
    {
      id: uid(),
      role: 'assistant',
      ts: Date.now(),
      text: '你好，我是 AI 诊断导师。可点击下方快捷按钮，或输入关键词（如「齿轮箱温度」「偏航」「IGBT」）提问，我会结合当前机组实时遥测给出结构化诊断。',
    },
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  const remoteReady = isRemoteReady(loadAiConfig())

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, loading])

  const ask = async (action: AiQuickAction | 'ask', query: string) => {
    if (loading) return
    const userMsg: AiChatMessage = {
      id: uid(),
      role: 'user',
      ts: Date.now(),
      text: action === 'ask' ? query : QUICK_ACTIONS.find((q) => q.id === action)?.label ?? query,
    }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setLoading(true)
    try {
      const out = await runDiagnosis({
        turbineId: selectedTurbine.id,
        latest: selectedTurbine.latest,
        history: selectedTurbine.history,
        view,
        action,
        query,
        config: loadAiConfig(),
      })
      setMessages((prev) => [
        ...prev,
        {
          id: uid(),
          role: 'assistant',
          ts: Date.now(),
          card: out.card,
          fellBack: out.fellBack,
          fallbackReason: out.fallbackReason,
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  if (collapsed) {
    return (
      <button
        onClick={() => setCollapsed(false)}
        className="flex h-full w-10 shrink-0 flex-col items-center gap-3 rounded-xl border border-scada-border bg-scada-panel/70 py-3 transition hover:border-tech-cyan/50"
        title="展开 AI 诊断导师"
      >
        <Bot className="h-5 w-5 text-tech-cyan" />
        <span
          className="text-[11px] font-medium tracking-widest text-slate-400"
          style={{ writingMode: 'vertical-rl' }}
        >
          AI 诊断导师
        </span>
      </button>
    )
  }

  return (
    <div className="flex h-full w-[330px] shrink-0 flex-col rounded-xl border border-scada-border bg-scada-panel/70">
      {/* 头部：标题 + 视角切换 + 收起 */}
      <div className="border-b border-scada-border px-3 py-2">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-100">
            <Bot className="h-4 w-4 text-tech-cyan" />
            AI 诊断导师
          </span>
          <button
            onClick={() => setCollapsed(true)}
            className="rounded p-1 text-slate-400 transition hover:bg-scada-border hover:text-slate-200"
            title="收起面板"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>

        {/* 视角切换 */}
        <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg bg-scada-bg p-0.5 ring-1 ring-scada-border">
          {(
            [
              { id: 'beginner' as AiView, label: '新手科普视角', icon: GraduationCap },
              { id: 'engineer' as AiView, label: '工程师视角', icon: Wrench },
            ]
          ).map((v) => {
            const Icon = v.icon
            const active = view === v.id
            return (
              <button
                key={v.id}
                onClick={() => setView(v.id)}
                className={`flex items-center justify-center gap-1 rounded-md py-1 text-[10px] font-medium transition ${
                  active ? 'bg-tech-cyan/15 text-tech-cyan ring-1 ring-tech-cyan/40' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3 w-3" />
                {v.label}
              </button>
            )
          })}
        </div>

        {/* 引擎状态 */}
        <div className="mt-1.5 flex items-center gap-1 text-[9.5px] text-slate-500">
          <Activity className="h-3 w-3" />
          当前引擎：
          <span className={remoteReady ? 'text-tech-cyan' : 'text-slate-400'}>
            {remoteReady ? '增强大模型（失败自动回退本地）' : '本地结构化机理推理（免 Key）'}
          </span>
        </div>
      </div>

      {/* 消息流 */}
      <div ref={scrollRef} className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-2.5 py-2.5">
        {messages.map((m) =>
          m.role === 'user' ? (
            <div key={m.id} className="flex justify-end">
              <div className="max-w-[85%] rounded-lg rounded-br-sm bg-tech-cyan/15 px-2.5 py-1.5 text-[10.5px] text-tech-cyan ring-1 ring-tech-cyan/30">
                {m.text}
              </div>
            </div>
          ) : (
            <div key={m.id} className="space-y-1.5">
              {m.text && (
                <div className="rounded-lg bg-scada-bg/70 px-2.5 py-1.5 text-[10.5px] leading-relaxed text-slate-300 ring-1 ring-scada-border">
                  {m.text}
                </div>
              )}
              {m.fellBack && (
                <div className="flex items-start gap-1.5 rounded-lg bg-amber-500/10 px-2 py-1.5 text-[9.5px] leading-snug text-amber-400 ring-1 ring-amber-500/30">
                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                  远程引擎调用失败（{m.fallbackReason ?? '网络或配置异常'}），已平滑切换至本地机理引擎，诊断不中断。
                </div>
              )}
              {m.card && <DiagnosisCardView card={m.card} socratic={stealth} />}
            </div>
          ),
        )}
        {loading && (
          <div className="flex items-center gap-2 rounded-lg bg-scada-bg/70 px-3 py-2 text-[10.5px] text-slate-400 ring-1 ring-scada-border">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-tech-cyan" />
            正在读取实时遥测并进行机理推理…
          </div>
        )}
      </div>

      {/* 快捷按钮 */}
      <div className="flex flex-wrap gap-1 px-2.5 pb-1.5">
        {QUICK_ACTIONS.map((q) => (
          <button
            key={q.id}
            disabled={loading}
            onClick={() => ask(q.id, '')}
            className="rounded-full bg-scada-bg px-2 py-1 text-[9.5px] text-slate-300 ring-1 ring-scada-border transition hover:border-tech-cyan/50 hover:text-tech-cyan disabled:opacity-50"
          >
            {q.label}
          </button>
        ))}
      </div>

      {/* 自由输入 */}
      <div className="flex items-center gap-1.5 border-t border-scada-border p-2.5">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && input.trim()) ask('ask', input.trim())
          }}
          placeholder="输入关键词自由追问…"
          className="min-w-0 flex-1 rounded-md border border-scada-border bg-scada-bg px-2.5 py-1.5 text-[11px] text-slate-200 outline-none placeholder:text-slate-600 focus:border-tech-cyan/60"
        />
        <button
          disabled={loading || !input.trim()}
          onClick={() => ask('ask', input.trim())}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-tech-cyan/20 text-tech-cyan ring-1 ring-tech-cyan/40 transition hover:bg-tech-cyan/30 disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}
