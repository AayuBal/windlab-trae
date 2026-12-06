// ===== 风语 WindLab · 故障诊断闯关状态容器 =====
// 负责随机抽题、静默注入隐藏故障、计时、提交评分、工单生成与重开/退出。

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useSimulation } from './SimulationContext'
import {
  buildMarkdownWorkOrder,
  drawChallengeCase,
  makeOrderNo,
  scoreChallenge,
  takeEvidence,
  type ChallengeAnswers,
  type ChallengeCase,
  type ChallengeResult,
  type FaultScenarioId,
} from '../lib/diagnosis'

export type ChallengePhase = 'idle' | 'running' | 'submitted'

const EMPTY_ANSWERS: ChallengeAnswers = { part: null, root: null, measure: null }

interface SubmissionRecord {
  result: ChallengeResult
  orderNo: string
  markdown: string
  startedAt: number
  submittedAt: number
  elapsedSec: number
}

interface ChallengeValue {
  phase: ChallengePhase
  challengeCase: ChallengeCase | null
  answers: ChallengeAnswers
  submission: SubmissionRecord | null
  /** 闯关隐身模式：运行中隐藏一切故障名称提示 */
  stealth: boolean
  startChallenge: () => void
  updateAnswers: (patch: Partial<ChallengeAnswers>) => void
  submitChallenge: () => void
  nextChallenge: () => void
  exitChallenge: () => void
  /** 实时闯关用时（秒） */
  liveElapsedSec: number
}

const ChallengeContext = createContext<ChallengeValue | null>(null)

export function ChallengeProvider({ children }: { children: ReactNode }) {
  const { turbines, injectScenarioAt, selectTurbine, setViewMode, viewMode } =
    useSimulation()
  const [phase, setPhase] = useState<ChallengePhase>('idle')
  const [challengeCase, setChallengeCase] = useState<ChallengeCase | null>(null)
  const [answers, setAnswers] = useState<ChallengeAnswers>(EMPTY_ANSWERS)
  const [submission, setSubmission] = useState<SubmissionRecord | null>(null)
  const [startedAt, setStartedAt] = useState<number>(0)

  const turbinesRef = useRef(turbines)
  turbinesRef.current = turbines

  const clearFault = useCallback(
    (turbineId: string) => {
      injectScenarioAt(turbineId, 'S0', true)
    },
    [injectScenarioAt],
  )

  const startChallenge = useCallback(() => {
    const ids = turbinesRef.current.map((t) => t.id)
    const next = drawChallengeCase(ids)
    // 静默注入：不产生“注入故障”告警，避免泄露答案
    injectScenarioAt(next.turbineId, next.scenario, true)
    selectTurbine(next.turbineId)
    setChallengeCase(next)
    setAnswers(EMPTY_ANSWERS)
    setSubmission(null)
    setStartedAt(Date.now())
    setPhase('running')
  }, [injectScenarioAt, selectTurbine])

  const updateAnswers = useCallback((patch: Partial<ChallengeAnswers>) => {
    setAnswers((prev) => ({ ...prev, ...patch }))
  }, [])

  const submitChallenge = useCallback(() => {
    const current = challengeCase
    if (!current) return
    if (!answers.part || !answers.root || !answers.measure) return
    const target = turbinesRef.current.find((t) => t.id === current.turbineId)
    const result = scoreChallenge(current.scenario as FaultScenarioId, answers)
    const submittedAt = Date.now()
    const elapsedSec = Math.max(1, Math.round((submittedAt - startedAt) / 1000))
    const orderNo = makeOrderNo(submittedAt)
    const evidence = target ? takeEvidence(target.latest, target.history) : null
    const markdown = buildMarkdownWorkOrder({
      orderNo,
      turbineId: current.turbineId,
      scenario: current.scenario as FaultScenarioId,
      startedAt,
      submittedAt,
      elapsedSec,
      answers,
      result,
      evidence,
    })
    setSubmission({ result, orderNo, markdown, startedAt, submittedAt, elapsedSec })
    setPhase('submitted')
  }, [challengeCase, answers, startedAt])

  const nextChallenge = useCallback(() => {
    if (challengeCase) clearFault(challengeCase.turbineId)
    startChallenge()
  }, [challengeCase, clearFault, startChallenge])

  const exitChallenge = useCallback(() => {
    if (challengeCase) clearFault(challengeCase.turbineId)
    setChallengeCase(null)
    setAnswers(EMPTY_ANSWERS)
    setSubmission(null)
    setPhase('idle')
    setViewMode('lab')
  }, [challengeCase, clearFault, setViewMode])

  const liveElapsedSec = useMemo(() => {
    if (phase !== 'running' || !startedAt) return 0
    return Math.max(0, Math.round((Date.now() - startedAt) / 1000))
    // 仿真 1Hz 刷新会驱动重渲染，此处仅在渲染期取值
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, startedAt, turbines])

  const value: ChallengeValue = {
    phase,
    challengeCase,
    answers,
    submission,
    stealth: phase === 'running' && viewMode === 'challenge',
    startChallenge,
    updateAnswers,
    submitChallenge,
    nextChallenge,
    exitChallenge,
    liveElapsedSec,
  }

  return <ChallengeContext.Provider value={value}>{children}</ChallengeContext.Provider>
}

export function useChallenge(): ChallengeValue {
  const ctx = useContext(ChallengeContext)
  if (!ctx) throw new Error('useChallenge must be used within ChallengeProvider')
  return ctx
}
