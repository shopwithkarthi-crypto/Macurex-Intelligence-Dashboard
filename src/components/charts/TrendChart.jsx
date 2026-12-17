import { useId } from 'react'
import { useReducedMotion } from 'framer-motion'
import { Area, Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { axisFmt, fmt } from '../../lib/format'
import { ChartTooltip } from './ChartTooltip'
import { activeDot, gridProps, xAxisProps, yAxisProps } from './axis'

/** Round axis maximum and evenly spaced ticks: 0, 5, 10, 15, 20. `integer` keeps steps whole (counts). */
export function niceScale(max, integer = false) {
  if (!(max > 0)) return null
  const target = max * 1.02
  let best = null
  for (const count of [4, 5, 3]) {
    const raw = target / count
    const mag = 10 ** Math.floor(Math.log10(raw))
    const steps = [1, 2, 2.5, 5, 10].map((m) => m * mag).filter((x) => !integer || Number.isInteger(x))
    const step = integer && raw <= 1 ? 1 : steps.find((x) => x >= raw) ?? 10 * mag
    const top = Math.ceil(target / step) * step
    if (!best || top < best.top - 1e-9) best = { top, step }
  }
  const { top, step } = best
  return { domain: [0, top], ticks: Array.from({ length: Math.round(top / step) + 1 }, (_, i) => +(i * step).toPrecision(12)) }
}

function seriesMax(data, series) {
  let max = 0
  for (const row of data) {
    const stacks = {}
    for (const s of series) {
      const v = row[s.key]
      if (!Number.isFinite(v)) continue
      if (s.stackId) stacks[s.stackId] = (stacks[s.stackId] || 0) + v
      else max = Math.max(max, v)
    }
    for (const k in stacks) max = Math.max(max, stacks[k])
  }
  return max
}

/**
 * Time-series chart. series: [{ key, name, type: bar|line|area, color, stackId, dashed, radius }]
 * One y-axis only; every series shares the unit given by `format`.
 */
export function TrendChart({ data, series, format = 'inr', refLines = [], onSelect, yDomain, footer, barSize = 22, formats, showYAxis = true }) {
  const uid = useId().replace(/:/g, '')
  const reduce = useReducedMotion()
  const f = fmt[format] || fmt.num
  const af = axisFmt[format] || axisFmt.num
  const hasBars = series.some((s) => s.type === 'bar')
  const nice = yDomain ? null : niceScale(Math.max(seriesMax(data, series), ...refLines.map((r) => r.y)), format === 'num')
  const handleClick = (state) => {
    const i = state?.activeTooltipIndex ?? state?.activeIndex
    if (onSelect && i != null && data[Number(i)]) onSelect(data[Number(i)], Number(i))
  }
  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0} initialDimension={{ width: 400, height: 200 }}>
      <ComposedChart data={data} margin={{ top: 10, right: 10, bottom: 0, left: 0 }} barGap={2} barCategoryGap="24%" onClick={onSelect ? handleClick : undefined} style={onSelect ? { cursor: 'pointer' } : undefined}>
        <defs>
          {series
            .filter((s) => s.type === 'area')
            .map((s) => (
              <linearGradient key={s.key} id={`a${uid}${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={0.16} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0.02} />
              </linearGradient>
            ))}
        </defs>
        <CartesianGrid {...gridProps} />
        <XAxis dataKey="label" {...xAxisProps} />
        <YAxis {...yAxisProps} hide={!showYAxis} tickFormatter={af} domain={yDomain || nice?.domain} ticks={nice?.ticks} allowDecimals />
        <Tooltip
          content={<ChartTooltip format={f} formats={formats} footer={footer} />}
          cursor={hasBars ? { fill: 'var(--accent-soft)' } : { stroke: 'var(--line-strong)', strokeWidth: 1 }}
          isAnimationActive={false}
        />
        {series.map((s) => {
          if (s.type === 'bar')
            return (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.name}
                fill={s.color}
                stackId={s.stackId}
                radius={s.radius ?? (s.stackId ? 0 : [4, 4, 0, 0])}
                maxBarSize={barSize}
                stroke={s.stackId ? 'var(--surface)' : undefined}
                strokeWidth={s.stackId ? 1 : 0}
                isAnimationActive={!reduce}
                animationDuration={550}
              />
            )
          if (s.type === 'area')
            return (
              <Area
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.name}
                stroke={s.color}
                strokeWidth={2}
                fill={`url(#a${uid}${s.key})`}
                stackId={s.stackId}
                dot={false}
                activeDot={activeDot}
                isAnimationActive={!reduce}
                animationDuration={600}
              />
            )
          return (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.name}
              stroke={s.color}
              strokeWidth={s.width ?? 2}
              strokeDasharray={s.dashed ? '6 4' : undefined}
              dot={s.dots ? { r: 3, strokeWidth: 1.5, stroke: 'var(--surface)', fill: s.color } : false}
              activeDot={s.dashed ? false : activeDot}
              isAnimationActive={!reduce}
              animationDuration={600}
            />
          )
        })}
        {refLines.map((r) => (
          <ReferenceLine
            key={r.label}
            y={r.y}
            stroke="var(--ink-2)"
            strokeDasharray="6 4"
            strokeWidth={1.25}
            ifOverflow="extendDomain"
            label={{ value: r.label, position: 'insideTopRight', fill: 'var(--ink-2)', fontSize: 11, dy: -2 }}
          />
        ))}
      </ComposedChart>
    </ResponsiveContainer>
  )
}
