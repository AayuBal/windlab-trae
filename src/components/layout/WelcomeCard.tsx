// ===== 风语 WindLab · 首次进入「极简欢迎概念卡」 =====
// 屏幕正中柔和淡入的曜石毛玻璃卡片；不铺纯黑遮罩，背后 3D 海上大风机持续实时旋转作为动态舞台。

import { AnimatePresence, motion } from 'framer-motion'
import { Activity, Box, Play, Sparkles, Wind } from 'lucide-react'

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

const CAPABILITIES = [
  {
    icon: Box,
    title: '3D 多环境透视数字孪生',
    desc: '海上 / 戈壁 / 草原三风场一键切换，机舱透视直击内部部件',
  },
  {
    icon: Activity,
    title: '5 大真实物理机理故障仿真',
    desc: '过热、结冰、偏航、变流器等故障与 SCADA 曲线实时联动',
  },
  {
    icon: Sparkles,
    title: '苏格拉底 AI 导师闯关实训',
    desc: '隐身抽题、引导式排查、工单评分与复盘',
  },
]

export default function WelcomeCard({
  open,
  onExplore,
  onTour,
}: {
  open: boolean
  onExplore: () => void
  onTour: () => void
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.36, ease: EASE }}
          className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.42, ease: EASE }}
            className="pointer-events-auto w-[620px] max-w-full rounded-3xl border border-white/10 bg-zinc-950/75 p-7 shadow-2xl backdrop-blur-2xl"
          >
            {/* 顶部极简徽标 + 标题 */}
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.08] ring-1 ring-white/[0.10]">
                <Wind className="h-4 w-4 text-zinc-100" />
              </div>
              <h1 className="text-[17px] font-semibold leading-snug tracking-wide text-zinc-50">
                风语 WindLab
                <span className="text-zinc-400"> · 交互式风电故障诊断 AI 实训台</span>
              </h1>
            </div>

            {/* 一句话价值定位 */}
            <p className="mt-3.5 text-[12.5px] leading-relaxed text-zinc-400">
              在浏览器里亲手操控 6MW 数字孪生风机，通过实时 SCADA 波形与 AI
              导师掌握工业故障排查。
            </p>

            {/* 3 栏核心能力 */}
            <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {CAPABILITIES.map((c) => {
                const Icon = c.icon
                return (
                  <div
                    key={c.title}
                    className="rounded-2xl bg-white/[0.03] px-3.5 py-3 ring-1 ring-white/[0.07]"
                  >
                    <Icon className="h-4 w-4 text-zinc-300" />
                    <div className="mt-2 text-[12px] font-medium leading-snug text-zinc-100">
                      {c.title}
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
                      {c.desc}
                    </p>
                  </div>
                )
              })}
            </div>

            {/* 双行动按钮 */}
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={onExplore}
                className="flex items-center gap-1.5 rounded-full bg-zinc-100 px-5 py-2 text-[12.5px] font-semibold text-zinc-900 transition-colors hover:bg-white"
              >
                <Play className="h-3.5 w-3.5" />
                开始自由探索
              </motion.button>
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={onTour}
                className="flex items-center gap-1.5 rounded-full bg-white/[0.06] px-5 py-2 text-[12.5px] font-medium text-zinc-200 ring-1 ring-white/[0.12] backdrop-blur-md transition-colors hover:bg-white/[0.10] hover:text-zinc-50"
              >
                <Sparkles className="h-3.5 w-3.5 text-zinc-400" />
                10 秒自动导览
              </motion.button>
              <span className="ml-auto hidden text-[11px] text-zinc-600 sm:inline">
                随时可在右上角「?」重新打开
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
