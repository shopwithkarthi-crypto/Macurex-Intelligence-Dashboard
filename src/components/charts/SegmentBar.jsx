import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '../../lib/cn'
import { fmt, pct } from '../../lib/format'

const SLOTS = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c-muted)']

/** Part-to-whole: one segmented bar with 2px surface gaps plus a labelled key. */
export function SegmentBar({ items, format = 'inr', onSelect, colors = SLOTS, compact = false }) {
  const reduce = useReducedMotion()
  const f = fmt[format]
  const total = items.reduce((s, i) => s + i.value, 0) || 1
  return (
    <div className="flex h-full flex-col gap-2.5">
      <div className="flex h-3.5 w-full gap-[2px] overflow-hidden rounded-[3px]" role="img" aria-label={items.map((i) => `${i.name} ${pct(i.value / total)}`).join(', ')}>
        {items.map((it, i) => (
          <motion.div
            key={it.name}
            className="h-full first:rounded-l-[3px] last:rounded-r-[3px]"
            style={{ background: it.color || colors[i % colors.length] }}
            initial={reduce ? false : { flexGrow: 0 }}
            animate={{ flexGrow: it.value / total }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            title={`${it.name}: ${f(it.value)} (${pct(it.value / total)})`}
          />
        ))}
      </div>
      <ul className={cn('flex min-h-0 flex-1 flex-col', compact ? 'gap-0.5' : 'justify-evenly')}>
        {items.map((it, i) => {
          const Comp = onSelect ? 'button' : 'div'
          return (
            <li key={it.name}>
              <Comp
                type={onSelect ? 'button' : undefined}
                onClick={onSelect ? () => onSelect(it) : undefined}
                className={cn('flex w-full items-center gap-2 rounded-[4px] py-[3px] text-left text-[12px]', onSelect && '-mx-1 px-1 hover:bg-surface-2')}
              >
                <span className="size-2 shrink-0 rounded-[2px]" style={{ background: it.color || colors[i % colors.length] }} />
                <span className="truncate text-ink-2">{it.name}</span>
                <span className="ml-auto font-medium text-ink tnum">{f(it.value)}</span>
                <span className="w-11 text-right text-ink-3 tnum">{pct(it.value / total, 0)}</span>
              </Comp>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
