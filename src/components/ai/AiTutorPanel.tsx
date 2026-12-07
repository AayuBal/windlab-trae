import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Activity,
  AlertTriangle,
  ClipboardList,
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

const SPRING = { type: 'spring', stiffness: 380, damping: 32 } as const

const QUICK_ACTIONS: { id: AiQuickAction; label: string }[] = [
  { id: 'analyze', label: '帮我分析异常指标' },
  { id: 'hint', label: '给我排查提示' },
  { id: 'mechanism', label: '解释物理机理' },
]

const STATUS_DOT: Record<AiMetricStatus, string> = {
  ok: 'bg-emerald-400',
  warn: 'bg-amber-400',
  fault: 'bg-red-400',
}

const STATUS_TEXT: Record<AiMetricStatus, string> = {
  ok: 'text-zinc-200',
  warn: 'text-amber-400',
  fault: 'text-red-400',
}

function uid(): string {
  return Math.random().toString(36).slice(2, 10)
}

/** 远程引擎未返回线索时的苏格拉底式通用排查引导（不含故障名称） */
const SOCRATIC_GENERIC_CLUE =
  '请按苏格拉底式四步自主排查：① 哪些监测量越过预警/故障线？② 越限量分别指向哪个部件系统？③ 对照正常基线排除无关系统；④ 形成「部件 → 根因 → 处置」的假设并填入诊断工单。提交诊断评分后，导师再解锁完整根因排序与处置工单。'

function SectionTitle({ icon, children }: { icon: typeof Link2; children: string }) {
  const Icon = icon
  return (
    <div className="mb-1 flex items-center gap-1 text-[11px] font-medium text-zinc-400">
      <Icon className="h-3 w-3 text-zinc-500" />
      {children}
    </div>
  )
}

function EvidenceSection({ evidence }: { evidence: AiEvidenceItem[] }) {
  return (
    <section className="mb-2.5">
      <SectionTitle icon={Link2}>① 异常证据链（实时值 vs 正常基线）</SectionTitle>
      <div className="space-y-1">
        {evidence.map((e) => (
          <div
            key={e.label}
            className="flex items-center gap-2 rounded-lg bg-white/[0.03] px-2 py-1.5"
          >
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_DOT[e.status]}`} />
            <span className="w-20 shrink-0 text-[11px] text-zinc-500">{e.label}</span>
            <span
              className={`font-mono text-[11.5px] font-semibold tabular-nums ${STATUS_TEXT[e.status]}`}
            >
              {e.value}
            </span>
            <span className="ml-auto text-right text-[10px] text-zinc-600">{e.baseline}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

function DiagnosisCardView({ card, socratic }: { card: AiDiagnosisCard; socratic: boolean }) {
  return (
    <div className="rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/[0.06]">
      {/* 引擎标记 */}
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1 text-[12px] font-semibold text-zinc-100">
          {card.engine === 'remote' ? (
            <Sparkles className="h-3.5 w-3.5 text-zinc-300" />
          ) : (
            <Cpu className="h-3.5 w-3.5 text-zinc-400" />
          )}
          {card.title}
        </span>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ${
            card.engine === 'remote'
              ? 'text-zinc-100 ring-white/20'
              : 'text-zinc-500 ring-white/[0.08]'
          }`}
        >
          {card.engine === 'remote' ? '增强大模型' : '本地机理引擎'}
        </span>
      </div>

      {card.intro && (
        <p className="mb-2 text-[11px] leading-relaxed text-zinc-400">{card.intro}</p>
      )}

      {/* 闯关苏格拉底引导态提示条 */}
      {socratic && (
        <div className="mb-2.5 flex items-start gap-1.5 rounded-lg bg-amber-400/10 px-2 py-1.5 text-[10.5px] leading-snug text-amber-400 ring-1 ring-amber-400/25">
          <Lock className="mt-0.5 h-3 w-3 shrink-0" />
          苏格拉底引导态：仅展示异常证据链与排查线索，故障根因排名、机理解释与处置工单在你提交诊断评分后解锁。
        </div>
      )}

      {/* ① 异常证据链（两种模式均展示） */}
      <EvidenceSection evidence={card.evidence} />

      {socratic ? (
        <>
          {/* 引导式排查线索（不泄露最终故障名称与置信度排名） */}
          <section className="mb-2.5">
            <SectionTitle icon={Lightbulb}>引导式排查线索</SectionTitle>
            <p className="rounded-lg bg-white/[0.03] px-2 py-1.5 text-[11px] leading-relaxed text-zinc-300">
              {card.clue ?? SOCRATIC_GENERIC_CLUE}
            </p>
          </section>

          {/* 锁定占位：提交评分后解锁 */}
          <section className="rounded-lg border border-dashed border-white/[0.10] px-2.5 py-2.5 text-center">
            <Lock className="mx-auto mb-1 h-3.5 w-3.5 text-zinc-600" />
            <p className="text-[10.5px] leading-snug text-zinc-500">
              ② 疑似根因排序 · ③ 物理解释 · ④ 处置步骤已锁定
              <br />
              提交诊断评分后立即解锁完整根因与标准运维工单
            </p>
          </section>
        </>
      ) : (
        <>
          {/* ② 疑似根因排序 */}
          <section className="mb-2.5">
            <SectionTitle icon={Target}>② 疑似根因排序与置信度</SectionTitle>
            <div className="space-y-1.5">
              {card.suspects.map((s, i) => {
                const pct = Math.round(s.confidence * 100)
                return (
                  <div key={s.scenario} className="rounded-lg bg-white/[0.03] px-2 py-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1.5 font-medium text-zinc-200">
                        <span className="font-mono text-zinc-600">#{i + 1}</span>
                        {s.label}
                      </span>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          i === 0 ? 'text-zinc-50' : 'text-zinc-500'
                        }`}
                      >
                        {pct}%
                      </span>
                    </div>
                    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className={`h-full rounded-full ${i === 0 ? 'bg-zinc-100' : 'bg-zinc-600'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[10px] leading-snug text-zinc-500">{s.reason}</p>
                  </div>
                )
              })}
            </div>
          </section>

          {/* ③ 物理解释 */}
          <section className="mb-2.5">
            <SectionTitle icon={Lightbulb}>③ 物理解释</SectionTitle>
            <p className="rounded-lg bg-white/[0.03] px-2 py-1.5 text-[11px] leading-relaxed text-zinc-300">
              {card.mechanism}
            </p>
          </section>

          {/* ④ 处置步骤 */}
          <section>
            <SectionTitle icon={ListChecks}>④ 建议处置步骤</SectionTitle>
            <ol className="space-y-1">
              {card.actions.map((a, i) => (
                <li key={i} className="flex gap-1.5 text-[11px] leading-snug text-zinc-300">
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-[9px] font-semibold text-zinc-300">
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

export default function AiTutorPanel({
  onOpenForm,
}: {
  onOpenForm?: () => void
}) {
  const { selectedTurbine } = useSimulation()
  const { stealth } = useChallenge()
  const [view, setView] = useState<AiView>('beginner')
  const [messages, setMessages] = useState<AiChatMessage[]>([
    {
      id: uid(),
      role: 'assistant',
      ts: Date.now(),
      text: stealth
        ? '你好，我是 AI 诊断导师。当前处于闯关苏格拉底引导态，我只会展示异常证据链与排查线索，故障名称、根因排名与处置工单将在你提交诊断评分后解锁。先观察曲线和 3D 现象，再点击下方快捷按钮提问。'
        : '你好，我是 AI 诊断导师。可点击下方快捷按钮，或输入关键词（如「齿轮箱温度」「偏航」「IGBT」）提问，我会结合当前机组实时遥测给出结构化诊断。',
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

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* 视角切换（layoutId 弹簧滑块）+ 引擎状态 */}
      <div className="px-1 pb-2">
        <div className="grid grid-cols-2 gap-0.5 rounded-full bg-white/[0.04] p-0.5 ring-1 ring-white/[0.06]">
          {(
            [
              { id: 'beginner' as AiView, label: '新手科普视角', icon: GraduationCap },
              { id: 'engineer' as AiView, label: '工程师视角', icon: Wrench },
            ]
          ).map((v) => {
            const Icon = v.icon
            const active = view === v.id
            return (
              <motion.button
                key={v.id}
                whileTap={{ scale: 0.97 }}
                onClick={() => setView(v.id)}
                className="relative flex items-center justify-center gap-1 rounded-full py-1 text-[11px] font-medium"
              >
                {active && (
                  <motion.span
                    layoutId="ai-view-pill"
                    transition={SPRING}
                    className="absolute inset-0 rounded-full bg-white/[0.10] ring-1 ring-white/[0.14]"
                  />
                )}
                <Icon
                  className={`relative h-3 w-3 ${active ? 'text-zinc-100' : 'text-zinc-500'}`}
                />
                <span className={`relative ${active ? 'text-zinc-50' : 'text-zinc-400'}`}>
                  {v.label}
                </span>
              </motion.button>
            )
          })}
        </div>

        <div className="mt-1.5 flex items-center gap-1 px-1 text-[10.5px] text-zinc-600">
          <Activity className="h-3 w-3" />
          当前引擎：
          <span className={remoteReady ? 'text-zinc-300' : 'text-zinc-500'}>
            {remoteReady ? '增强大模型（失败自动回退本地）' : '本地结构化机理推理（免 Key）'}
          </span>
        </div>
      </div>

      {/* 消息流 */}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-1 py-1"
      >
        {messages.map((m) =>
          m.role === 'user' ? (
            <div key={m.id} className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-white/[0.09] px-2.5 py-1.5 text-[11px] text-zinc-100">
                {m.text}
              </div>
            </div>
          ) : (
            <div key={m.id} className="space-y-1.5">
              {m.text && (
                <div className="rounded-2xl bg-white/[0.03] px-2.5 py-1.5 text-[11px] leading-relaxed text-zinc-300">
                  {m.text}
                </div>
              )}
              {m.fellBack && (
                <div className="flex items-start gap-1.5 rounded-lg bg-amber-400/10 px-2 py-1.5 text-[10.5px] leading-snug text-amber-400 ring-1 ring-amber-400/25">
                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                  远程引擎调用失败（{m.fallbackReason ?? '网络或配置异常'}），已平滑切换至本地机理引擎，诊断不中断。
                </div>
              )}
              {m.card && <DiagnosisCardView card={m.card} socratic={stealth} />}
            </div>
          ),
        )}
        {loading && (
          <div className="flex items-center gap-2 rounded-2xl bg-white/[0.03] px-3 py-2 text-[11px] text-zinc-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-400" />
            正在读取实时遥测并进行机理推理…
          </div>
        )}
      </div>

      {/* 快捷按钮 */}
      <div className="flex flex-wrap gap-1 px-1 pb-1.5">
        {QUICK_ACTIONS.map((q) => (
          <button
            key={q.id}
            disabled={loading}
            onClick={() => ask(q.id, '')}
            className="rounded-full bg-white/[0.04] px-2.5 py-1 text-[10.5px] text-zinc-400 ring-1 ring-white/[0.08] transition-colors hover:text-zinc-100 disabled:opacity-50"
          >
            {q.label}
          </button>
        ))}
      </div>

      {/* 闯关苏格拉底态：工单快捷入口 */}
      {stealth && onOpenForm && (
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={onOpenForm}
          className="mx-1 mb-1.5 flex items-center justify-center gap-1.5 rounded-xl bg-amber-400/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-300 ring-1 ring-amber-400/25 transition-colors hover:bg-amber-400/15"
        >
          <ClipboardList className="h-3.5 w-3.5" />
          已有结论？去填写诊断工单 →
        </motion.button>
      )}

      {/* 自由输入 */}
      <div className="flex items-center gap-1.5 px-1 pt-1.5">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && input.trim()) ask('ask', input.trim())
          }}
          placeholder="输入关键词自由追问…"
          className="min-w-0 flex-1 rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-[11px] text-zinc-100 outline-none transition-colors placeholder:text-zinc-600 focus:border-white/25"
        />
        <motion.button
          whileTap={{ scale: 0.97 }}
          disabled={loading || !input.trim()}
          onClick={() => ask('ask', input.trim())}
          aria-label="发送"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-900 transition-colors hover:bg-white disabled:opacity-30"
        >
          <Send className="h-3.5 w-3.5" />
        </motion.button>
      </div>
    </div>
  )
}
