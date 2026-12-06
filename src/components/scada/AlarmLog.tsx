import { AlertTriangle, Bell, Info } from 'lucide-react'
import { useSimulation } from '../../state/SimulationContext'
import { fmtClock } from '../../lib/format'
import type { AlarmLevel } from '../../types'

const LEVEL: Record<AlarmLevel, { dot: string; text: string; Icon: typeof Bell }> = {
  info: { dot: 'bg-tech-cyan', text: 'text-tech-cyan', Icon: Info },
  warning: { dot: 'bg-amber-500', text: 'text-amber-400', Icon: AlertTriangle },
  fault: { dot: 'bg-red-500', text: 'text-red-400', Icon: AlertTriangle },
}

export default function AlarmLog() {
  const { alarms } = useSimulation()

  return (
    <div className="flex h-full flex-col rounded-lg border border-scada-border bg-scada-panel/70">
      <div className="flex items-center justify-between border-b border-scada-border px-3 py-1.5">
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
          <Bell className="h-3.5 w-3.5 text-tech-cyan" />
          实时告警日志
        </span>
        <span className="font-mono text-[9px] text-slate-500">{alarms.length} 条</span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-1.5">
        {alarms.length === 0 ? (
          <div className="flex h-full items-center justify-center text-[11px] text-slate-600">
            暂无告警，系统运行正常
          </div>
        ) : (
          <ul className="space-y-1">
            {alarms.slice(0, 40).map((a) => {
              const lvl = LEVEL[a.level]
              const Icon = lvl.Icon
              return (
                <li
                  key={a.id}
                  className="flex items-start gap-2 rounded bg-scada-bg/40 px-2 py-1.5 ring-1 ring-scada-border/60"
                >
                  <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${lvl.text}`} />
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[9px] text-slate-500">
                        {fmtClock(a.t)}
                      </span>
                      <span className="font-mono text-[9px] text-slate-400">{a.turbine}</span>
                      <span className={`rounded px-1 text-[8px] font-semibold ${lvl.text} bg-scada-bg`}>
                        {a.code}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-300">{a.message}</div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
