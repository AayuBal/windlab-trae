import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ClipboardList,
  FlaskConical,
  Play,
  Settings,
  Sparkles,
  Target,
  Wind,
  X,
} from 'lucide-react'
import { useSimulation } from '../../state/SimulationContext'
import { useTour } from '../../state/TourContext'
import type { ViewMode } from '../../types'
import {
  DEFAULT_AI_CONFIG,
  loadAiConfig,
  saveAiConfig,
  type AiConfig,
} from '../../lib/aiConfig'

const TABS: { id: ViewMode; label: string; icon: typeof Wind }[] = [
  { id: 'lab', label: '自由仿真', icon: FlaskConical },
  { id: 'challenge', label: '故障闯关', icon: Target },
  { id: 'assessment', label: '前测对比', icon: ClipboardList },
]

const SPRING = { type: 'spring', stiffness: 380, damping: 32 } as const
const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

export default function TopNav({ onOpenWelcome }: { onOpenWelcome: () => void }) {
  const { viewMode, setViewMode } = useSimulation()
  const { start: startTour } = useTour()
  const [open, setOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [cfg, setCfg] = useState<AiConfig>(DEFAULT_AI_CONFIG)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setCfg(loadAiConfig())
  }, [])

  // 点击菜单外部即收起
  useEffect(() => {
    if (!menuOpen) return
    const onDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false)
    }
    window.addEventListener('pointerdown', onDown)
    return () => window.removeEventListener('pointerdown', onDown)
  }, [menuOpen])

  const save = (patch: Partial<AiConfig>) => {
    const next = { ...cfg, ...patch }
    setCfg(next)
    saveAiConfig(next)
  }

  return (
    <header className="pointer-events-none fixed inset-x-4 top-3 z-30 flex items-center justify-between max-md:grid max-md:grid-cols-2 max-md:top-2 max-md:gap-y-1 max-md:items-center">
      {/* Logo */}
      <div className="island pointer-events-auto flex items-center gap-2 rounded-full py-1.5 pl-2 pr-3.5 max-md:col-start-1 max-md:row-start-1 max-md:justify-self-start max-md:py-1 max-md:pl-1.5 max-md:pr-3">
        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-white/[0.08]">
          <Wind className="h-3.5 w-3.5 text-zinc-100" />
        </div>
        <div className="leading-none">
          <div className="text-[12.5px] font-semibold tracking-wide text-zinc-50">
            风语 <span className="text-zinc-400">WindLab</span>
          </div>
        </div>
      </div>

      {/* 居中悬浮胶囊导航（layoutId 弹簧滑块） */}
      <nav className="island pointer-events-auto flex items-center gap-0.5 rounded-full p-1 max-md:col-span-2 max-md:row-start-2 max-md:w-full max-md:justify-center">
        {TABS.map((tab) => {
          const Icon = tab.icon
          const active = viewMode === tab.id
          return (
            <motion.button
              key={tab.id}
              whileTap={{ scale: 0.97 }}
              onClick={() => setViewMode(tab.id)}
              className="relative flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium max-md:flex-1 max-md:justify-center max-md:px-2 max-md:py-1.5"
            >
              {active && (
                <motion.span
                  layoutId="nav-pill"
                  transition={SPRING}
                  className="absolute inset-0 rounded-full bg-white/[0.10] ring-1 ring-white/[0.14]"
                />
              )}
              <Icon
                className={`relative h-3.5 w-3.5 transition-colors ${
                  active ? 'text-zinc-50' : 'text-zinc-500'
                }`}
              />
              <span
                className={`relative whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'text-zinc-50' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </span>
            </motion.button>
          )
        })}
      </nav>

      {/* 右上：新手引导菜单（?）+ AI 引擎设置（图标按钮 + Portal 居中弹窗） */}
      <div
        ref={menuRef}
        className="pointer-events-auto relative flex items-center gap-1.5 max-md:col-start-2 max-md:row-start-1 max-md:justify-self-end"
      >
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={() => setMenuOpen((v) => !v)}
          title="新手引导：欢迎概念卡 / 10 秒自动导览"
          aria-label="新手引导"
          className="island flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold text-zinc-500 transition-colors hover:text-zinc-100"
        >
          ?
        </motion.button>
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={() => setOpen(true)}
          title="AI 引擎设置"
          aria-label="AI 引擎设置"
          className="island flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 transition-colors hover:text-zinc-50"
        >
          <Settings className="h-4 w-4" />
        </motion.button>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.97 }}
              transition={{ duration: 0.18, ease: EASE }}
              className="absolute right-0 top-10 z-40 w-[196px] rounded-2xl border border-white/10 bg-zinc-950/90 p-1.5 shadow-2xl backdrop-blur-xl"
            >
              <button
                onClick={() => {
                  setMenuOpen(false)
                  onOpenWelcome()
                }}
                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[11.5px] text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-zinc-50"
              >
                <Wind className="h-3.5 w-3.5 text-zinc-500" />
                欢迎概念卡
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false)
                  startTour()
                }}
                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[11.5px] text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-zinc-50"
              >
                <Play className="h-3.5 w-3.5 text-zinc-500" />
                10 秒自动导览
              </button>
              <div className="mt-0.5 flex items-center gap-1.5 px-2.5 pb-1 pt-1 text-[10.5px] text-zinc-500">
                <Sparkles className="h-3 w-3" />
                关闭欢迎卡后自动展开 3 步任务卡
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: EASE }}
              className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
              onClick={() => setOpen(false)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: 6 }}
                transition={{ duration: 0.24, ease: EASE }}
                className="max-h-[90vh] w-[420px] max-w-full overflow-y-auto rounded-2xl border border-white/[0.08] bg-zinc-900/90 p-5 shadow-2xl backdrop-blur-xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-zinc-50">AI 引擎设置</h3>
                  <button
                    onClick={() => setOpen(false)}
                    className="rounded-full p-1 text-zinc-500 transition-colors hover:bg-white/[0.06] hover:text-zinc-200"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <p className="mb-3 text-[11px] leading-relaxed text-zinc-400">
                  默认使用本地结构化机理推理引擎（免 Key 永不宕机）。填入以下信息可启用增强大模型引擎；凭据仅存浏览器 localStorage，不上传服务器。
                </p>
                <label className="mb-3 flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2 ring-1 ring-white/[0.08]">
                  <span className="text-xs text-zinc-300">启用增强引擎</span>
                  <input
                    type="checkbox"
                    checked={cfg.enabled}
                    onChange={(e) => save({ enabled: e.target.checked })}
                    className="h-4 w-4 accent-zinc-100"
                  />
                </label>
                {[
                  { k: 'baseUrl' as const, label: 'Base URL', ph: 'https://ark.cn-beijing.volces.com/api/v3' },
                  { k: 'model' as const, label: 'Model', ph: 'doubao-pro / deepseek-chat' },
                  { k: 'apiKey' as const, label: 'API Key', ph: 'sk-...' },
                ].map((f) => (
                  <label key={f.k} className="mb-2 block">
                    <span className="mb-1 block text-[11px] text-zinc-500">{f.label}</span>
                    <input
                      type={f.k === 'apiKey' ? 'password' : 'text'}
                      value={cfg[f.k]}
                      placeholder={f.ph}
                      onChange={(e) => save({ [f.k]: e.target.value } as Partial<AiConfig>)}
                      className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs text-zinc-100 outline-none transition-colors placeholder:text-zinc-600 focus:border-white/25"
                    />
                  </label>
                ))}
                <div className="mt-3 flex justify-end">
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setOpen(false)}
                    className="rounded-full bg-zinc-100 px-4 py-1.5 text-xs font-semibold text-zinc-900 transition-colors hover:bg-white"
                  >
                    完成
                  </motion.button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </header>
  )
}
