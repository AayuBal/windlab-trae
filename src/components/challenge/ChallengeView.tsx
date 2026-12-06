import { ClipboardCheck, Cpu, Eye, Play, Target } from 'lucide-react'
import Viewport3D from '../viewport/Viewport3D'
import KpiCards from '../scada/KpiCards'
import PowerChart from '../scada/PowerChart'
import TempVibrationChart from '../scada/TempVibrationChart'
import DiagnosisForm from './DiagnosisForm'
import ResultModal from './ResultModal'
import AiTutorPanel from '../ai/AiTutorPanel'
import { useChallenge } from '../../state/ChallengeContext'

function StartCard({ onStart }: { onStart: () => void }) {
  const rules = [
    {
      icon: Target,
      title: '随机隐藏故障',
      desc: '系统在 5 台机组中随机抽取 1 台，注入 1 种隐藏故障，故障名称全程不可见。',
    },
    {
      icon: Eye,
      title: '多源证据巡检',
      desc: '仅依据 3D 异常现象、SCADA 功率/油温振动曲线与部件传感器数值自主判断。',
    },
    {
      icon: ClipboardCheck,
      title: '三步工单作答',
      desc: '选择异常部件（30 分）→ 判断根因（40 分）→ 选择处置措施（30 分），满分 100。',
    },
    {
      icon: Cpu,
      title: 'AI 导师陪练',
      desc: '右侧 AI 诊断导师可随时给出证据链、根因排序与机理讲解，但不会直接泄露答案。',
    },
  ]
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-6">
      <div className="w-full max-w-2xl rounded-2xl border border-scada-border bg-scada-panel/80 p-7">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 ring-1 ring-amber-500/40">
            <Target className="h-6 w-6 text-amber-400" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-100">故障诊断闯关挑战</h2>
            <p className="text-[11px] text-slate-400">
              模拟真实风场值班场景 · 训练从现象到根因再到处置的完整诊断链路
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          {rules.map((r) => {
            const Icon = r.icon
            return (
              <div
                key={r.title}
                className="rounded-xl border border-scada-border bg-scada-bg/50 p-3"
              >
                <div className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-200">
                  <Icon className="h-3.5 w-3.5 text-tech-cyan" />
                  {r.title}
                </div>
                <p className="mt-1 text-[10.5px] leading-relaxed text-slate-400">{r.desc}</p>
              </div>
            )
          })}
        </div>

        <div className="mt-5 flex items-center justify-between rounded-xl border border-tech-cyan/30 bg-tech-cyan/5 px-4 py-3">
          <div className="text-[11px] leading-relaxed text-slate-300">
            提交后将立即评分，逐项对比
            <span className="text-tech-cyan">「你的判断 vs 标准答案」</span>
            并生成可一键复制的标准运维工单 &amp; 诊断复盘卡。
          </div>
          <button
            onClick={onStart}
            className="ml-4 flex shrink-0 items-center gap-1.5 rounded-lg bg-tech-cyan/20 px-5 py-2.5 text-[13px] font-semibold text-tech-cyan ring-1 ring-tech-cyan/50 transition hover:bg-tech-cyan/30"
          >
            <Play className="h-4 w-4" />
            开始随机抽题
          </button>
        </div>
      </div>
    </div>
  )
}

export default function ChallengeView() {
  const { phase, startChallenge } = useChallenge()

  if (phase === 'idle') {
    return <StartCard onStart={startChallenge} />
  }

  return (
    <div className="flex min-h-0 flex-1 gap-2 p-2">
      {/* 左：3D 透视巡检 */}
      <div className="h-full w-[43%] min-w-0">
        <Viewport3D />
      </div>

      {/* 中：遥测曲线 + 诊断工单 */}
      <div className="flex h-full min-h-0 flex-1 min-w-0 flex-col gap-2">
        <KpiCards />
        <div className="h-[158px] shrink-0">
          <PowerChart />
        </div>
        <div className="h-[158px] shrink-0">
          <TempVibrationChart />
        </div>
        <div className="min-h-0 flex-1">
          <DiagnosisForm />
        </div>
      </div>

      {/* 右：AI 诊断导师 */}
      <AiTutorPanel />

      {phase === 'submitted' && <ResultModal />}
    </div>
  )
}
