// ===== 风语 WindLab · 共享类型 =====

/** 5 种运行情景（S0 正常 + 4 类经典故障） */
export type ScenarioId = 'S0' | 'S1' | 'S2' | 'S3' | 'S4'

/** 机舱内部可交互部件 */
export type PartId = 'blades' | 'shaft' | 'gearbox' | 'generator' | 'yaw'

export type TurbineStatus = 'normal' | 'warning' | 'fault'

export type ViewMode = 'lab' | 'challenge' | 'assessment'

/** 单个 SCADA 采样点（1Hz 生成） */
export interface ScadaPoint {
  t: number // 时间戳 ms
  windSpeed: number // m/s
  theoreticalPower: number // kW
  actualPower: number // kW
  gearboxTemp: number // °C
  vibration: number // mm/s
  yawError: number // °
  igbtTemp: number // °C
  rotorSpeed: number // rpm
}

/** 单台风机运行状态 */
export interface TurbineState {
  id: string // WT-01 ...
  name: string
  scenario: ScenarioId
  scenarioStart: number // 情景注入时间戳 ms
  status: TurbineStatus
  health: number // 0-100
  latest: ScadaPoint | null
  history: ScadaPoint[] // 最近 30s 滚动窗口
  /** 上一采样点的阈值越限状态，用于告警边沿检测 */
  prevBreach: Record<string, boolean>
}

export type AlarmLevel = 'info' | 'warning' | 'fault'

export interface Alarm {
  id: string
  t: number
  turbine: string
  level: AlarmLevel
  part: PartId | 'system'
  code: string
  message: string
}

/** 情景元信息（展示用） */
export interface ScenarioMeta {
  id: ScenarioId
  label: string
  short: string
  color: string
  part: PartId
  desc: string
}
