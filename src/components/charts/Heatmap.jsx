import { useState } from 'react'
import { num, pct } from '../../lib/format'

const STEPS = ['var(--surface-3)', 'var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)']
const bucket = (v) => (v < 0.15 ? 0 : v < 0.55 ? 1 : v < 0.7 ? 2 : v < 0.82 ? 3 : v < 0.92 ? 4 : 5)

/** Line x day output grid with a hover readout (keyboard focusable). */
export function Heatmap({ rows, dates }) {
  const [hover, setHover] = useState(null)
  const dayFmt = (d) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
  return (
    <div className="flex h-full flex-col gap-1.5">
      <div className="grid min-h-0 flex-1 gap-[2px]" style={{ gridTemplateColumns: `minmax(92px, 150px) repeat(${dates.length}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows.length}, minmax(14px, 1fr)) auto` }}>
        {rows.map((r) => (
          <Row key={r.id} r={r} setHover={setHover} dayFmt={dayFmt} />
        ))}
        <span />
        {dates.map((d, i) => (
          <span key={i} className="pt-0.5 text-center text-[10.5px] text-ink-3 tnum">
            {i % 2 === 0 || dates.length < 10 ? d.getDate() : ''}
          </span>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3 text-[11.5px]">
        <span className="min-h-[16px] truncate text-ink-2" aria-live="polite">
          {hover ? (
            <>
              <span className="font-medium text-ink">{hover.line}</span>, {dayFmt(hover.date)}: {num(hover.units)} units, {pct(hover.value, 0)} of capacity
            </>
          ) : (
            'Hover a cell for the day’s output'
          )}
        </span>
        <span className="flex shrink-0 items-center gap-1 text-ink-3">
          Idle
          {STEPS.map((c) => (
            <span key={c} className="size-2.5 rounded-[2px]" style={{ background: c }} />
          ))}
          Full
        </span>
      </div>
    </div>
  )
}

function Row({ r, setHover, dayFmt }) {
  return (
    <>
      <span className="flex items-center truncate pr-2 text-[11.5px] text-ink-2">{r.name}</span>
      {r.cells.map((c, i) => {
        const info = { line: r.name, ...c }
        return (
          <span
            key={i}
            tabIndex={0}
            role="img"
            aria-label={`${r.name}, ${dayFmt(c.date)}: ${num(c.units)} units`}
            onMouseEnter={() => setHover(info)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(info)}
            onBlur={() => setHover(null)}
            className="rounded-[2px] outline-offset-0 transition-[filter] hover:brightness-110 focus-visible:outline-2"
            style={{ background: STEPS[bucket(c.value)] }}
          />
        )
      })}
    </>
  )
}
