import { cn } from '../../lib/cn'

/** Series legend. type: bar | line | dash | area */
export function Legend({ items, className }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-ink-2', className)}>
      {items.map((it) => (
        <span key={it.label} className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <Swatch color={it.color} type={it.type} />
          {it.label}
        </span>
      ))}
    </div>
  )
}

export function Swatch({ color, type = 'bar' }) {
  if (type === 'line') return <span className="inline-block h-[2px] w-3 rounded-full" style={{ background: color }} />
  if (type === 'dash')
    return (
      <svg width="14" height="4" aria-hidden>
        <line x1="0" y1="2" x2="14" y2="2" stroke={color} strokeWidth="1.5" strokeDasharray="4 2.5" />
      </svg>
    )
  return <span className="inline-block size-2 rounded-[2px]" style={{ background: color }} />
}
