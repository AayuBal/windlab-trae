import { useState } from 'react'
import TopNav from './components/layout/TopNav'
import TurbineOverview from './components/layout/TurbineOverview'
import QuickGuide from './components/layout/QuickGuide'
import WelcomeCard from './components/layout/WelcomeCard'
import MonitorDrawer from './components/layout/MonitorDrawer'
import AssessmentView from './components/assessment/AssessmentView'
import Viewport3D from './components/viewport/Viewport3D'
import ChallengeView from './components/challenge/ChallengeView'
import { useSimulation } from './state/SimulationContext'
import { useChallenge } from './state/ChallengeContext'
import { useTour } from './state/TourContext'
import {
  clearGuideDismissed,
  isGuideDismissed,
  isWelcomeSeen,
  markWelcomeSeen,
} from './lib/guide'
import { useIsMobile } from './lib/useMediaQuery'

export default function App() {
  const { viewMode } = useSimulation()
  const { phase } = useChallenge()
  const { start: startTour } = useTour()
  const isMobile = useIsMobile()
  // 移动端默认收起监测面板，确保 3D 风机主体完整露出、可直接单指旋转/双指缩放
  const [drawerOpen, setDrawerOpen] = useState<boolean>(() => !isMobile)
  const toggleDrawer = () => setDrawerOpen((o) => !o)

  // 首次进入：欢迎概念卡（localStorage 记录已阅读状态）
  const [welcomeOpen, setWelcomeOpen] = useState<boolean>(() => !isWelcomeSeen())
  // 3 步任务卡：关闭欢迎卡后柔和出现；「?」可随时重新唤起（重置步骤进度）
  const [guideOpen, setGuideOpen] = useState<boolean>(() => !isGuideDismissed())
  const [guideKey, setGuideKey] = useState(0)

  /** 关闭欢迎卡 → 进入自由仿真，并（重新）展开 3 步任务卡 */
  const closeWelcome = () => {
    markWelcomeSeen()
    setWelcomeOpen(false)
    clearGuideDismissed()
    setGuideOpen(true)
    setGuideKey((k) => k + 1)
  }

  /** 欢迎卡次按钮：关闭卡片并自动播放 10 秒高光导览 */
  const startTourFromWelcome = () => {
    markWelcomeSeen()
    setWelcomeOpen(false)
    clearGuideDismissed()
    setGuideOpen(true)
    setGuideKey((k) => k + 1)
    startTour()
  }

  const closeGuide = () => setGuideOpen(false)

  // 全屏 3D 舞台：实验室常驻；闯关模式抽题后铺底
  const stageOn = viewMode === 'lab' || (viewMode === 'challenge' && phase !== 'idle')

  // 3 步任务卡：仅桌面端展示（移动端完全隐藏，避免遮挡 3D 风机与底部按钮；引导入口收进顶部 ? 菜单）
  const showGuide =
    !welcomeOpen && !isMobile && (viewMode === 'lab' || viewMode === 'challenge')

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-scada-bg text-zinc-100 max-md:h-[100dvh]">
      {stageOn && (
        <Viewport3D
          drawerOpen={drawerOpen}
          challengeRunning={phase === 'running'}
          onToggleDrawer={toggleDrawer}
        />
      )}

      <TopNav onOpenWelcome={() => setWelcomeOpen(true)} />

      {/* 左上悬浮列：5 机位列表 + 3 步任务卡（不遮挡 3D 风机主体） */}
      <div className="pointer-events-none fixed left-4 top-16 z-20 flex flex-col gap-2 max-md:top-[108px]">
        {viewMode === 'lab' && <TurbineOverview />}
        {showGuide && <QuickGuide key={guideKey} open={guideOpen} onClose={closeGuide} />}
      </div>

      {viewMode === 'lab' && (
        <MonitorDrawer mode="lab" collapsed={!drawerOpen} onToggle={toggleDrawer} />
      )}
      {viewMode === 'challenge' && (
        <ChallengeView drawerOpen={drawerOpen} onToggleDrawer={toggleDrawer} />
      )}
      {viewMode === 'assessment' && <AssessmentView />}

      {/* 首次进入的欢迎概念卡：背景不铺纯黑遮罩，3D 风机持续作为动态舞台 */}
      <WelcomeCard
        open={welcomeOpen}
        onExplore={closeWelcome}
        onTour={startTourFromWelcome}
      />
    </div>
  )
}
