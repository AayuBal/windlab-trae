import { motion } from 'framer-motion'
import { ClipboardList, Target, Timer } from 'lucide-react'
import { useChallenge } from '../../state/ChallengeContext'

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

/** 闯关进行中底部居中导引条：文案 + 计时器 + 主行动按钮 */
export default function ChallengeGuideBar({
  onOpenForm,
}: {
  onOpenForm: () => void
}) {
  const { challengeCase, answers, liveElapsedSec } = useChallenge()

  const filled = [answers.part, answers.root, answers.measure].filter(Boolean).length

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.3, ease: EASE }}
      className="island pointer-events-auto flex items-center gap-3 rounded-full px-4 py-2 max-md:w-full max-md:flex-col max-md:items-stretch max-md:gap-2 max-md:rounded-2xl max-md:px-3 max-md:py-2.5"
    >
      {/* 顶部：故障图标 + 提示文案（移动端两行截断）+ 计时器 */}
      <div className="flex min-w-0 items-center gap-3 max-md:gap-2">
        <Target className="h-3.5 w-3.5 shrink-0 text-amber-400" />
        <span className="min-w-0 flex-1 text-[11.5px] text-zinc-300 max-md:line-clamp-2">
          {challengeCase?.turbineId ?? '--'} 异常巡检中 · 观察 3D/曲线或问 AI 导师
        </span>
        <span className="h-3 w-px shrink-0 bg-white/10 max-md:hidden" />
        <span className="flex shrink-0 items-center gap-1 font-mono text-[11px] tabular-nums text-amber-400">
          <Timer className="h-3 w-3" />
          {liveElapsedSec}s
        </span>
      </div>
      <motion.button
        whileTap={{ scale: 0.96 }}
        onClick={onOpenForm}
        className="flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-zinc-100 px-4 py-1.5 text-[12px] font-semibold text-zinc-900 transition-colors hover:bg-white max-md:w-full"
      >
        <ClipboardList className="h-3.5 w-3.5" />
        填写诊断工单
        <span className="font-mono text-[10.5px] text-zinc-600">({filled}/3)</span>
      </motion.button>
    </motion.div>
  )
}
