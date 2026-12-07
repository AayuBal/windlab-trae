import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { useSimulation } from '../../state/SimulationContext'
import type { TurbineStatus } from '../../types'

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

const STATUS_STYLE: Record<
  TurbineStatus,
  { dot: string; text: string; label: string; pulse?: boolean }
> = {
  normal: { dot: 'bg-emerald-400', text: 'text-emerald-400', label: '正常' },
  warning: { dot: 'bg-amber-400', text: 'text-amber-400', label: '预警' },
  fault: { dot: 'bg-red-400', text: 'text-red-400', label: '故障', pulse: true },
}

function healthColor(h: number): string {
  if (h >= 80) return 'text-emerald-400'
  if (h >= 55) return 'text-amber-400'
  return 'text-red-400'
}

export default function TurbineOverview() {
  const { turbines, selectedTurbineId, selectTurbine } = useSimulation()
  const [collapsed, setCollapsed] = useState(false)

  return (
    <div className="island pointer-events-auto w-[212px] rounded-2xl p-2">
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="flex w-full items-center justify-between rounded-xl px-2 py-1 text-left transition-colors hover:bg-white/[0.04]"
        >
          <span className="flex items-center gap-1.5 text-[10.5px] font-medium tracking-wide text-zinc-500">
            风场机位
            <span className="font-mono text-[10px] text-zinc-600">
              {turbines.length}
            </span>
          </span>
          {collapsed ? (
            <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5 text-zinc-500" />
          )}
        </button>

        <AnimatePresence initial={false}>
          {!collapsed && (
            <motion.ul
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.26, ease: EASE }}
              className="overflow-hidden"
            >
              <div className="mt-1 space-y-0.5">
                {turbines.map((t) => {
                  const s = STATUS_STYLE[t.status]
                  const active = t.id === selectedTurbineId
                  const powerMw = t.latest
                    ? (t.latest.actualPower / 1000).toFixed(2)
                    : '--'
                  return (
                    <li key={t.id}>
                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        onClick={() => selectTurbine(t.id)}
                        title={`${t.id} · ${s.label}`}
                        className={`flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left transition-colors ${
                          active
                            ? 'bg-white/[0.09] ring-1 ring-white/[0.14]'
                            : 'hover:bg-white/[0.04]'
                        }`}
                      >
                        <span className="relative flex h-2 w-2 shrink-0">
                          {s.pulse && (
                            <span
                              className={`absolute inline-flex h-full w-full animate-ping rounded-full ${s.dot} opacity-70`}
                            />
                          )}
                          <span
                            className={`relative inline-flex h-2 w-2 rounded-full ${s.dot}`}
                          />
                        </span>
                        <span
                          className={`text-[11.5px] font-medium ${
                            active ? 'text-zinc-50' : 'text-zinc-300'
                          }`}
                        >
                          {t.id}
                        </span>
                        <span className="ml-auto flex items-baseline gap-1.5">
                          <span className="font-mono text-[11px] tabular-nums text-zinc-200">
                            {powerMw}
                            <span className="text-[9px] text-zinc-500"> MW</span>
                          </span>
                          <span
                            className={`w-8 text-right font-mono text-[10px] tabular-nums ${healthColor(
                              t.health,
                            )}`}
                          >
                            {Math.round(t.health)}%
                          </span>
                        </span>
                      </motion.button>
                    </li>
                  )
                })}
              </div>
            </motion.ul>
          )}
        </AnimatePresence>
    </div>
  )
}
