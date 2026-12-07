// ===== 风语 WindLab · 仿真状态容器 =====
// 单一数据源：5 台风机 1Hz 滚动更新，全局风速，告警流，3D 视口交互状态。

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  computeHealth,
  computeReadings,
  computeStatus,
  evaluateBreaches,
  getScenario,
  THRESHOLDS,
  WIND_MAX,
  WIND_MIN,
} from '../lib/physics'
import type {
  Alarm,
  AlarmLevel,
  PartId,
  ScadaPoint,
  ScenarioId,
  TurbineState,
  ViewMode,
} from '../types'

const HISTORY_SECONDS = 30
const MAX_ALARMS = 60

const TURBINE_IDS = ['WT-01', 'WT-02', 'WT-03', 'WT-04', 'WT-05']

function makeTurbine(id: string): TurbineState {
  return {
    id,
    name: `${id} 号机组`,
    scenario: 'S0',
    scenarioStart: Date.now(),
    status: 'normal',
    health: 100,
    latest: null,
    history: [],
    prevBreach: {},
  }
}

/** 告警模板：越限键 → 告警内容 */
const ALARM_TEMPLATES: Record<
  string,
  { level: AlarmLevel; part: PartId | 'system'; code: string; msg: string }
> = {
  gearboxTempWarn: {
    level: 'warning',
    part: 'gearbox',
    code: 'GB-T-WARN',
    msg: `齿轮箱油温超预警阈值 ${THRESHOLDS.gearboxTempWarn}°C`,
  },
  gearboxTempFault: {
    level: 'fault',
    part: 'gearbox',
    code: 'GB-T-FAULT',
    msg: `齿轮箱油温超严重阈值 ${THRESHOLDS.gearboxTempFault}°C`,
  },
  vibWarn: {
    level: 'warning',
    part: 'shaft',
    code: 'VIB-WARN',
    msg: `主轴振动超预警阈值 ${THRESHOLDS.vibWarn} mm/s`,
  },
  vibFault: {
    level: 'fault',
    part: 'shaft',
    code: 'VIB-FAULT',
    msg: `主轴振动超严重阈值 ${THRESHOLDS.vibFault} mm/s`,
  },
  yawWarn: {
    level: 'warning',
    part: 'yaw',
    code: 'YAW-WARN',
    msg: `偏航对风误差超预警 ${THRESHOLDS.yawWarn}°`,
  },
  yawFault: {
    level: 'fault',
    part: 'yaw',
    code: 'YAW-FAULT',
    msg: `偏航对风误差超严重阈值 ${THRESHOLDS.yawFault}°`,
  },
  igbtWarn: {
    level: 'warning',
    part: 'generator',
    code: 'IGBT-WARN',
    msg: `IGBT 温度超预警 ${THRESHOLDS.igbtWarn}°C`,
  },
  igbtFault: {
    level: 'fault',
    part: 'generator',
    code: 'IGBT-FAULT',
    msg: `IGBT 温度超严重阈值 ${THRESHOLDS.igbtFault}°C`,
  },
  efficiencyWarn: {
    level: 'warning',
    part: 'system',
    code: 'EFF-WARN',
    msg: `功率效率低于预警线 ${(THRESHOLDS.efficiencyWarn * 100).toFixed(0)}%`,
  },
  efficiencyFault: {
    level: 'fault',
    part: 'system',
    code: 'EFF-FAULT',
    msg: `功率效率低于故障线 ${(THRESHOLDS.efficiencyFault * 100).toFixed(0)}%`,
  },
}

function uid(): string {
  return Math.random().toString(36).slice(2, 10)
}

interface SimulationValue {
  turbines: TurbineState[]
  selectedTurbineId: string
  selectedTurbine: TurbineState
  windSpeed: number
  running: boolean
  perspective: boolean
  selectedPart: PartId | null
  alarms: Alarm[]
  viewMode: ViewMode
  setViewMode: (m: ViewMode) => void
  selectTurbine: (id: string) => void
  setWindSpeed: (v: number) => void
  toggleRunning: () => void
  setPerspective: (on: boolean) => void
  setSelectedPart: (p: PartId | null) => void
  injectScenario: (id: ScenarioId) => void
  /** 用户通过界面注入故障情景的累计次数（新手引导用，不影响任何业务逻辑） */
  injectCount: number
  /** 对指定机组注入情景；silent=true 时不写注入类告警（闯关模式隐藏答案用） */
  injectScenarioAt: (turbineId: string, id: ScenarioId, silent?: boolean) => void
}

const SimulationContext = createContext<SimulationValue | null>(null)

export function SimulationProvider({ children }: { children: ReactNode }) {
  const [turbines, setTurbines] = useState<TurbineState[]>(() =>
    TURBINE_IDS.map(makeTurbine),
  )
  const [selectedTurbineId, setSelectedTurbineId] = useState<string>('WT-01')
  const [windSpeed, setWindSpeedState] = useState<number>(9)
  const [running, setRunning] = useState<boolean>(true)
  const [perspective, setPerspective] = useState<boolean>(false)
  const [selectedPart, setSelectedPart] = useState<PartId | null>(null)
  const [alarms, setAlarms] = useState<Alarm[]>([])
  const [viewMode, setViewMode] = useState<ViewMode>('lab')
  const [injectCount, setInjectCount] = useState<number>(0)

  // refs 供 interval 读取最新值，避免闭包陈旧
  const turbinesRef = useRef(turbines)
  const windSpeedRef = useRef(windSpeed)
  const runningRef = useRef(running)
  turbinesRef.current = turbines
  windSpeedRef.current = windSpeed
  runningRef.current = running

  const setWindSpeed = useCallback((v: number) => {
    const clamped = Math.max(WIND_MIN, Math.min(WIND_MAX, v))
    setWindSpeedState(clamped)
  }, [])

  const selectTurbine = useCallback((id: string) => {
    setSelectedTurbineId(id)
    setSelectedPart(null)
  }, [])

  const toggleRunning = useCallback(() => setRunning((r) => !r), [])

  const injectScenarioAt = useCallback(
    (turbineId: string, id: ScenarioId, silent = false) => {
      const meta = getScenario(id)
      const now = Date.now()
      setTurbines((prev) =>
        prev.map((t) =>
          t.id === turbineId
            ? {
                ...t,
                scenario: id,
                scenarioStart: now,
                // 注入新情景时重置越限基线，使告警重新边沿触发
                prevBreach: {},
              }
            : t,
        ),
      )
      if (silent) return
      const level: AlarmLevel = id === 'S0' ? 'info' : 'fault'
      const newAlarm: Alarm = {
        id: uid(),
        t: now,
        turbine: turbineId,
        level,
        part: meta.part,
        code: id,
        message:
          id === 'S0'
            ? `${turbineId} 已恢复正常运行（S0）`
            : `${turbineId} 注入故障：${meta.label}（${id}）`,
      }
      setAlarms((prev) => [newAlarm, ...prev].slice(0, MAX_ALARMS))
    },
    [],
  )

  const injectScenario = useCallback(
    (id: ScenarioId) => {
      injectScenarioAt(selectedTurbineId, id, false)
      if (id !== 'S0') setInjectCount((c) => c + 1)
    },
    [injectScenarioAt, selectedTurbineId],
  )

  // 1Hz 仿真主循环
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!runningRef.current) return
      const now = Date.now()
      const ws = windSpeedRef.current
      const prev = turbinesRef.current
      const nextAlarms: Alarm[] = []

      const next = prev.map((t) => {
        const elapsed = (now - t.scenarioStart) / 1000
        const r = computeReadings(ws, t.scenario, elapsed)
        const point: ScadaPoint = { t: now, windSpeed: ws, ...r }
        const history = [...t.history, point].slice(-HISTORY_SECONDS)
        const breach = evaluateBreaches(point)

        // 上升沿检测 → 产生告警
        Object.keys(breach).forEach((key) => {
          if (breach[key] && !t.prevBreach[key]) {
            const tpl = ALARM_TEMPLATES[key]
            if (tpl) {
              nextAlarms.push({
                id: uid(),
                t: now,
                turbine: t.id,
                level: tpl.level,
                part: tpl.part,
                code: tpl.code,
                message: tpl.msg,
              })
            }
          }
        })

        return {
          ...t,
          latest: point,
          history,
          prevBreach: breach,
          status: computeStatus(point),
          health: computeHealth(point),
        }
      })

      turbinesRef.current = next
      setTurbines(next)
      if (nextAlarms.length > 0) {
        setAlarms((a) => [...nextAlarms.reverse(), ...a].slice(0, MAX_ALARMS))
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const selectedTurbine = useMemo(
    () => turbines.find((t) => t.id === selectedTurbineId) ?? turbines[0],
    [turbines, selectedTurbineId],
  )

  const value: SimulationValue = {
    turbines,
    selectedTurbineId,
    selectedTurbine,
    windSpeed,
    running,
    perspective,
    selectedPart,
    alarms,
    viewMode,
    setViewMode,
    selectTurbine,
    setWindSpeed,
    toggleRunning,
    setPerspective,
    setSelectedPart,
    injectScenario,
    injectCount,
    injectScenarioAt,
  }

  return (
    <SimulationContext.Provider value={value}>
      {children}
    </SimulationContext.Provider>
  )
}

export function useSimulation(): SimulationValue {
  const ctx = useContext(SimulationContext)
  if (!ctx) throw new Error('useSimulation must be used within SimulationProvider')
  return ctx
}
