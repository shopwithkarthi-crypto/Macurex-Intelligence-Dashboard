import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '../../lib/cn'
import { axisFmt, fmt } from '../../lib/format'

/**
 * Ranked horizontal bars in HTML: crisp labels, value at the bar tip,
 * optional target marker. Rows are buttons when onSelect is given.
 * `dot` draws a dot plot on a zoomed scale (domainMin..max) for values that
 * cluster tightly, where bar length from zero would hide the differences.
 */
export function HBarList({
  items, format = 'inr', color = 'var(--c1)', target, targetLabel, onSelect, max, labelWidth = '42%', title,
  domainMin = 0, spread = true, colorFor, dot = false,
}) {
  const reduce = useReducedMotion()
  const f = fmt[format] || fmt.num
  const top = max ?? Math.max(...items.map((i) => i.value), target ?? 0) * (dot ? 1 : 1.04)
  const pos = (v) => `${Math.max(0, Math.min(100, ((v - domainMin) / (top - domainMin)) * 100))}%`
  const af = axisFmt[format] || ((v) => f(v))
  return (
    <div className={cn('flex h-full flex-col', spread ? 'justify-evenly' : 'gap-1')} role="list" aria-label={title}>
      {items.map((it, i) => {
        const Comp = onSelect ? 'button' : 'div'
        const c = it.color || colorFor?.(it, i) || color
        return (
          <Comp
            key={it.id ?? it.name}
            role="listitem"
            type={onSelect ? 'button' : undefined}
            onClick={onSelect ? () => onSelect(it) : undefined}
            title={it.title}
            className={cn(
              'group grid w-full items-center gap-2.5 rounded-[4px] py-[3px] text-left',
              onSelect && '-mx-1 px-1 hover:bg-surface-2 focus-visible:bg-surface-2',
              it.dim && 'opacity-45',
            )}
            style={{ gridTemplateColumns: `${labelWidth} 1fr auto` }}
          >
            <span className={cn('truncate text-[12px] text-ink-2', onSelect && 'group-hover:text-ink')}>{it.name}</span>
            <span className="relative h-[10px]">
              {dot ? (
                <>
                  <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-line-strong/70" />
                  <motion.span
                    className="absolute top-1/2 size-[10px] -translate-x-1/2 -translate-y-1/2 rounded-full"
                    style={{ background: c, boxShadow: '0 0 0 2px var(--surface)' }}
                    initial={reduce ? false : { left: '0%', opacity: 0 }}
                    animate={{ left: pos(it.value), opacity: 1 }}
                    transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1], delay: reduce ? 0 : i * 0.03 }}
                  />
                </>
              ) : (
                <>
                  <span className="absolute inset-0 rounded-[2px] bg-surface-3/70" />
                  <motion.span
                    className="absolute inset-y-0 left-0 rounded-l-[1px] rounded-r-[3px]"
                    style={{ background: c }}
                    initial={reduce ? false : { width: 0 }}
                    animate={{ width: pos(it.value) }}
                    transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1], delay: reduce ? 0 : i * 0.03 }}
                  />
                </>
              )}
              {target != null && <span className="absolute -inset-y-[4px] w-0 border-l-[1.5px] border-dashed border-ink-2" style={{ left: pos(target) }} aria-hidden />}
            </span>
            <span className="min-w-[52px] text-right text-[12px] font-medium text-ink tnum">{it.display ?? f(it.value)}</span>
          </Comp>
        )
      })}
      {(dot || (target != null && targetLabel)) && (
        <div className="grid items-center gap-2.5 pt-0.5 text-[11px] text-ink-3" style={{ gridTemplateColumns: `${labelWidth} 1fr auto` }}>
          <span className="flex items-center gap-1.5 truncate">
            {target != null && targetLabel && (
              <>
                <svg width="8" height="10" aria-hidden className="shrink-0">
                  <line x1="4" y1="0" x2="4" y2="10" stroke="var(--ink-2)" strokeWidth="1.5" strokeDasharray="3 2" />
                </svg>
                {targetLabel}
              </>
            )}
          </span>
          {dot ? (
            <span className="flex justify-between tnum">
              <span>{af(domainMin)}</span>
              <span>{af(top)}</span>
            </span>
          ) : (
            <span />
          )}
          <span className="min-w-[52px]" />
        </div>
      )}
    </div>
  )
}
