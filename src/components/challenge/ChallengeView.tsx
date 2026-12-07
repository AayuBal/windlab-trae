import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ClipboardCheck, Cpu, Eye, Play, Target } from 'lucide-react'
import MonitorDrawer from '../layout/MonitorDrawer'
import ChallengeGuideBar from './ChallengeGuideBar'
import DiagnosisModal from './DiagnosisModal'
import ResultModal from './ResultModal'
import { useChallenge } from '../../state/ChallengeContext'

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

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
    <div className="absolute inset-0 z-10 flex items-center justify-center overflow-y-auto px-6 pb-8 pt-20">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, ease: EASE }}
        className="island w-full max-w-2xl rounded-3xl p-7"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/[0.06] ring-1 ring-white/[0.08]">
            <Target className="h-5 w-5 text-amber-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-zinc-50">
              故障诊断闯关挑战
            </h2>
            <p className="text-[11.5px] text-zinc-400">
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
                className="rounded-2xl bg-white/[0.03] p-3.5 ring-1 ring-white/[0.06]"
              >
                <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-zinc-100">
                  <Icon className="h-3.5 w-3.5 text-zinc-400" />
                  {r.title}
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">{r.desc}</p>
              </div>
            )
          })}
        </div>

        <div className="mt-5 flex items-center justify-between gap-4 rounded-2xl bg-white/[0.03] px-4 py-3.5 ring-1 ring-white/[0.06]">
          <div className="text-[11.5px] leading-relaxed text-zinc-400">
            提交后将立即评分，逐项对比
            <span className="text-zinc-100">「你的判断 vs 标准答案」</span>
            并生成可一键复制的标准运维工单 &amp; 诊断复盘卡。
          </div>
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={onStart}
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-zinc-100 px-5 py-2.5 text-[12.5px] font-semibold text-zinc-900 transition-colors hover:bg-white"
          >
            <Play className="h-3.5 w-3.5" />
            开始随机抽题
          </motion.button>
        </div>
      </motion.div>
    </div>
  )
}

export default function ChallengeView({
  drawerOpen,
  onToggleDrawer,
}: {
  drawerOpen: boolean
  onToggleDrawer: () => void
}) {
  const { phase, startChallenge } = useChallenge()
  const [formOpen, setFormOpen] = useState(false)

  if (phase === 'idle') {
    return <StartCard onStart={startChallenge} />
  }

  // 桌面：导引条居中于底部（左 Dock 272px / 右抽屉 388px 之间）；移动端：全宽贴底
  const guideBarOffset = drawerOpen ? 'md:right-[388px]' : 'md:right-4'
  // 移动端：Sheet 拉起按钮上移，避开底部全宽导引条
  return (
    <>
      <MonitorDrawer
        mode="challenge"
        collapsed={!drawerOpen}
        onToggle={onToggleDrawer}
        onOpenForm={() => setFormOpen(true)}
      />

      {/* 闯关模式底部导引条（z-20；移动端全宽贴底，绝不裁切出右侧屏幕） */}
      <AnimatePresence initial={false}>
        {phase === 'running' && (
          <div
            key="challenge-guide"
            className={`pointer-events-none absolute z-20 flex justify-center bottom-3 left-3 right-3 md:bottom-4 md:left-[272px] ${guideBarOffset}`}
          >
            <ChallengeGuideBar onOpenForm={() => setFormOpen(true)} />
          </div>
        )}
      </AnimatePresence>

      <DiagnosisModal open={formOpen} onClose={() => setFormOpen(false)} />

      {phase === 'submitted' && <ResultModal />}
    </>
  )
}
