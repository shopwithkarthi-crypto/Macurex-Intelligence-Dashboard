import { useReducedMotion } from 'framer-motion'
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { axisFmt, fmt } from '../../lib/format'
import { ChartTooltip } from './ChartTooltip'
import { niceScale } from './TrendChart'
import { gridProps, xAxisProps, yAxisProps } from './axis'

const RAMP = ['var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)']

/** Columns for ordered buckets (ageing etc.) on a one-hue ramp; value on each cap. */
export function OrdinalColumns({ data, format = 'inr', name = 'Value', footer, onSelect, reverse = false }) {
  const reduce = useReducedMotion()
  const f = fmt[format]
  const ramp = data.length <= 4 ? RAMP.slice(1) : RAMP
  const colors = data.map((_, i) => ramp[Math.min(ramp.length - 1, i)])
  const rows = data.map((d, i) => ({ ...d, __color: { value: (reverse ? [...colors].reverse() : colors)[i] } }))
  const nice = niceScale(Math.max(...data.map((d) => d.value)) * 1.12)
  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0} initialDimension={{ width: 300, height: 200 }}>
      <BarChart data={rows} margin={{ top: 18, right: 6, bottom: 0, left: 0 }} barCategoryGap="22%">
        <CartesianGrid {...gridProps} />
        <XAxis dataKey="name" {...xAxisProps} interval={0} />
        <YAxis {...yAxisProps} width={50} tickFormatter={axisFmt[format]} domain={nice?.domain} ticks={nice?.ticks} />
        <Tooltip content={<ChartTooltip format={f} footer={footer} />} cursor={{ fill: 'var(--accent-soft)' }} isAnimationActive={false} />
        <Bar
          dataKey="value"
          name={name}
          radius={[4, 4, 0, 0]}
          maxBarSize={40}
          isAnimationActive={!reduce}
          animationDuration={500}
          onClick={onSelect ? (d) => onSelect(d?.payload ?? d) : undefined}
          style={onSelect ? { cursor: 'pointer' } : undefined}
        >
          {rows.map((r) => (
            <Cell key={r.name} fill={r.__color.value} />
          ))}
          <LabelList dataKey="value" content={(p) => <CapLabel {...p} text={f(p.value)} />} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Single-line value label centred on a column cap (never wraps). */
export function CapLabel({ x, y, width, text }) {
  if (x == null || y == null) return null
  return (
    <text x={x + width / 2} y={y - 6} textAnchor="middle" fill="var(--ink-2)" fontSize={11} fontWeight={500} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {text}
    </text>
  )
}
