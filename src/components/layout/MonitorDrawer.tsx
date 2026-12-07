import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, PanelRightClose, PanelRightOpen } from 'lucide-react'
import { useSimulation } from '../../state/SimulationContext'
import { useIsMobile } from '../../lib/useMediaQuery'
import KpiCards from '../scada/KpiCards'
import PowerChart from '../scada/PowerChart'
import TempVibrationChart from '../scada/TempVibrationChart'
import PartDetailCard from '../scada/PartDetailCard'
import AlarmLog from '../scada/AlarmLog'
import AiTutorPanel from '../ai/AiTutorPanel'

export type DrawerMode = 'lab' | 'challenge'

const SPRING = { type: 'spring', stiffness: 380, damping: 32 } as const
const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

const LAB_TABS = [
  { id: 'part', label: '部件详情' },
  { id: 'alarm', label: '实时告警' },
  { id: 'ai', label: 'AI 诊断导师' },
] as const

const CHALLENGE_TABS = [
  { id: 'ai', label: 'AI 诊断导师' },
  { id: 'part', label: '部件详情' },
] as const

type TabId = (typeof LAB_TABS)[number]['id'] | (typeof CHALLENGE_TABS)[number]['id']

/** 抽屉主体内容：头部 + KPI + 曲线 + 分段切换区（桌面侧抽屉 / 移动端底部 Sheet 共用） */
function DrawerBody({
  mode,
  onClose,
  onOpenForm,
  tab,
  setTab,
}: {
  mode: DrawerMode
  onClose: () => void
  onOpenForm?: () => void
  tab: TabId
  setTab: (t: TabId) => void
}) {
  const { selectedTurbine } = useSimulation()
  const tabs: readonly { id: TabId; label: string }[] =
    mode === 'lab' ? LAB_TABS : CHALLENGE_TABS
  const active: TabId = tabs.some((t) => t.id === tab) ? tab : tabs[0].id

  return (
    <>
      {/* 头部 */}
      <div className="flex shrink-0 items-center justify-between px-3.5 pb-2 pt-3">
        <div className="flex items-baseline gap-2">
          <span className="text-[13px] font-semibold text-zinc-50">实时监测</span>
          <span className="font-mono text-[11px] text-zinc-500">
            {selectedTurbine.id}
          </span>
        </div>
        <button
          onClick={onClose}
          title="收起监测面板"
          aria-label="收起监测面板"
          className="rounded-full p-1 text-zinc-500 transition-colors hover:bg-white/[0.06] hover:text-zinc-200"
        >
          <PanelRightClose className="h-4 w-4" />
        </button>
      </div>

      {/* 主体：KPI → 曲线 → 分段切换区 */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3.5 pb-3">
        <KpiCards />

        <div className="mt-3 h-[128px] shrink-0">
          <PowerChart />
        </div>
        <div className="mt-3 h-[128px] shrink-0">
          <TempVibrationChart />
        </div>

        {/* 底部复用切换区（layoutId 弹簧滑块） */}
        <div className="mt-3.5 flex shrink-0 items-center gap-0.5 rounded-full bg-white/[0.04] p-0.5 ring-1 ring-white/[0.06]">
          {tabs.map((t) => {
            const isActive = active === t.id
            return (
              <motion.button
                key={t.id}
                whileTap={{ scale: 0.97 }}
                onClick={() => setTab(t.id)}
                className="relative flex-1 rounded-full py-1 text-[11px] font-medium"
              >
                {isActive && (
                  <motion.span
                    layoutId="drawer-tab-pill"
                    transition={SPRING}
                    className="absolute inset-0 rounded-full bg-white/[0.10] ring-1 ring-white/[0.14]"
                  />
                )}
                <span
                  className={`relative transition-colors ${
                    isActive ? 'text-zinc-50' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {t.label}
                </span>
              </motion.button>
            )
          })}
        </div>

        <div className="mt-2.5 flex min-h-[216px] flex-1 flex-col">
          {active === 'part' && <PartDetailCard />}
          {active === 'alarm' && <AlarmLog />}
          {active === 'ai' && <AiTutorPanel onOpenForm={onOpenForm} />}
        </div>
      </div>
    </>
  )
}

export default function MonitorDrawer({
  mode,
  collapsed,
  onToggle,
  onOpenForm,
}: {
  mode: DrawerMode
  collapsed: boolean
  onToggle: () => void
  onOpenForm?: () => void
}) {
  const isMobile = useIsMobile()
  const [tab, setTab] = useState<TabId>(mode === 'lab' ? 'part' : 'ai')

  // ============ 移动端：底部可收起 Sheet（收起态入口统一由 Viewport3D 底部 Dock 提供） ============
  if (isMobile) {
    return (
      <>
        {/* 展开态：底部半屏/高屏面板 */}
        <AnimatePresence>
          {!collapsed && (
            <>
              <motion.div
                key="mobile-sheet-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
                className="fixed inset-0 z-30 bg-zinc-950/40"
                onClick={onToggle}
              />
              <motion.aside
                key="mobile-sheet"
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ duration: 0.3, ease: EASE }}
                className="island pointer-events-auto fixed inset-x-0 bottom-0 z-40 flex max-h-[75dvh] w-full flex-col overflow-hidden rounded-t-3xl"
              >
                {/* 顶部拉起把手 + 关闭 */}
                <div className="flex shrink-0 flex-col items-center pt-2">
                  <span className="h-1 w-9 rounded-full bg-white/25" />
                  <button
                    onClick={onToggle}
                    aria-label="收起监测面板"
                    title="收起监测面板"
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-white/[0.06] hover:text-zinc-200"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </button>
                </div>
                <DrawerBody
                  mode={mode}
                  onClose={onToggle}
                  onOpenForm={onOpenForm}
                  tab={tab}
                  setTab={setTab}
                />
              </motion.aside>
            </>
          )}
        </AnimatePresence>
      </>
    )
  }

  // ============ 桌面端：右侧悬浮抽屉（保持像素级不变） ============
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 top-16 z-20 flex items-start">
      <AnimatePresence initial={false}>
        {!collapsed && (
          <motion.aside
            key="drawer"
            initial={{ opacity: 0, x: 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 28 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="island pointer-events-auto flex h-full w-[360px] flex-col overflow-hidden rounded-2xl"
          >
            <DrawerBody
              mode={mode}
              onClose={onToggle}
              onOpenForm={onOpenForm}
              tab={tab}
              setTab={setTab}
            />
          </motion.aside>
        )}
      </AnimatePresence>

      {collapsed && (
        <motion.button
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.22, ease: EASE }}
          whileTap={{ scale: 0.97 }}
          onClick={onToggle}
          title="展开监测抽屉"
          aria-label="展开监测抽屉"
          className="island pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 transition-colors hover:text-zinc-50"
        >
          <PanelRightOpen className="h-4 w-4" />
        </motion.button>
      )}
    </div>
  )
}
