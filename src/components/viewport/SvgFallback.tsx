import { useMemo, type CSSProperties } from 'react'
import type { PartId, ScenarioId } from '../../types'

interface Props {
  windSpeed: number
  scenario: ScenarioId
  perspective: boolean
  selectedPart: PartId | null
  stealth?: boolean
  onPartClick: (p: PartId | null) => void
}

const FAULT_COLOR: Record<string, { parts: PartId[]; color: string }> = {
  S0: { parts: [], color: '' },
  S1: { parts: ['gearbox'], color: '#F59E0B' },
  S2: { parts: ['blades'], color: '#38BDF8' },
  S3: { parts: ['yaw'], color: '#F59E0B' },
  S4: { parts: ['generator', 'shaft'], color: '#EF4444' },
}

const YAW_DEG: Record<ScenarioId, number> = {
  S0: 0,
  S1: 0,
  S2: 0,
  S3: 18,
  S4: 0,
}

export default function SvgFallback({
  windSpeed,
  scenario,
  perspective,
  selectedPart,
  stealth = false,
  onPartClick,
}: Props) {
  const fault = FAULT_COLOR[scenario]
  const yawDeg = YAW_DEG[scenario]

  const rotorRpm = useMemo(() => {
    if (windSpeed < 3) return 0
    const base = Math.min(15, ((windSpeed - 3) / 9) * 15)
    return scenario === 'S2' ? base * 0.6 : base
  }, [windSpeed, scenario])
  const spinDuration = rotorRpm > 0 ? 60 / rotorRpm : 0
  const windDuration = Math.max(0.7, 3.4 - windSpeed * 0.11)

  const partStyle = (id: PartId): CSSProperties => {
    const isFault = fault.parts.includes(id)
    const isSel = selectedPart === id
    const color = isFault ? fault.color : isSel ? '#06B6D4' : '#94A3B8'
    return {
      cursor: 'pointer',
      stroke: color,
      strokeWidth: isSel ? 2.4 : isFault ? 1.8 : 1,
      fill: isFault ? fault.color + '55' : '#0B1120',
      transition: 'stroke .2s, fill .2s',
    }
  }

  return (
    <svg
      viewBox="0 0 600 460"
      preserveAspectRatio="xMidYMid meet"
      className="absolute inset-0 h-full w-full"
      onClick={() => onPartClick(null)}
    >
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0B1120" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
      </defs>
      <rect width="600" height="460" fill="url(#sky)" />

      {/* 风流线 */}
      {Array.from({ length: 7 }).map((_, i) => (
        <line
          key={i}
          x1={-40}
          y1={60 + i * 50}
          x2={20}
          y2={60 + i * 50}
          stroke="#06B6D4"
          strokeWidth={1}
          strokeLinecap="round"
          opacity={0.55}
          style={{
            animation: `windmove ${windDuration}s linear ${i * 0.4}s infinite`,
          }}
        />
      ))}

      {/* 地面网格 */}
      <line x1="0" y1="420" x2="600" y2="420" stroke="#1E293B" strokeWidth="1" />
      {Array.from({ length: 12 }).map((_, i) => (
        <line
          key={i}
          x1={i * 55}
          y1="420"
          x2={i * 55 - 40}
          y2="460"
          stroke="#1E293B"
          strokeWidth="1"
        />
      ))}

      {/* 塔筒 */}
      <polygon points="272,420 328,420 314,182 286,182" fill="#334155" stroke="#475569" />
      <circle cx="300" cy="180" r="4" fill="#06B6D4" />

      {/* 偏航组（随机舱偏转） */}
      <g
        transform={`rotate(${yawDeg} 300 179)`}
        style={{ transition: 'transform .6s ease' }}
      >
        {/* 机舱内部（先画，透视时可见） */}
        {perspective && (
          <>
            <rect
              x="268"
              y="166"
              width="28"
              height="26"
              rx="3"
              style={partStyle('gearbox')}
              onClick={(e) => {
                e.stopPropagation()
                onPartClick('gearbox')
              }}
            />
            <rect
              x="236"
              y="166"
              width="28"
              height="26"
              rx="3"
              style={partStyle('generator')}
              onClick={(e) => {
                e.stopPropagation()
                onPartClick('generator')
              }}
            />
            <line
              x1="296"
              y1="179"
              x2="360"
              y2="179"
              style={partStyle('shaft')}
              strokeWidth={4}
              onClick={(e) => {
                e.stopPropagation()
                onPartClick('shaft')
              }}
            />
          </>
        )}

        {/* 偏航环 */}
        <ellipse
          cx="300"
          cy="179"
          rx="22"
          ry="6"
          fill="none"
          style={partStyle('yaw')}
          strokeWidth={3}
          onClick={(e) => {
            e.stopPropagation()
            onPartClick('yaw')
          }}
        />

        {/* 机舱外壳 */}
        <rect
          x="228"
          y="156"
          width="144"
          height="46"
          rx="6"
          fill={perspective ? 'rgba(6,182,212,0.12)' : '#334155'}
          stroke={perspective ? '#06B6D4' : '#475569'}
          strokeWidth={perspective ? 1.4 : 1}
          strokeDasharray={perspective ? '4 3' : undefined}
          style={{ pointerEvents: perspective ? 'none' : 'auto', transition: 'fill .3s' }}
        />

        {/* 转子（轮毂 + 3 叶片） */}
        <g
          style={{
            transformOrigin: '372px 179px',
            animation: spinDuration > 0 ? `spin360 ${spinDuration}s linear infinite` : 'none',
          }}
        >
          <circle cx="372" cy="179" r="10" fill="#64748B" stroke="#94A3B8" />
          {[0, 120, 240].map((deg) => (
            <g
              key={deg}
              transform={`rotate(${deg} 372 179)`}
              onClick={(e) => {
                e.stopPropagation()
                onPartClick('blades')
              }}
              style={{ cursor: 'pointer' }}
            >
              <path
                d="M372 179 L370 70 Q372 60 374 70 Z"
                fill={
                  scenario === 'S2' ? '#7DD3FC' : '#E2E8F0'
                }
                stroke={
                  selectedPart === 'blades'
                    ? '#06B6D4'
                    : scenario === 'S2'
                      ? '#38BDF8'
                      : '#94A3B8'
                }
                strokeWidth={selectedPart === 'blades' ? 2 : 1}
                style={
                  scenario === 'S2'
                    ? { animation: 'pulseGlow 2s ease-in-out infinite' }
                    : undefined
                }
              />
            </g>
          ))}
        </g>
      </g>

      {/* 故障告警文字（闯关隐身模式隐藏故障代码） */}
      {scenario !== 'S0' && !stealth && (
        <text x="20" y="30" fontSize="13" fill={fault.color} fontFamily="monospace">
          ⚠ {scenario} 故障模拟中（2D 降级视图）
        </text>
      )}
      {stealth && (
        <text x="20" y="30" fontSize="12" fill="#F59E0B" fontFamily="monospace">
          ⚑ 闯关巡检中 · 故障信息已隐藏（2D 降级视图）
        </text>
      )}
    </svg>
  )
}
