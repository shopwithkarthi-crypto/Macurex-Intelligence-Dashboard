import { useId } from 'react'

/** Lightweight SVG sparkline with a soft area wash and an end marker. */
export function Sparkline({ data, width = 84, height = 30, color = 'var(--c1)' }) {
  const id = useId().replace(/:/g, '')
  const vals = data.filter((v) => Number.isFinite(v))
  if (vals.length < 2) return <svg width={width} height={height} aria-hidden />
  const min = Math.min(...vals)
  const max = Math.max(...vals)
  const pad = 4
  const span = max - min || 1
  const x = (i) => pad + (i / (vals.length - 1)) * (width - pad * 2)
  const y = (v) => pad + (1 - (v - min) / span) * (height - pad * 2)
  const pts = vals.map((v, i) => [x(i), y(v)])
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
  const area = `${line} L${x(vals.length - 1).toFixed(1)},${height} L${x(0).toFixed(1)},${height} Z`
  const last = pts[pts.length - 1]
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="overflow-visible">
      <defs>
        <linearGradient id={`sg${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.18" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#sg${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r="3" fill={color} stroke="var(--surface)" strokeWidth="1.5" />
    </svg>
  )
}
