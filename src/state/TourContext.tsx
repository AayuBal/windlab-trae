// ===== 风语 WindLab · 「10 秒自动导览」状态容器 =====
// 只持有导览开关；具体时间轴编排由 3D 视口内的 AutoTour 执行（需要场景与环境控件）。

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useSimulation } from './SimulationContext'
import { useChallenge } from './ChallengeContext'

interface TourValue {
  /** 导览是否正在播放 */
  active: boolean
  start: () => void
  stop: () => void
}

const TourContext = createContext<TourValue | null>(null)

export function TourProvider({ children }: { children: ReactNode }) {
  const { setViewMode } = useSimulation()
  const { phase, exitChallenge } = useChallenge()
  const [active, setActive] = useState(false)

  const start = useCallback(() => {
    // 导览需要自由仿真舞台：先退出进行中的闯关（避免泄露隐身故障），再回到实验室
    if (phase !== 'idle') exitChallenge()
    setViewMode('lab')
    setActive(true)
  }, [phase, exitChallenge, setViewMode])

  const stop = useCallback(() => setActive(false), [])

  const value = useMemo(() => ({ active, start, stop }), [active, start, stop])

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>
}

export function useTour(): TourValue {
  const ctx = useContext(TourContext)
  if (!ctx) throw new Error('useTour must be used within TourProvider')
  return ctx
}
