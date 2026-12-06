import { Activity, Gauge, Thermometer, Wind } from 'lucide-react'
import { useSimulation } from '../../state/SimulationContext'
import { THRESHOLDS } from '../../lib/physics'

type Tone = 'ok' | 'warn' | 'fault'

function toneOf(ok: boolean, warn: boolean, fault: boolean): Tone {
  if (fault) return 'fault'
  if (warn) return 'warn'
  return ok ? 'ok' : 'ok'
}

/** 数值区自适应字号：字符串越长字号越小，配合 whitespace-nowrap 避免折行 */
function valueSizeClass(value: string): string {
  if (value.length >= 14) return 'text-[12px]'
  if (value.length >= 10) return 'text-[15px]'
  return 'text-lg'
}

const TONE: Record<Tone, { text: string; ring: string; dot: string }> = {
  ok: { text: 'text-slate-100', ring: 'ring-scada-border', dot: 'bg-emerald-500' },
  warn: { text: 'text-amber-400', ring: 'ring-amber-500/50', dot: 'bg-amber-500' },
  fault: { text: 'text-red-400', ring: 'ring-red-500/60', dot: 'bg-red-500' },
}

export default function KpiCards() {
  const { selectedTurbine } = useSimulation()
  const p = selectedTurbine.latest

  const cards = (() => {
    if (!p) {
      return [
        { icon: Wind, label: '当前风速', value: '--', unit: 'm/s', tone: 'ok' as Tone },
        { icon: Activity, label: '实际 / 理论功率', value: '-- / --', unit: 'kW', tone: 'ok' as Tone },
        { icon: Thermometer, label: '齿轮箱油温', value: '--', unit: '°C', tone: 'ok' as Tone },
        { icon: Gauge, label: '主轴振动', value: '--', unit: 'mm/s', tone: 'ok' as Tone },
      ]
    }
    const eff = p.theoreticalPower > 0 ? p.actualPower / p.theoreticalPower : 1
    const tempTone = toneOf(true, p.gearboxTemp > THRESHOLDS.gearboxTempWarn, p.gearboxTemp > THRESHOLDS.gearboxTempFault)
    const vibTone = toneOf(true, p.vibration > THRESHOLDS.vibWarn, p.vibration > THRESHOLDS.vibFault)
    const powTone = toneOf(true, eff < THRESHOLDS.efficiencyWarn, eff < THRESHOLDS.efficiencyFault)
    return [
      { icon: Wind, label: '当前风速', value: p.windSpeed.toFixed(1), unit: 'm/s', tone: 'ok' as Tone },
      {
        icon: Activity,
        label: '实际 / 理论功率',
        value: `${Math.round(p.actualPower)} / ${Math.round(p.theoreticalPower)}`,
        unit: `kW · 效率 ${(eff * 100).toFixed(0)}%`,
        tone: powTone,
      },
      { icon: Thermometer, label: '齿轮箱油温', value: p.gearboxTemp.toFixed(1), unit: '°C', tone: tempTone },
      { icon: Gauge, label: '主轴振动', value: p.vibration.toFixed(2), unit: 'mm/s', tone: vibTone },
    ]
  })()

  return (
    <div className="grid grid-cols-4 gap-2">
      {cards.map((c) => {
        const Icon = c.icon
        const tone = TONE[c.tone]
        return (
          <div
            key={c.label}
            className={`relative overflow-hidden rounded-lg border border-scada-border bg-scada-panel/70 p-2.5 ring-1 ${tone.ring} transition`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-slate-400">{c.label}</span>
              <Icon className="h-3.5 w-3.5 text-slate-500" />
            </div>
            <div
              className={`mt-1 whitespace-nowrap font-mono font-semibold leading-none tabular-nums ${valueSizeClass(c.value)} ${tone.text}`}
            >
              {c.value}
            </div>
            <div className="mt-1 flex items-center gap-1 text-[9px] text-slate-500">
              <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
              {c.unit}
            </div>
          </div>
        )
      })}
    </div>
  )
}
