import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useSimulation } from '../../state/SimulationContext'
import { fmtShort } from '../../lib/format'
import { THRESHOLDS } from '../../lib/physics'
import ChartPanel, { LegendItem } from './ChartPanel'

export default function TempVibrationChart() {
  const { selectedTurbine } = useSimulation()
  const data = selectedTurbine.history.map((p) => ({
    label: fmtShort(p.t),
    油温: Number(p.gearboxTemp.toFixed(1)),
    振动: Number(p.vibration.toFixed(2)),
  }))

  return (
    <ChartPanel
      title="齿轮箱油温 & 主轴振动"
      tag="°C / mm/s · 阈值告警"
      className="h-full"
      legend={
        <>
          <LegendItem color="#F59E0B" label="油温" />
          <LegendItem color="#06B6D4" label="振动" />
          <LegendItem color="#EF4444" label="告警阈值线" dashed />
        </>
      }
    >
      {data.length === 0 ? (
        <div className="flex h-full items-center justify-center text-[11px] text-slate-600">
          正在采集数据…
        </div>
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -10 }}>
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
              yAxisId="temp"
              domain={[40, 110]}
              tick={{ fill: '#F59E0B', fontSize: 10 }}
              tickLine={false}
              axisLine={{ stroke: '#1E293B' }}
              width={38}
            />
            <YAxis
              yAxisId="vib"
              orientation="right"
              domain={[0, 8]}
              tick={{ fill: '#06B6D4', fontSize: 10 }}
              tickLine={false}
              axisLine={{ stroke: '#1E293B' }}
              width={38}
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
            <ReferenceLine
              yAxisId="temp"
              y={THRESHOLDS.gearboxTempWarn}
              stroke="#F59E0B"
              strokeDasharray="4 3"
              strokeWidth={1}
            />
            <ReferenceLine
              yAxisId="temp"
              y={THRESHOLDS.gearboxTempFault}
              stroke="#EF4444"
              strokeDasharray="4 3"
              strokeWidth={1}
            />
            <ReferenceLine
              yAxisId="vib"
              y={THRESHOLDS.vibFault}
              stroke="#EF4444"
              strokeDasharray="4 3"
              strokeWidth={1}
            />
            <Line
              yAxisId="temp"
              type="monotone"
              dataKey="油温"
              stroke="#F59E0B"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
            <Line
              yAxisId="vib"
              type="monotone"
              dataKey="振动"
              stroke="#06B6D4"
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
