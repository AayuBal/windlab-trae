import type { ReactNode } from 'react'

interface Props {
  title: string
  tag?: string
  legend?: ReactNode
  className?: string
  children: ReactNode
}

/** 紧凑彩色图例项：实线/虚线色块 + 文案 */
export function LegendItem({
  color,
  label,
  dashed = false,
}: {
  color: string
  label: string
  dashed?: boolean
}) {
  return (
    <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-[10.5px] text-zinc-500">
      <span
        className="inline-block w-3"
        style={{ borderTop: `1.5px ${dashed ? 'dashed' : 'solid'} ${color}` }}
      />
      {label}
    </span>
  )
}

/** 极简无框图表容器：仅保留标题行与紧凑图例，曲线区完全去边框 */
export default function ChartPanel({ title, tag, legend, className, children }: Props) {
  return (
    <div className={`flex flex-col ${className ?? ''}`}>
      <div className="mb-1 flex items-center gap-2 px-0.5">
        <span className="shrink-0 text-[13px] text-zinc-400">{title}</span>
        {legend && (
          <div className="flex min-w-0 flex-1 items-center justify-end gap-x-2.5 overflow-hidden">
            {legend}
          </div>
        )}
        {tag && (
          <span className="shrink-0 font-mono text-[10px] text-zinc-600">{tag}</span>
        )}
      </div>
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  )
}
