import { useState } from 'react'
import { motion } from 'framer-motion'
import { Check, MousePointerClick, RotateCcw } from 'lucide-react'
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
        value: Math.round(p.actualPower).toLocaleString('en-US'),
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
        value: Math.round(p.actualPower).toLocaleString('en-US'),
        unit: 'kW',
        tone: 'ok',
      },
    ],
  },
}

const TONE_TEXT: Record<Metric['tone'], string> = {
  ok: 'text-zinc-100',
  warn: 'text-amber-400',
  fault: 'text-red-400',
}

/** 5 个部件快捷聚焦胶囊（空态时展示） */
const PART_PILLS: { id: PartId; short: string }[] = [
  { id: 'blades', short: '叶片' },
  { id: 'shaft', short: '主轴' },
  { id: 'gearbox', short: '齿轮箱' },
  { id: 'generator', short: '发电机' },
  { id: 'yaw', short: '偏航' },
]

export default function PartDetailCard() {
  const {
    selectedPart,
    selectedTurbine,
    setSelectedPart,
    setPerspective,
    injectScenarioAt,
    viewMode,
  } = useSimulation()
  const { stealth } = useChallenge()
  const p = selectedTurbine.latest
  const scenario = getScenario(selectedTurbine.scenario)

  // 自由仿真「处置恢复中」局部状态（3 秒自动收尾）
  const [restoring, setRestoring] = useState(false)

  if (!selectedPart || !p) {
    // 未选中部件 → 5 个部件快捷聚焦胶囊
    const faultyPart = selectedTurbine.scenario !== 'S0' ? scenario.part : null

    return (
      <div className="flex h-full flex-col gap-2 px-1">
        <div className="flex items-center gap-2">
          <MousePointerClick className="h-3.5 w-3.5 text-zinc-500" />
          <span className="text-[11px] text-zinc-500">快捷聚焦部件</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PART_PILLS.map((pill) => {
            const isFaulty = faultyPart === pill.id && !stealth
            return (
              <motion.button
                key={pill.id}
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  setPerspective(true)
                  setSelectedPart(pill.id)
                }}
                className="flex items-center gap-1.5 rounded-full bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-zinc-300 ring-1 ring-white/[0.08] transition-colors hover:bg-white/[0.07] hover:text-zinc-100"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isFaulty
                      ? 'bg-red-400 animate-pulse'
                      : 'bg-zinc-500'
                  }`}
                />
                {pill.short}
              </motion.button>
            )
          })}
        </div>
        <p className="mt-1 text-[10.5px] leading-snug text-zinc-600">
          点击任一胶囊自动开启「机舱透视」+ 镜头飞入特写并展开详情
        </p>
      </div>
    )
  }

  const info = PART_INFO[selectedPart]
  const isFaultyPart = scenario.part === selectedPart && selectedTurbine.scenario !== 'S0'
  const canRestore =
    !stealth && viewMode === 'lab' && selectedTurbine.scenario !== 'S0'

  const handleRestore = () => {
    if (restoring) return
    setRestoring(true)
    // 立即注入 S0（物理引擎自动回正，3D 红光随帧渐隐，曲线历史 30 秒窗口自然过渡）
    injectScenarioAt(selectedTurbine.id, 'S0', false)
    // 3 秒后收尾（确保曲线历史已积累足够 S0 数据）
    window.setTimeout(() => setRestoring(false), 3000)
  }

  return (
    <div className="flex h-full flex-col px-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-zinc-50">{info.name}</span>
        {isFaultyPart && !stealth && (
          <span
            className="shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium"
            style={{
              color: scenario.color,
              borderColor: `${scenario.color}55`,
              backgroundColor: `${scenario.color}14`,
            }}
          >
            {restoring ? '处置恢复中…' : '当前故障部件'}
          </span>
        )}
        {restoring && !isFaultyPart && (
          <span className="shrink-0 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
            处置恢复中…
          </span>
        )}
      </div>
      <p className="mt-1.5 text-[11.5px] leading-relaxed text-zinc-400">{info.desc}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {info.metrics(p).map((m) => (
          <div
            key={m.label}
            className="rounded-xl bg-white/[0.03] px-2.5 py-2 ring-1 ring-white/[0.06]"
          >
            <div className="text-[11px] text-zinc-500">{m.label}</div>
            <div
              className={`mt-1 font-mono text-lg font-semibold tabular-nums ${TONE_TEXT[m.tone]}`}
            >
              {m.value}
              <span className="ml-0.5 text-[10px] font-normal text-zinc-500">{m.unit}</span>
            </div>
          </div>
        ))}
      </div>

      {/* 自由仿真故障态 → 模拟执行处置 */}
      {canRestore && (
        <motion.button
          whileTap={{ scale: restoring ? undefined : 0.97 }}
          onClick={handleRestore}
          disabled={restoring}
          className={`mt-3 flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[11.5px] font-semibold transition-colors ${
            restoring
              ? 'cursor-not-allowed bg-white/[0.04] text-zinc-500'
              : 'bg-emerald-400/10 text-emerald-400 ring-1 ring-emerald-400/25 hover:bg-emerald-400/15'
          }`}
        >
          {restoring ? (
            <>
              <motion.span
                animate={{ rotate: 360 }}
                transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </motion.span>
              处置执行中，曲线平滑恢复…
            </>
          ) : (
            <>
              <Check className="h-3.5 w-3.5" />
              模拟执行推荐处置 · 3 秒闭环恢复
            </>
          )}
        </motion.button>
      )}

      {/* 已恢复态：展示恢复完成提示 */}
      {restoring && !canRestore && (
        <div className="mt-3 flex items-center gap-1.5 rounded-xl bg-emerald-400/10 px-3 py-2 text-[11px] text-emerald-400 ring-1 ring-emerald-400/25">
          <Check className="h-3.5 w-3.5 shrink-0" />
          故障闭环恢复中，3D 红光渐隐、曲线回落正常区间…
        </div>
      )}
    </div>
  )
}
