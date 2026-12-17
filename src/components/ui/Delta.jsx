import { ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react'
import { cn } from '../../lib/cn'

const isRatio = (f) => f === 'pct' || f === 'pct2'

/** Change against a comparison value. Ratios show percentage points. */
export function computeDelta(value, prev, format) {
  if (value == null || !Number.isFinite(value) || prev == null || !Number.isFinite(prev) || prev === 0) return null
  if (isRatio(format)) return { diff: (value - prev) * 100, unit: 'pts' }
  return { diff: ((value - prev) / Math.abs(prev)) * 100, unit: '%' }
}

export function Delta({ value, prev, format, good = 'up', suffix = 'vs LY', className, size = 'sm' }) {
  const d = computeDelta(value, prev, format)
  if (!d) return null
  const flat = Math.abs(d.diff) < 0.05
  const up = d.diff > 0
  const positive = good === 'neutral' ? null : good === 'up' ? up : !up
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight
  const text = `${up ? '+' : flat ? '' : '−'}${Math.abs(d.diff).toFixed(1)}${d.unit === 'pts' ? ' pts' : '%'}`
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap', size === 'sm' ? 'text-[11.5px]' : 'text-[12.5px]', className)}>
      <span
        className={cn(
          'inline-flex items-center gap-0.5 font-medium tnum',
          flat || positive === null ? 'text-ink-2' : positive ? 'text-good' : 'text-crit',
        )}
      >
        <Icon size={size === 'sm' ? 13 : 14} strokeWidth={2.4} aria-hidden />
        {text}
      </span>
      {suffix && <span className="text-ink-3">{suffix}</span>}
    </span>
  )
}
