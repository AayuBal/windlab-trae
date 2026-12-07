import {
  Area,
  AreaChart,
  CartesianGrid,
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

const TOOLTIP_STYLE = {
  backgroundColor: 'rgba(18,18,22,0.92)',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: 10,
  fontSize: 11,
}

export default function TempVibrationChart() {
  const { selectedTurbine } = useSimulation()
  const data = selectedTurbine.history.map((p) => ({
    label: fmtShort(p.t),
    油温: Number(p.gearboxTemp.toFixed(1)),
    振动: Number(p.vibration.toFixed(2)),
  }))

  return (
    <ChartPanel
      title="油温 & 振动"
      tag="°C / mm/s"
      className="h-full"
      legend={
        <>
          <LegendItem color="#FBBF24" label="油温" />
          <LegendItem color="#E2E8F0" label="振动" />
          <LegendItem color="#F87171" label="阈值" dashed />
        </>
      }
    >
      {data.length === 0 ? (
        <div className="flex h-full items-center justify-center text-[11px] text-zinc-600">
          正在采集数据…
        </div>
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="wl-temp" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FBBF24" stopOpacity={0.24} />
                <stop offset="100%" stopColor="#FBBF24" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="wl-vib" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E2E8F0" stopOpacity={0.18} />
                <stop offset="100%" stopColor="#E2E8F0" stopOpacity={0} />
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
              yAxisId="temp"
              domain={[40, 110]}
              tick={{ fill: '#71717A', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              width={32}
            />
            <YAxis
              yAxisId="vib"
              orientation="right"
              domain={[0, 8]}
              tick={{ fill: '#71717A', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              width={26}
            />
            <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: '#A1A1AA' }} />
            <ReferenceLine
              yAxisId="temp"
              y={THRESHOLDS.gearboxTempWarn}
              stroke="#FBBF24"
              strokeDasharray="4 3"
              strokeOpacity={0.45}
              strokeWidth={1}
            />
            <ReferenceLine
              yAxisId="temp"
              y={THRESHOLDS.gearboxTempFault}
              stroke="#F87171"
              strokeDasharray="4 3"
              strokeOpacity={0.6}
              strokeWidth={1}
            />
            <ReferenceLine
              yAxisId="vib"
              y={THRESHOLDS.vibFault}
              stroke="#F87171"
              strokeDasharray="4 3"
              strokeOpacity={0.6}
              strokeWidth={1}
            />
            <Area
              yAxisId="temp"
              type="monotone"
              dataKey="油温"
              stroke="#FBBF24"
              strokeWidth={1.5}
              fill="url(#wl-temp)"
              dot={false}
              isAnimationActive={false}
            />
            <Area
              yAxisId="vib"
              type="monotone"
              dataKey="振动"
              stroke="#E2E8F0"
              strokeWidth={1.5}
              fill="url(#wl-vib)"
              dot={false}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </ChartPanel>
  )
}
