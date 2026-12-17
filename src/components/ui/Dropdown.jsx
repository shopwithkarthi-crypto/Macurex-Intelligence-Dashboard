import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '../../lib/cn'

/** Filter select with grouped options and keyboard support. */
export function Dropdown({ label, icon: Icon, value, options, onChange, align = 'right', className, menuWidth = 248 }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const ref = useRef(null)
  const listRef = useRef(null)
  const enabled = useMemo(() => options.map((o, i) => (!o.disabled ? i : -1)).filter((i) => i >= 0), [options])
  const current = options.find((o) => o.id === value)

  useEffect(() => {
    if (!open) return
    const onDoc = (e) => !ref.current?.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', onDoc)
    setActive(options.findIndex((o) => o.id === value))
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open, options, value])

  useEffect(() => {
    if (open && active >= 0) listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  const onKey = (e) => {
    if (e.key === 'Escape') {
      setOpen(false)
      return
    }
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      setOpen(true)
      return
    }
    if (!open) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const pos = enabled.indexOf(active)
      const next = e.key === 'ArrowDown' ? enabled[Math.min(enabled.length - 1, pos + 1)] : enabled[Math.max(0, pos - 1)]
      setActive(next ?? enabled[0])
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const o = options[active]
      if (o && !o.disabled) {
        onChange(o.id)
        setOpen(false)
      }
    }
  }

  let lastGroup = null
  return (
    <div ref={ref} className={cn('relative', className)} onKeyDown={onKey}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${current?.label}`}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'inline-flex h-7 max-w-full items-center gap-1.5 rounded-[5px] border border-line bg-surface pl-2 pr-1.5 text-[12px] text-ink shadow-card transition-colors hover:border-line-strong',
          open && 'border-line-strong',
        )}
      >
        {Icon && <Icon size={13} className="shrink-0 text-ink-3" aria-hidden />}
        <span className="hidden text-ink-3 2xl:inline">{label}</span>
        <span className="truncate font-medium">{current?.label}</span>
        <ChevronDown size={13} className={cn('shrink-0 text-ink-3 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul
            ref={listRef}
            role="listbox"
            aria-label={label}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12 }}
            style={{ width: menuWidth }}
            className={cn(
              'absolute top-full z-40 mt-1 max-h-[min(60vh,420px)] overflow-auto rounded-[6px] border border-line bg-surface p-1 shadow-pop',
              align === 'right' ? 'right-0' : 'left-0',
            )}
          >
            {options.map((o, i) => {
              const header = o.group && o.group !== lastGroup ? o.group : null
              lastGroup = o.group
              const selected = o.id === value
              return (
                <li key={o.id} role="presentation">
                  {header && <div className="px-2 pb-0.5 pt-2 text-[11px] font-medium text-ink-3 first:pt-1">{header}</div>}
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    disabled={o.disabled}
                    data-idx={i}
                    onMouseEnter={() => !o.disabled && setActive(i)}
                    onClick={() => {
                      onChange(o.id)
                      setOpen(false)
                    }}
                    className={cn(
                      'flex h-7 w-full items-center gap-2 rounded-[4px] px-2 text-left text-[12.5px]',
                      o.disabled ? 'cursor-not-allowed text-ink-3/60' : 'text-ink',
                      active === i && !o.disabled && 'bg-surface-3',
                    )}
                  >
                    <span className="w-3.5 shrink-0">{selected && <Check size={14} strokeWidth={2.6} className="text-accent" />}</span>
                    <span className={cn('flex-1 truncate', selected && 'font-semibold')}>{o.label}</span>
                    {o.hint && <span className="shrink-0 text-[11px] text-ink-3">{o.disabled ? 'No data yet' : o.hint}</span>}
                  </button>
                </li>
              )
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}
