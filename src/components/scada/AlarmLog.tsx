import { motion } from 'framer-motion'
import { AlertTriangle, Info, Target } from 'lucide-react'
import { useSimulation } from '../../state/SimulationContext'
import { fmtClock } from '../../lib/format'
import type { AlarmLevel, PartId } from '../../types'

const LEVEL: Record<AlarmLevel, { dot: string; text: string; Icon: typeof Info }> = {
  info: { dot: 'bg-zinc-400', text: 'text-zinc-300', Icon: Info },
  warning: { dot: 'bg-amber-400', text: 'text-amber-400', Icon: AlertTriangle },
  fault: { dot: 'bg-red-400', text: 'text-red-400', Icon: AlertTriangle },
}

/** 映射告警 part → 可聚焦的 3D 部件；system 级别告警指向整机，仍开启透视但不选中部件 */
const ALARM_PART_FOCUS: Record<string, PartId | null> = {
  blades: 'blades',
  shaft: 'shaft',
  gearbox: 'gearbox',
  generator: 'generator',
  yaw: 'yaw',
  system: null,
}

export default function AlarmLog() {
  const { alarms, selectTurbine, setPerspective, setSelectedPart } = useSimulation()

  const handleLocate = (turbineId: string, part: string) => {
    // 先切换机组
    selectTurbine(turbineId)
    // 开启机舱透视
    setPerspective(true)
    // 定位部件
    const focused = ALARM_PART_FOCUS[part] ?? null
    setSelectedPart(focused)
  }

  return (
    <div className="flex h-full flex-col">
      <div className="mb-1 flex items-center justify-between px-1">
        <span className="text-[11px] text-zinc-500">最新在前</span>
        <span className="font-mono text-[10.5px] tabular-nums text-zinc-600">
          {alarms.length} 条
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {alarms.length === 0 ? (
          <div className="flex h-full items-center justify-center text-[11.5px] text-zinc-600">
            暂无告警，系统运行正常
          </div>
        ) : (
          <ul className="space-y-0.5">
            {alarms.slice(0, 40).map((a) => {
              const lvl = LEVEL[a.level]
              const Icon = lvl.Icon
              const focusable = ALARM_PART_FOCUS[a.part] !== null
              return (
                <motion.li
                  key={a.id}
                  whileHover={{ backgroundColor: 'rgba(255,255,255,0.04)' }}
                  whileTap={focusable ? { scale: 0.985 } : undefined}
                  onClick={() => focusable && handleLocate(a.turbine, a.part)}
                  className={`group flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-white/[0.03] ${
                    focusable ? 'cursor-pointer' : 'cursor-default'
                  }`}
                  title={focusable ? '点击：自动开启机舱透视并定位对应部件' : undefined}
                >
                  <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${lvl.text}`} />
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] tabular-nums text-zinc-600">
                        {fmtClock(a.t)}
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500">{a.turbine}</span>
                      <span className={`text-[10px] font-semibold ${lvl.text}`}>
                        {a.code}
                      </span>
                      {focusable && (
                        <span className="ml-auto hidden items-center gap-0.5 text-[10px] text-zinc-500 opacity-0 transition-opacity group-hover:opacity-100 sm:inline">
                          <Target className="h-2.5 w-2.5" />
                          定位部件
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11.5px] leading-snug text-zinc-300">
                      {a.message}
                    </div>
                  </div>
                </motion.li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
