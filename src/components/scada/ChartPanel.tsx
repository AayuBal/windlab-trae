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
    <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-[9.5px] text-slate-400">
      <span
        className="inline-block w-3.5"
        style={{ borderTop: `2px ${dashed ? 'dashed' : 'solid'} ${color}` }}
      />
      {label}
    </span>
  )
}

export default function ChartPanel({ title, tag, legend, className, children }: Props) {
  return (
    <div
      className={`flex flex-col overflow-hidden rounded-lg border border-scada-border bg-scada-panel/70 ${className ?? ''}`}
    >
      <div className="flex items-center gap-2 border-b border-scada-border px-3 py-1.5">
        <span className="shrink-0 text-[11px] font-medium text-slate-300">{title}</span>
        {legend && (
          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-x-2.5 gap-y-0.5 overflow-hidden">
            {legend}
          </div>
        )}
        {tag && (
          <span className="shrink-0 rounded bg-scada-bg px-1.5 py-0.5 font-mono text-[9px] text-tech-cyan ring-1 ring-scada-border">
            {tag}
          </span>
        )}
      </div>
      <div className="min-h-0 flex-1 p-1">{children}</div>
    </div>
  )
}
