import { motion } from 'framer-motion'
import { Activity, Gauge, Thermometer, Wind } from 'lucide-react'
import { useSimulation } from '../../state/SimulationContext'
import { CUT_IN, RATED_WIND, THRESHOLDS } from '../../lib/physics'

type Tone = 'ok' | 'warn' | 'fault'

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

const TONE: Record<Tone, { text: string; dot: string }> = {
  ok: { text: 'text-zinc-50', dot: 'bg-emerald-400' },
  warn: { text: 'text-amber-400', dot: 'bg-amber-400' },
  fault: { text: 'text-red-400', dot: 'bg-red-400' },
}

const num = (v: number) => Math.round(v).toLocaleString('en-US')

interface Card {
  icon: typeof Wind
  label: string
  value: string
  unit: string
  sub: string
  tone: Tone
}

export default function KpiCards() {
  const { selectedTurbine } = useSimulation()
  const p = selectedTurbine.latest

  const cards: Card[] = (() => {
    if (!p) {
      return [
        {
          icon: Wind,
          label: '当前风速',
          value: '--',
          unit: 'm/s',
          sub: `切入 ${CUT_IN} · 额定 ${RATED_WIND} m/s`,
          tone: 'ok',
        },
        {
          icon: Activity,
          label: '实际功率',
          value: '--',
          unit: 'kW',
          sub: '理论 -- kW · 效率 --',
          tone: 'ok',
        },
        {
          icon: Thermometer,
          label: '齿轮箱油温',
          value: '--',
          unit: '°C',
          sub: `预警 ${THRESHOLDS.gearboxTempWarn} · 故障 ${THRESHOLDS.gearboxTempFault} °C`,
          tone: 'ok',
        },
        {
          icon: Gauge,
          label: '主轴振动',
          value: '--',
          unit: 'mm/s',
          sub: `预警 ${THRESHOLDS.vibWarn} · 故障 ${THRESHOLDS.vibFault} mm/s`,
          tone: 'ok',
        },
      ]
    }

    const eff = p.theoreticalPower > 0 ? p.actualPower / p.theoreticalPower : 1
    return [
      {
        icon: Wind,
        label: '当前风速',
        value: p.windSpeed.toFixed(1),
        unit: 'm/s',
        sub: `切入 ${CUT_IN} · 额定 ${RATED_WIND} m/s`,
        tone: 'ok',
      },
      {
        icon: Activity,
        label: '实际功率',
        value: num(p.actualPower),
        unit: 'kW',
        sub: `理论 ${num(p.theoreticalPower)} kW · 效率 ${(eff * 100).toFixed(0)}%`,
        tone:
          eff < THRESHOLDS.efficiencyFault
            ? 'fault'
            : eff < THRESHOLDS.efficiencyWarn
              ? 'warn'
              : 'ok',
      },
      {
        icon: Thermometer,
        label: '齿轮箱油温',
        value: p.gearboxTemp.toFixed(1),
        unit: '°C',
        sub: `预警 ${THRESHOLDS.gearboxTempWarn} · 故障 ${THRESHOLDS.gearboxTempFault} °C`,
        tone:
          p.gearboxTemp > THRESHOLDS.gearboxTempFault
            ? 'fault'
            : p.gearboxTemp > THRESHOLDS.gearboxTempWarn
              ? 'warn'
              : 'ok',
      },
      {
        icon: Gauge,
        label: '主轴振动',
        value: p.vibration.toFixed(2),
        unit: 'mm/s',
        sub: `预警 ${THRESHOLDS.vibWarn} · 故障 ${THRESHOLDS.vibFault} mm/s`,
        tone:
          p.vibration > THRESHOLDS.vibFault
            ? 'fault'
            : p.vibration > THRESHOLDS.vibWarn
              ? 'warn'
              : 'ok',
      },
    ]
  })()

  return (
    <div className="grid grid-cols-2 gap-2">
      {cards.map((c, i) => {
        const Icon = c.icon
        const tone = TONE[c.tone]
        return (
          <motion.div
            key={c.label}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, ease: EASE, delay: i * 0.05 }}
            className="rounded-xl bg-white/[0.03] px-3 py-2.5 ring-1 ring-white/[0.06]"
          >
            <div className="flex items-center justify-between">
              <span className="text-[13px] text-zinc-400">{c.label}</span>
              <Icon className="h-3.5 w-3.5 text-zinc-600" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-1 whitespace-nowrap">
              <span
                className={`font-mono text-[32px] font-semibold leading-none tabular-nums ${tone.text}`}
              >
                {c.value}
              </span>
              <span className="text-[11px] text-zinc-500">{c.unit}</span>
            </div>
            <div className="mt-1.5 flex items-center gap-1.5 whitespace-nowrap text-[11px] text-zinc-500">
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`} />
              {c.sub}
            </div>
          </motion.div>
        )
      })}
    </div>
  )
}
