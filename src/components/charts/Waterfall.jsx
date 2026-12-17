import { useReducedMotion } from 'framer-motion'
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { axisFmt, inr, pct } from '../../lib/format'
import { gridProps, xAxisProps, yAxisProps } from './axis'
import { CapLabel } from './OrdinalColumns'
import { niceScale } from './TrendChart'

/** Revenue-to-EBITDA bridge. Totals in blue/teal, cost steps in orange. */
export function Waterfall({ steps }) {
  const reduce = useReducedMotion()
  const revenue = steps[0].value
  let running = 0
  const data = steps.map((s, i) => {
    if (s.kind === 'total') {
      running = s.value
      return { ...s, __base: 0, bar: s.value, color: i === 0 ? 'var(--c1)' : 'var(--c2)' }
    }
    const top = running
    running += s.value
    return { ...s, __base: running, bar: top - running, color: 'var(--c3)' }
  })
  const nice = niceScale(revenue * 1.08)
  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0} initialDimension={{ width: 300, height: 200 }}>
      <BarChart data={data} margin={{ top: 18, right: 4, bottom: 0, left: 0 }} barCategoryGap="18%">
        <CartesianGrid {...gridProps} />
        <XAxis dataKey="name" {...xAxisProps} interval={0} tick={{ fill: 'var(--ink-3)', fontSize: 10.5 }} />
        <YAxis {...yAxisProps} width={50} tickFormatter={axisFmt.inr} domain={nice?.domain} ticks={nice?.ticks} />
        <Tooltip
          cursor={{ fill: 'var(--accent-soft)' }}
          isAnimationActive={false}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const row = payload[0].payload
            return (
              <div className="rounded-[6px] border border-line bg-surface px-2.5 py-2 text-[12px] shadow-pop">
                <div className="font-semibold text-ink">{row.long || row.name}</div>
                <div className="mt-0.5 flex gap-4 text-ink-2">
                  <span className="tnum text-ink">{inr(row.value)}</span>
                  <span>{pct(Math.abs(row.value) / revenue)} of revenue</span>
                </div>
              </div>
            )
          }}
        />
        <Bar dataKey="__base" stackId="w" fill="transparent" isAnimationActive={false} />
        <Bar dataKey="bar" stackId="w" radius={[3, 3, 0, 0]} maxBarSize={34} isAnimationActive={!reduce} animationDuration={550}>
          {data.map((d) => (
            <Cell key={d.name} fill={d.color} />
          ))}
          <LabelList dataKey="value" content={(p) => <CapLabel {...p} text={inr(Math.abs(p.value), { digits: 1 })} />} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
