import { useEffect, useRef, useState } from 'react'
import { Eye, EyeOff, RotateCcw, Target, Wind, Zap } from 'lucide-react'
import { useSimulation } from '../../state/SimulationContext'
import { useChallenge } from '../../state/ChallengeContext'
import { SCENARIOS } from '../../lib/physics'
import { WindTurbineScene } from './WindTurbineScene'
import SvgFallback from './SvgFallback'

function supportsWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

export default function Viewport3D() {
  const {
    selectedTurbine,
    windSpeed,
    setWindSpeed,
    perspective,
    setPerspective,
    selectedPart,
    setSelectedPart,
    injectScenario,
  } = useSimulation()
  const { stealth } = useChallenge()

  const containerRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<WindTurbineScene | null>(null)
  const [webglOk, setWebglOk] = useState<boolean>(() => supportsWebGL())

  // 创建场景（仅一次，StrictMode 下会重建，dispose 兜底）
  useEffect(() => {
    if (!containerRef.current || !webglOk) return
    let scene: WindTurbineScene | null = null
    try {
      scene = new WindTurbineScene(containerRef.current, {
        onPartClick: (p) => setSelectedPart(p),
      })
      scene.setWindSpeed(windSpeed)
      scene.setScenario(selectedTurbine.scenario)
      scene.setPerspective(perspective)
      scene.setSelectedPart(selectedPart)
      sceneRef.current = scene
    } catch (err) {
      console.warn('[WindLab] WebGL 初始化失败，降级为 2D SVG：', err)
      setWebglOk(false)
    }
    return () => {
      scene?.dispose()
      sceneRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglOk])

  // 属性同步
  useEffect(() => {
    sceneRef.current?.setWindSpeed(windSpeed)
  }, [windSpeed])
  useEffect(() => {
    sceneRef.current?.setScenario(selectedTurbine.scenario)
  }, [selectedTurbine.scenario])
  useEffect(() => {
    sceneRef.current?.setPerspective(perspective)
  }, [perspective])
  useEffect(() => {
    sceneRef.current?.setSelectedPart(selectedPart)
  }, [selectedPart])

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl border border-scada-border bg-scada-bg">
      {/* 3D / 2D 主体 */}
      {webglOk ? (
        <div ref={containerRef} className="absolute inset-0" />
      ) : (
        <SvgFallback
          windSpeed={windSpeed}
          scenario={selectedTurbine.scenario}
          perspective={perspective}
          selectedPart={selectedPart}
          stealth={stealth}
          onPartClick={setSelectedPart}
        />
      )}

      {/* 左上：透视开关 + 视角重置 */}
      <div className="absolute left-3 top-3 flex items-center gap-2">
        <button
          onClick={() => setPerspective(!perspective)}
          className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-medium ring-1 backdrop-blur transition ${
            perspective
              ? 'bg-tech-cyan/20 text-tech-cyan ring-tech-cyan/50'
              : 'bg-scada-panel/70 text-slate-300 ring-scada-border hover:text-tech-cyan'
          }`}
        >
          {perspective ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          机舱透视
        </button>
        <button
          onClick={() => sceneRef.current?.resetCamera()}
          className="flex items-center gap-1.5 rounded-md bg-scada-panel/70 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 ring-1 ring-scada-border backdrop-blur transition hover:text-tech-cyan"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          视角重置
        </button>
      </div>

      {/* 右上：机组标签 + 风速滑块 */}
      <div className="absolute right-3 top-3 flex w-56 flex-col gap-2 rounded-lg bg-scada-panel/70 p-2.5 ring-1 ring-scada-border backdrop-blur">
        <div className="flex items-center justify-between text-[10px] text-slate-400">
          <span>当前监控</span>
          <span className="font-mono text-tech-cyan">{selectedTurbine.id}</span>
        </div>
        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="flex items-center gap-1 text-[10px] text-slate-400">
              <Wind className="h-3 w-3 text-tech-cyan" /> 风速
            </span>
            <span className="font-mono text-xs text-slate-100">
              {windSpeed.toFixed(1)} m/s
            </span>
          </div>
          <input
            type="range"
            min={3}
            max={22}
            step={0.5}
            value={windSpeed}
            onChange={(e) => setWindSpeed(parseFloat(e.target.value))}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-scada-border accent-tech-cyan"
          />
        </div>
      </div>

      {/* 底部：5 种情景一键注入（闯关模式隐藏，避免泄题） */}
      {stealth ? (
        <div className="absolute inset-x-3 bottom-3 flex items-center justify-center">
          <div className="flex items-center gap-1.5 rounded-md bg-scada-panel/80 px-3 py-1.5 text-[11px] text-amber-400 ring-1 ring-amber-500/40 backdrop-blur">
            <Target className="h-3.5 w-3.5" />
            闯关巡检中 · 故障信息已隐藏，请依据 3D 异常现象与遥测曲线自主判断
          </div>
        </div>
      ) : (
        <div className="absolute inset-x-3 bottom-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-500">
            <Zap className="h-3 w-3 text-tech-cyan" />
            故障情景一键注入（作用于 {selectedTurbine.id}）
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {SCENARIOS.map((s) => {
              const active = selectedTurbine.scenario === s.id
              return (
                <button
                  key={s.id}
                  onClick={() => injectScenario(s.id)}
                  className={`flex flex-col items-center gap-0.5 rounded-md px-1 py-1.5 text-[10px] font-medium ring-1 transition ${
                    active
                      ? 'text-white ring-white/40'
                      : 'bg-scada-panel/70 text-slate-300 ring-scada-border hover:text-white'
                  }`}
                  style={active ? { backgroundColor: s.color + '33', boxShadow: `0 0 0 1px ${s.color}` } : undefined}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: s.color, boxShadow: active ? `0 0 6px ${s.color}` : undefined }}
                  />
                  <span className="leading-tight">{s.short}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {!webglOk && (
        <div className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-amber-500/15 px-3 py-1 text-[10px] text-amber-400 ring-1 ring-amber-500/40">
          当前环境不支持 WebGL，已降级为 2D 动态视图
        </div>
      )}
    </div>
  )
}
