import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ClipboardList,
  FlaskConical,
  Settings,
  Target,
  Wind,
  X,
} from 'lucide-react'
import { useSimulation } from '../../state/SimulationContext'
import type { ViewMode } from '../../types'
import {
  DEFAULT_AI_CONFIG,
  loadAiConfig,
  saveAiConfig,
  type AiConfig,
} from '../../lib/aiConfig'

const TABS: { id: ViewMode; label: string; icon: typeof Wind }[] = [
  { id: 'lab', label: '自由仿真实验室', icon: FlaskConical },
  { id: 'challenge', label: '故障诊断闯关', icon: Target },
  { id: 'assessment', label: '前测与后测', icon: ClipboardList },
]

export default function TopNav() {
  const { viewMode, setViewMode } = useSimulation()
  const [open, setOpen] = useState(false)
  const [cfg, setCfg] = useState<AiConfig>(DEFAULT_AI_CONFIG)

  useEffect(() => {
    setCfg(loadAiConfig())
  }, [])

  const save = (patch: Partial<AiConfig>) => {
    const next = { ...cfg, ...patch }
    setCfg(next)
    saveAiConfig(next)
  }

  return (
    <header className="relative z-20 flex h-12 shrink-0 items-center justify-between border-b border-scada-border bg-scada-panel/90 px-4 backdrop-blur">
      {/* Logo */}
      <div className="flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded bg-tech-cyan/15 ring-1 ring-tech-cyan/40">
          <Wind className="h-4 w-4 text-tech-cyan" />
        </div>
        <div className="leading-tight">
          <div className="text-[13px] font-semibold tracking-wide text-slate-100">
            风语 <span className="text-tech-cyan">WindLab</span>
          </div>
          <div className="text-[9px] uppercase tracking-[0.18em] text-slate-500">
            Wind Fault AI Trainer
          </div>
        </div>
      </div>

      {/* Tabs */}
      <nav className="flex items-center gap-1 rounded-lg bg-scada-bg/60 p-1 ring-1 ring-scada-border">
        {TABS.map((tab) => {
          const Icon = tab.icon
          const active = viewMode === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => setViewMode(tab.id)}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? 'bg-tech-cyan/15 text-tech-cyan ring-1 ring-tech-cyan/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          )
        })}
      </nav>

      {/* AI 设置 */}
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-md border border-scada-border bg-scada-bg/60 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-tech-cyan/50 hover:text-tech-cyan"
      >
        <Settings className="h-3.5 w-3.5" />
        AI 引擎设置
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          >
            <div
              className="max-h-[90vh] w-[420px] max-w-full overflow-y-auto rounded-xl border border-scada-border bg-scada-panel p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100">
                AI 引擎设置
              </h3>
              <button
                onClick={() => setOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-scada-border hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-3 text-[11px] leading-relaxed text-slate-400">
              默认使用本地结构化机理推理引擎（免 Key 永不宕机）。填入以下信息可启用增强大模型引擎；凭据仅存浏览器 localStorage，不上传服务器。
            </p>
            <label className="mb-3 flex items-center justify-between rounded-lg bg-scada-bg/50 px-3 py-2 ring-1 ring-scada-border">
              <span className="text-xs text-slate-300">启用增强引擎</span>
              <input
                type="checkbox"
                checked={cfg.enabled}
                onChange={(e) => save({ enabled: e.target.checked })}
                className="h-4 w-4 accent-tech-cyan"
              />
            </label>
            {[
              { k: 'baseUrl' as const, label: 'Base URL', ph: 'https://ark.cn-beijing.volces.com/api/v3' },
              { k: 'model' as const, label: 'Model', ph: 'doubao-pro / deepseek-chat' },
              { k: 'apiKey' as const, label: 'API Key', ph: 'sk-...' },
            ].map((f) => (
              <label key={f.k} className="mb-2 block">
                <span className="mb-1 block text-[11px] text-slate-400">
                  {f.label}
                </span>
                <input
                  type={f.k === 'apiKey' ? 'password' : 'text'}
                  value={cfg[f.k]}
                  placeholder={f.ph}
                  onChange={(e) => save({ [f.k]: e.target.value } as Partial<AiConfig>)}
                  className="w-full rounded-md border border-scada-border bg-scada-bg px-3 py-1.5 text-xs text-slate-200 outline-none focus:border-tech-cyan/60"
                />
              </label>
            ))}
            <div className="mt-3 flex justify-end gap-2">
              <button
                onClick={() => setOpen(false)}
                className="rounded-md bg-tech-cyan/15 px-3 py-1.5 text-xs font-medium text-tech-cyan ring-1 ring-tech-cyan/40 hover:bg-tech-cyan/25"
              >
                完成
              </button>
            </div>
            </div>
          </div>,
          document.body,
        )}
    </header>
  )
}
