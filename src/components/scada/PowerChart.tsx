import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useSimulation } from '../../state/SimulationContext'
import { fmtShort } from '../../lib/format'
import ChartPanel, { LegendItem } from './ChartPanel'

const TOOLTIP_STYLE = {
  backgroundColor: 'rgba(18,18,22,0.92)',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: 10,
  fontSize: 11,
}

export default function PowerChart() {
  const { selectedTurbine } = useSimulation()
  const data = selectedTurbine.history.map((p) => ({
    label: fmtShort(p.t),
    理论功率: Math.round(p.theoreticalPower),
    实际功率: Math.round(p.actualPower),
  }))

  return (
    <ChartPanel
      title="功率对比"
      tag="kW · 30s"
      className="h-full"
      legend={
        <>
          <LegendItem color="#34D399" label="实际" />
          <LegendItem color="#A1A1AA" label="理论" dashed />
        </>
      }
    >
      {data.length === 0 ? (
        <div className="flex h-full items-center justify-center text-[11px] text-zinc-600">
          正在采集数据…
        </div>
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="wl-power-actual" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#34D399" stopOpacity={0.26} />
                <stop offset="100%" stopColor="#34D399" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(255,255,255,0.05)"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              tick={{ fill: '#71717A', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
              minTickGap={28}
            />
            <YAxis
              domain={[0, 6500]}
              tick={{ fill: '#71717A', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              width={38}
            />
            <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: '#A1A1AA' }} />
            <Area
              type="monotone"
              dataKey="理论功率"
              stroke="#A1A1AA"
              strokeWidth={1.5}
              strokeDasharray="4 3"
              fill="none"
              dot={false}
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="实际功率"
              stroke="#34D399"
              strokeWidth={1.5}
              fill="url(#wl-power-actual)"
              dot={false}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </ChartPanel>
  )
}
