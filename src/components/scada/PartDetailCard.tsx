import { MousePointerClick } from 'lucide-react'
import { useSimulation } from '../../state/SimulationContext'
import { useChallenge } from '../../state/ChallengeContext'
import { getScenario, THRESHOLDS } from '../../lib/physics'
import type { PartId, ScadaPoint } from '../../types'

interface Metric {
  label: string
  value: string
  unit: string
  tone: 'ok' | 'warn' | 'fault'
}

const PART_INFO: Record<
  PartId,
  { name: string; desc: string; metrics: (p: ScadaPoint) => Metric[] }
> = {
  blades: {
    name: '叶片 Blades',
    desc: '3 支翼型叶片捕获风能，转速随风速成正比；结冰时气动失衡、功率劈叉。',
    metrics: (p) => {
      const eff = p.theoreticalPower > 0 ? p.actualPower / p.theoreticalPower : 1
      return [
        {
          label: '功率效率',
          value: (eff * 100).toFixed(0),
          unit: '%',
          tone: eff < THRESHOLDS.efficiencyFault ? 'fault' : eff < THRESHOLDS.efficiencyWarn ? 'warn' : 'ok',
        },
        {
          label: '气动振动',
          value: p.vibration.toFixed(2),
          unit: 'mm/s',
          tone: p.vibration > THRESHOLDS.vibFault ? 'fault' : p.vibration > THRESHOLDS.vibWarn ? 'warn' : 'ok',
        },
      ]
    },
  },
  shaft: {
    name: '主轴 Main Shaft',
    desc: '连接轮毂与齿轮箱，同步传递扭矩；振动超标时伴随高频抖动。',
    metrics: (p) => [
      {
        label: '主轴振动',
        value: p.vibration.toFixed(2),
        unit: 'mm/s',
        tone: p.vibration > THRESHOLDS.vibFault ? 'fault' : p.vibration > THRESHOLDS.vibWarn ? 'warn' : 'ok',
      },
      {
        label: '叶轮转速',
        value: p.rotorSpeed.toFixed(1),
        unit: 'rpm',
        tone: 'ok',
      },
    ],
  },
  gearbox: {
    name: '齿轮箱 Gearbox',
    desc: '机舱中部核心增速模块；轴承润滑失效时油温阶梯攀升、振动放大。',
    metrics: (p) => [
      {
        label: '齿轮箱油温',
        value: p.gearboxTemp.toFixed(1),
        unit: '°C',
        tone: p.gearboxTemp > THRESHOLDS.gearboxTempFault ? 'fault' : p.gearboxTemp > THRESHOLDS.gearboxTempWarn ? 'warn' : 'ok',
      },
      {
        label: '关联振动',
        value: p.vibration.toFixed(2),
        unit: 'mm/s',
        tone: p.vibration > THRESHOLDS.vibFault ? 'fault' : p.vibration > THRESHOLDS.vibWarn ? 'warn' : 'ok',
      },
    ],
  },
  generator: {
    name: '发电机 / 变流器',
    desc: '机舱后部机电转换模块；变流器 IGBT 异常时温度飙升、功率剧烈毛刺。',
    metrics: (p) => [
      {
        label: 'IGBT 温度',
        value: p.igbtTemp.toFixed(0),
        unit: '°C',
        tone: p.igbtTemp > THRESHOLDS.igbtFault ? 'fault' : p.igbtTemp > THRESHOLDS.igbtWarn ? 'warn' : 'ok',
      },
      {
        label: '实际功率',
        value: Math.round(p.actualPower).toString(),
        unit: 'kW',
        tone: 'ok',
      },
    ],
  },
  yaw: {
    name: '偏航系统 Yaw',
    desc: '塔筒与机舱连接处，负责对风；偏差过大时机舱歪斜、功率波浪下降。',
    metrics: (p) => [
      {
        label: '偏航误差',
        value: Math.abs(p.yawError).toFixed(1),
        unit: '°',
        tone: Math.abs(p.yawError) > THRESHOLDS.yawFault ? 'fault' : Math.abs(p.yawError) > THRESHOLDS.yawWarn ? 'warn' : 'ok',
      },
      {
        label: '实际功率',
        value: Math.round(p.actualPower).toString(),
        unit: 'kW',
        tone: 'ok',
      },
    ],
  },
}

const TONE_TEXT: Record<Metric['tone'], string> = {
  ok: 'text-slate-200',
  warn: 'text-amber-400',
  fault: 'text-red-400',
}

export default function PartDetailCard() {
  const { selectedPart, selectedTurbine } = useSimulation()
  const { stealth } = useChallenge()
  const p = selectedTurbine.latest
  const scenario = getScenario(selectedTurbine.scenario)

  if (!selectedPart || !p) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-scada-border bg-scada-panel/40 p-3 text-center">
        <MousePointerClick className="h-5 w-5 text-slate-600" />
        <p className="text-[11px] text-slate-500">
          点击左侧 3D 风机的部件查看实时详情
        </p>
        <p className="text-[10px] text-slate-600">
          开启「机舱透视」可点击内部齿轮箱 / 主轴 / 发电机
        </p>
      </div>
    )
  }

  const info = PART_INFO[selectedPart]
  const isFaultyPart = scenario.part === selectedPart && selectedTurbine.scenario !== 'S0'

  return (
    <div className="flex h-full flex-col rounded-lg border border-scada-border bg-scada-panel/70 p-3">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-semibold text-slate-100">{info.name}</span>
        {isFaultyPart && !stealth && (
          <span
            className="rounded px-1.5 py-0.5 text-[9px] font-medium text-white"
            style={{ backgroundColor: scenario.color }}
          >
            当前故障部件
          </span>
        )}
      </div>
      <p className="mt-1 text-[10px] leading-relaxed text-slate-400">{info.desc}</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {info.metrics(p).map((m) => (
          <div
            key={m.label}
            className="rounded-md bg-scada-bg/60 px-2 py-1.5 ring-1 ring-scada-border"
          >
            <div className="text-[9px] text-slate-500">{m.label}</div>
            <div className={`font-mono text-sm font-semibold ${TONE_TEXT[m.tone]}`}>
              {m.value}
              <span className="ml-0.5 text-[9px] font-normal text-slate-500">{m.unit}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
