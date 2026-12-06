import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useSimulation } from '../../state/SimulationContext'
import { fmtShort } from '../../lib/format'
import ChartPanel, { LegendItem } from './ChartPanel'

export default function PowerChart() {
  const { selectedTurbine } = useSimulation()
  const data = selectedTurbine.history.map((p) => ({
    label: fmtShort(p.t),
    理论功率: Math.round(p.theoreticalPower),
    实际功率: Math.round(p.actualPower),
  }))

  return (
    <ChartPanel
      title="实际功率 vs 理论功率"
      tag="kW · 近 30s"
      className="h-full"
      legend={
        <>
          <LegendItem color="#10B981" label="实际功率" />
          <LegendItem color="#06B6D4" label="理论功率" dashed />
        </>
      }
    >
      {data.length === 0 ? (
        <div className="flex h-full items-center justify-center text-[11px] text-slate-600">
          正在采集数据…
        </div>
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 6, right: 12, bottom: 0, left: -10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: '#64748B', fontSize: 10 }}
              tickLine={false}
              axisLine={{ stroke: '#1E293B' }}
              interval="preserveStartEnd"
              minTickGap={24}
            />
            <YAxis
              domain={[0, 6500]}
              tick={{ fill: '#64748B', fontSize: 10 }}
              tickLine={false}
              axisLine={{ stroke: '#1E293B' }}
              width={42}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: 'rgba(15,23,42,0.95)',
                border: '1px solid #1E293B',
                borderRadius: 6,
                fontSize: 11,
              }}
              labelStyle={{ color: '#94A3B8' }}
            />
            <Line
              type="monotone"
              dataKey="理论功率"
              stroke="#06B6D4"
              strokeWidth={1.8}
              dot={false}
              strokeDasharray="5 3"
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="实际功率"
              stroke="#10B981"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      )}
    </ChartPanel>
  )
}
