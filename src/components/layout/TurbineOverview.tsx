import { Activity, Pause, Play } from 'lucide-react'
import { useSimulation } from '../../state/SimulationContext'
import type { TurbineStatus } from '../../types'

const STATUS_STYLE: Record<
  TurbineStatus,
  { dot: string; ring: string; text: string; label: string; pulse?: boolean }
> = {
  normal: {
    dot: 'bg-emerald-500',
    ring: 'ring-emerald-500/30',
    text: 'text-emerald-400',
    label: '正常',
  },
  warning: {
    dot: 'bg-amber-500',
    ring: 'ring-amber-500/30',
    text: 'text-amber-400',
    label: '预警',
  },
  fault: {
    dot: 'bg-red-500',
    ring: 'ring-red-500/40',
    text: 'text-red-400',
    label: '故障',
    pulse: true,
  },
}

function healthColor(h: number): string {
  if (h >= 80) return 'text-emerald-400'
  if (h >= 55) return 'text-amber-400'
  return 'text-red-400'
}

export default function TurbineOverview() {
  const { turbines, selectedTurbineId, selectTurbine, running, toggleRunning } =
    useSimulation()

  return (
    <div className="flex h-14 shrink-0 items-center gap-2 border-b border-scada-border bg-scada-panel/60 px-3">
      <div className="mr-1 flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-slate-500">
        <Activity className="h-3.5 w-3.5 text-tech-cyan" />
        风场总览
      </div>

      <div className="flex flex-1 items-center gap-2">
        {turbines.map((t) => {
          const s = STATUS_STYLE[t.status]
          const active = t.id === selectedTurbineId
          const powerMw = t.latest ? (t.latest.actualPower / 1000).toFixed(2) : '--'
          return (
            <button
              key={t.id}
              onClick={() => selectTurbine(t.id)}
              className={`flex min-w-0 flex-1 items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left transition ${
                active
                  ? 'border-tech-cyan/60 bg-tech-cyan/10 ring-1 ring-tech-cyan/40'
                  : 'border-scada-border bg-scada-bg/50 hover:border-slate-600'
              }`}
            >
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                {s.pulse && (
                  <span
                    className={`absolute inline-flex h-full w-full animate-ping rounded-full ${s.dot} opacity-70`}
                  />
                )}
                <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${s.dot}`} />
              </span>
              <div className="min-w-0 flex-1 leading-tight">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-200">
                    {t.id}
                  </span>
                  <span className={`text-[9px] ${s.text}`}>{s.label}</span>
                </div>
                <div className="flex items-center justify-between text-[9px] text-slate-500">
                  <span>
                    功率 <span className="font-mono text-slate-300">{powerMw}</span> MW
                  </span>
                  <span className={healthColor(t.health)}>
                    健康 {Math.round(t.health)}
                  </span>
                </div>
              </div>
            </button>
          )
        })}
      </div>

      <button
        onClick={toggleRunning}
        className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ring-1 transition ${
          running
            ? 'bg-amber-500/15 text-amber-400 ring-amber-500/40 hover:bg-amber-500/25'
            : 'bg-emerald-500/15 text-emerald-400 ring-emerald-500/40 hover:bg-emerald-500/25'
        }`}
      >
        {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        {running ? '仿真暂停' : '仿真运行'}
      </button>
    </div>
  )
}
