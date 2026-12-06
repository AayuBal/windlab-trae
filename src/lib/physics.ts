// ===== 风语 WindLab · 公开机理物理引擎 =====
// 所有指标基于公开 6MW 风机物理量级合成，不含真实企业数据。

import type { PartId, ScadaPoint, ScenarioId, ScenarioMeta, TurbineStatus } from '../types'

/** 切入 / 额定 / 切出风速（m/s），单机额定功率（kW） */
export const CUT_IN = 3
export const RATED_WIND = 12
export const CUT_OUT = 22
export const RATED_POWER = 6000

export const WIND_MIN = 3
export const WIND_MAX = 22

/** 告警阈值（SCADA 规范） */
export const THRESHOLDS = {
  gearboxTempWarn: 80,
  gearboxTempFault: 88,
  vibWarn: 3.5,
  vibFault: 5.0,
  yawWarn: 12,
  yawFault: 18,
  igbtWarn: 85,
  igbtFault: 95,
  efficiencyWarn: 0.82,
  efficiencyFault: 0.72,
} as const

/** 情景元信息 */
export const SCENARIOS: ScenarioMeta[] = [
  {
    id: 'S0',
    label: '正常运行',
    short: 'S0 正常',
    color: '#10B981',
    part: 'system' as PartId,
    desc: '理论功率分段三次方曲线，油温 55–68°C，振动 1.2–2.2 mm/s，偏航 <3°。',
  },
  {
    id: 'S1',
    label: '齿轮箱轴承过热',
    short: 'S1 齿轮箱过热',
    color: '#F59E0B',
    part: 'gearbox',
    desc: '油温阶梯攀升至 85–98°C，主轴振动升至 4.8–7.2 mm/s，功率小幅下降 5–10%。',
  },
  {
    id: 'S2',
    label: '叶片结冰降效',
    short: 'S2 叶片结冰',
    color: '#38BDF8',
    part: 'blades',
    desc: '实际功率比理论低 30–45%（曲线劈叉），气动不平衡致振动升至 3.8–5.5 mm/s。',
  },
  {
    id: 'S3',
    label: '偏航对风偏差',
    short: 'S3 偏航偏差',
    color: '#F59E0B',
    part: 'yaw',
    desc: '偏航误差达 18–28°，机舱肉眼可见歪斜，功率降 18–25% 且波浪起伏。',
  },
  {
    id: 'S4',
    label: '变流器模块异常',
    short: 'S4 变流器异常',
    color: '#EF4444',
    part: 'generator',
    desc: 'IGBT 温度飙升至 95–115°C，实际功率剧烈高频锯齿毛刺与瞬间骤降。',
  },
]

export function getScenario(id: ScenarioId): ScenarioMeta {
  return SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0]
}

// ---------- 基础工具 ----------
const rand = (amp: number) => (Math.random() - 0.5) * 2 * amp
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/**
 * 理论功率（kW）：分段三次方曲线
 * v < 3 → 0（未切入）；3–12 → 三次方爬升；12–22 → 满发 6000；>22 → 0（切出）
 */
export function theoreticalPower(v: number): number {
  if (v < CUT_IN || v > CUT_OUT) return 0
  if (v >= RATED_WIND) return RATED_POWER
  const ratio =
    (Math.pow(v, 3) - Math.pow(CUT_IN, 3)) /
    (Math.pow(RATED_WIND, 3) - Math.pow(CUT_IN, 3))
  return clamp(ratio, 0, 1) * RATED_POWER
}

/** 叶轮转速（rpm）：切入 3m/s 起转，12m/s 达额定 ~15 rpm */
export function rotorSpeed(v: number): number {
  if (v < CUT_IN) return 0
  const frac = clamp((v - CUT_IN) / (RATED_WIND - CUT_IN), 0, 1)
  return frac * 15
}

/**
 * 根据当前风速 + 情景 + 情景已运行秒数，计算一帧 SCADA 读数。
 * 故障量随 elapsed 渐变逼近目标值，避免瞬时跳变。
 */
export function computeReadings(
  windSpeed: number,
  scenario: ScenarioId,
  elapsed: number,
): {
  theoreticalPower: number
  actualPower: number
  gearboxTemp: number
  vibration: number
  yawError: number
  igbtTemp: number
  rotorSpeed: number
} {
  const tp = theoreticalPower(windSpeed)
  const load = tp / RATED_POWER // 负载系数 0..1

  // 正常基线
  let actualPower = tp * (0.985 + rand(0.015))
  let gearboxTemp = 58 + load * 7 + rand(2.5) // 55–68
  let vibration = 1.4 + load * 0.7 + rand(0.35) // 1.2–2.2
  let yawError = rand(1.4) // <3°
  let igbtTemp = 48 + load * 9 + rand(2.5) // ~48–60

  switch (scenario) {
    case 'S0':
      break

    case 'S1': {
      // 齿轮箱轴承过热：油温阶梯攀升 85–98，振动 4.8–7.2，功率 -5~-10%
      const pT = clamp(elapsed / 22, 0, 1)
      const pV = clamp(elapsed / 26, 0, 1)
      gearboxTemp = lerp(60, 92, pT) + rand(2.2)
      vibration = lerp(1.7, 6.1, pV) + rand(0.5)
      actualPower = tp * (0.93 + rand(0.02))
      break
    }

    case 'S2': {
      // 叶片结冰：功率低 30–45%（取 ~35%），振动 3.8–5.5
      actualPower = tp * (0.65 + rand(0.03))
      vibration = lerp(1.7, 4.7, clamp(elapsed / 16, 0, 1)) + rand(0.45)
      break
    }

    case 'S3': {
      // 偏航对风偏差：误差 20°，功率按 cos³ 衰减 + 波浪起伏 18–25%
      yawError = 20 + rand(2)
      const cos3 = Math.pow(Math.cos((yawError * Math.PI) / 180), 3)
      const wave = 1 + 0.07 * Math.sin(elapsed * 1.3)
      actualPower = tp * cos3 * wave * (0.99 + rand(0.01))
      vibration = lerp(1.7, 2.85, clamp(elapsed / 12, 0, 1)) + rand(0.4)
      break
    }

    case 'S4': {
      // 变流器异常：IGBT 飙升 >95，功率锯齿毛刺 + 周期骤降 -40~-70%
      const p = clamp(elapsed / 14, 0, 1)
      igbtTemp = lerp(50, 106, p) + rand(3)
      const cyc = elapsed % 2 // 每 2s 一次剧烈跌坑
      const plunge = cyc < 0.28 ? 0.32 + (cyc / 0.28) * 0.5 : 1
      const ripple = 0.9 + 0.09 * Math.sin(elapsed * 11)
      actualPower = tp * plunge * ripple * (0.97 + rand(0.025))
      break
    }
  }

  return {
    theoreticalPower: tp,
    actualPower: Math.max(0, actualPower),
    gearboxTemp,
    vibration,
    yawError,
    igbtTemp,
    rotorSpeed: rotorSpeed(windSpeed),
  }
}

/** 由读数推导健康度（0–100） */
export function computeHealth(p: ScadaPoint): number {
  let h = 100
  if (p.gearboxTemp > 68) h -= (p.gearboxTemp - 68) * 1.5
  if (p.vibration > 2.2) h -= (p.vibration - 2.2) * 11
  if (Math.abs(p.yawError) > 3) h -= (Math.abs(p.yawError) - 3) * 2.2
  if (p.igbtTemp > 60) h -= (p.igbtTemp - 60) * 1.3
  if (p.theoreticalPower > 0) {
    const eff = p.actualPower / p.theoreticalPower
    if (eff < 0.92) h -= (0.92 - eff) * 110
  }
  return clamp(h, 4, 100)
}

/** 由读数 + 阈值推导机组状态灯 */
export function computeStatus(p: ScadaPoint): TurbineStatus {
  const eff =
    p.theoreticalPower > 0 ? p.actualPower / p.theoreticalPower : 1
  const fault =
    p.gearboxTemp > THRESHOLDS.gearboxTempFault ||
    p.vibration > THRESHOLDS.vibFault ||
    Math.abs(p.yawError) > THRESHOLDS.yawFault ||
    p.igbtTemp > THRESHOLDS.igbtFault ||
    eff < THRESHOLDS.efficiencyFault
  if (fault) return 'fault'
  const warn =
    p.gearboxTemp > THRESHOLDS.gearboxTempWarn ||
    p.vibration > THRESHOLDS.vibWarn ||
    Math.abs(p.yawError) > THRESHOLDS.yawWarn ||
    p.igbtTemp > THRESHOLDS.igbtWarn ||
    eff < THRESHOLDS.efficiencyWarn
  return warn ? 'warning' : 'normal'
}

/** 当前读数的阈值越限表（用于告警边沿检测） */
export function evaluateBreaches(p: ScadaPoint): Record<string, boolean> {
  const eff =
    p.theoreticalPower > 0 ? p.actualPower / p.theoreticalPower : 1
  return {
    gearboxTempWarn: p.gearboxTemp > THRESHOLDS.gearboxTempWarn,
    gearboxTempFault: p.gearboxTemp > THRESHOLDS.gearboxTempFault,
    vibWarn: p.vibration > THRESHOLDS.vibWarn,
    vibFault: p.vibration > THRESHOLDS.vibFault,
    yawWarn: Math.abs(p.yawError) > THRESHOLDS.yawWarn,
    yawFault: Math.abs(p.yawError) > THRESHOLDS.yawFault,
    igbtWarn: p.igbtTemp > THRESHOLDS.igbtWarn,
    igbtFault: p.igbtTemp > THRESHOLDS.igbtFault,
    efficiencyWarn: eff < THRESHOLDS.efficiencyWarn,
    efficiencyFault: eff < THRESHOLDS.efficiencyFault,
  }
}
