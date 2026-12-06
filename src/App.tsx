import TopNav from './components/layout/TopNav'
import TurbineOverview from './components/layout/TurbineOverview'
import AssessmentView from './components/assessment/AssessmentView'
import Viewport3D from './components/viewport/Viewport3D'
import KpiCards from './components/scada/KpiCards'
import PowerChart from './components/scada/PowerChart'
import TempVibrationChart from './components/scada/TempVibrationChart'
import PartDetailCard from './components/scada/PartDetailCard'
import AlarmLog from './components/scada/AlarmLog'
import AiTutorPanel from './components/ai/AiTutorPanel'
import ChallengeView from './components/challenge/ChallengeView'
import { useSimulation } from './state/SimulationContext'

function LabView() {
  return (
    <div className="flex min-h-0 flex-1 gap-2 p-2">
      {/* 左：3D 数字孪生视口 */}
      <div className="h-full min-h-0 w-[42%] min-w-0">
        <Viewport3D />
      </div>

      {/* 中：SCADA 监测台 */}
      <div className="flex min-h-0 flex-1 min-w-0 flex-col gap-2">
        <KpiCards />
        <div className="h-[200px] shrink-0">
          <PowerChart />
        </div>
        <div className="h-[200px] shrink-0">
          <TempVibrationChart />
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-2 gap-2">
          <PartDetailCard />
          <AlarmLog />
        </div>
      </div>

      {/* 右：AI 诊断导师（可收起） */}
      <AiTutorPanel />
    </div>
  )
}

export default function App() {
  const { viewMode } = useSimulation()
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-scada-bg text-slate-200">
      <TopNav />
      <TurbineOverview />
      {viewMode === 'lab' && <LabView />}
      {viewMode === 'challenge' && <ChallengeView />}
      {viewMode === 'assessment' && <AssessmentView />}
    </div>
  )
}
