import { useId } from 'react'
import { Area, AreaChart, ResponsiveContainer, YAxis } from 'recharts'

/** Axis-free area for small multiples; fills its container. */
export function MiniArea({ data, color = 'var(--c1)' }) {
  const id = useId().replace(/:/g, '')
  const rows = data.map((v, i) => ({ i, v }))
  const min = Math.min(...data)
  const max = Math.max(...data)
  // proportional headroom so small moves are not dramatised
  const domain = [min - (max - min) * 0.25 - max * 0.04, max + max * 0.02]
  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0} initialDimension={{ width: 120, height: 40 }}>
      <AreaChart data={rows} margin={{ top: 4, right: 4, bottom: 2, left: 4 }}>
        <defs>
          <linearGradient id={`m${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.2} />
            <stop offset="100%" stopColor={color} stopOpacity={0.01} />
          </linearGradient>
        </defs>
        <YAxis hide domain={domain} />
        <Area type={data.length < 5 ? 'linear' : 'monotone'} dataKey="v" stroke={color} strokeWidth={1.75} fill={`url(#m${id})`} isAnimationActive={false} dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  )
}
