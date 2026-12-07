// ===== 风语 WindLab · 透视悬浮 3D 部件标签（Callout Pins） =====
// 仅在「机舱透视 / 聚焦机舱」后淡入：部件 3D 坐标实时投影到屏幕，渲染极简半透明引导线标签。
// 标签只显示中性部件名与实时数值（由 SCADA 阈值推导严重度），闯关模式下绝不泄露故障名称。

import { useEffect, useRef, type RefObject } from 'react'
import { useSimulation } from '../../state/SimulationContext'
import { THRESHOLDS } from '../../lib/physics'
import type { PartId, ScadaPoint } from '../../types'
import type { WindTurbineScene } from './WindTurbineScene'

type Tone = 'ok' | 'warn' | 'fault'

/** 标签相对锚点的像素偏移（引导线终点） */
const PINS: { part: PartId; dx: number; dy: number }[] = [
  { part: 'shaft', dx: 72, dy: -72 },
  { part: 'gearbox', dx: 4, dy: -98 },
  { part: 'generator', dx: -78, dy: -74 },
  { part: 'yaw', dx: 76, dy: 58 },
]

const NAMES: Record<PartId, string> = {
  blades: '叶片',
  shaft: '主轴',
  gearbox: '齿轮箱',
  generator: '发电机',
  yaw: '偏航系统',
}

function toneOf(part: PartId, p: ScadaPoint | null): Tone {
  if (!p) return 'ok'
  switch (part) {
    case 'gearbox':
      return p.gearboxTemp > THRESHOLDS.gearboxTempFault
        ? 'fault'
        : p.gearboxTemp > THRESHOLDS.gearboxTempWarn
          ? 'warn'
          : 'ok'
    case 'shaft':
      return p.vibration > THRESHOLDS.vibFault
        ? 'fault'
        : p.vibration > THRESHOLDS.vibWarn
          ? 'warn'
          : 'ok'
    case 'generator':
      return p.igbtTemp > THRESHOLDS.igbtFault
        ? 'fault'
        : p.igbtTemp > THRESHOLDS.igbtWarn
          ? 'warn'
          : 'ok'
    case 'yaw': {
      const e = Math.abs(p.yawError)
      return e > THRESHOLDS.yawFault ? 'fault' : e > THRESHOLDS.yawWarn ? 'warn' : 'ok'
    }
    default:
      return 'ok'
  }
}

function valueOf(part: PartId, p: ScadaPoint | null): string {
  if (!p) return '--'
  switch (part) {
    case 'gearbox':
      return `${p.gearboxTemp.toFixed(1)}°C`
    case 'shaft':
      return `${p.vibration.toFixed(2)}mm/s`
    case 'generator':
      return `${p.igbtTemp.toFixed(0)}°C`
    case 'yaw':
      return `${Math.abs(p.yawError).toFixed(1)}°`
    default:
      return ''
  }
}

const DOT: Record<Tone, string> = {
  ok: 'bg-zinc-400',
  warn: 'bg-amber-400',
  fault: 'bg-red-400',
}

const VALUE: Record<Tone, string> = {
  ok: 'text-zinc-100',
  warn: 'text-amber-300',
  fault: 'text-red-300',
}

export default function CalloutPins({
  sceneRef,
}: {
  sceneRef: RefObject<WindTurbineScene | null>
}) {
  const { selectedTurbine, selectedPart, setSelectedPart } = useSimulation()
  const latest = selectedTurbine.latest
  const refs = useRef<Record<string, HTMLDivElement | null>>({})

  // 每帧读取场景投影锚点，直接写 DOM（避免 React 重渲染）
  useEffect(() => {
    let raf = 0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const scene = sceneRef.current
      if (!scene) return
      for (const a of scene.getCallouts()) {
        const el = refs.current[a.part]
        if (!el) continue
        el.style.transform = `translate3d(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px, 0)`
        el.style.opacity = a.alpha.toFixed(3)
        el.style.visibility = a.alpha > 0.01 ? 'visible' : 'hidden'
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [sceneRef])

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {PINS.map((pin) => {
        const tone = toneOf(pin.part, latest)
        const len = Math.hypot(pin.dx, pin.dy)
        const angle = (Math.atan2(pin.dy, pin.dx) * 180) / Math.PI
        const active = selectedPart === pin.part
        return (
          <div
            key={pin.part}
            ref={(el) => {
              refs.current[pin.part] = el
            }}
            className="absolute left-0 top-0 will-change-transform"
            style={{ opacity: 0, visibility: 'hidden' }}
          >
            {/* 锚点 */}
            <span className="absolute -left-[3px] -top-[3px] h-[6px] w-[6px] rounded-full bg-white/85" />
            {/* 引导线 */}
            <span
              className="absolute left-0 top-0 h-px origin-left bg-white/30"
              style={{ width: len, transform: `rotate(${angle}deg)` }}
            />
            {/* 标签（点击等同于点击该 3D 部件） */}
            <button
              type="button"
              onClick={() => setSelectedPart(pin.part)}
              style={{ left: pin.dx, top: pin.dy }}
              className={`pointer-events-auto absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] backdrop-blur-md transition-colors ${
                active
                  ? 'bg-zinc-900/80 ring-1 ring-white/30'
                  : 'bg-zinc-950/60 ring-1 ring-white/10 hover:bg-zinc-900/75'
              }`}
            >
              {tone !== 'ok' && (
                <span className="relative flex h-1.5 w-1.5">
                  <span
                    className={`absolute inline-flex h-full w-full animate-ping rounded-full ${DOT[tone]}`}
                  />
                  <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${DOT[tone]}`} />
                </span>
              )}
              <span className="text-zinc-300">{NAMES[pin.part]}</span>
              <span className={`font-mono tabular-nums ${VALUE[tone]}`}>
                {valueOf(pin.part, latest)}
              </span>
            </button>
          </div>
        )
      })}
    </div>
  )
}
