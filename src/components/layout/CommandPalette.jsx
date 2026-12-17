import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Building2, CornerDownLeft, Landmark, Monitor, Moon, Presentation, RotateCcw, Search, Sun } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { useTheme } from '../../context/ThemeContext'
import { MODULES } from '../../modules/registry'
import { DEPTS } from '../../data/catalog'
import { FYS } from '../../data/core'
import { cn } from '../../lib/cn'

export function CommandPalette() {
  const { paletteOpen, setPaletteOpen, goTo, setFilter, resetFilters, startPresenting, filters } = useApp()
  const { setMode } = useTheme()
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef(null)
  const listRef = useRef(null)

  const items = useMemo(() => {
    const close = (fn) => () => {
      fn()
      setPaletteOpen(false)
    }
    return [
      ...MODULES.map((m, i) => ({ id: `m-${m.id}`, group: 'Go to', label: m.title, hint: m.blurb, icon: m.icon, kbd: String(i + 1), run: close(() => goTo(m.id)) })),
      { id: 'present', group: 'Actions', label: 'Start presentation', hint: 'Full screen with an automatic module tour', icon: Presentation, run: close(startPresenting) },
      { id: 'reset', group: 'Actions', label: 'Reset filters', hint: 'Year to date, all divisions', icon: RotateCcw, run: close(resetFilters) },
      { id: 't-light', group: 'Theme', label: 'Light theme', icon: Sun, run: close(() => setMode('light')) },
      { id: 't-dark', group: 'Theme', label: 'Dark theme', icon: Moon, run: close(() => setMode('dark')) },
      { id: 't-system', group: 'Theme', label: 'Match system theme', icon: Monitor, run: close(() => setMode('system')) },
      ...[{ id: 'all', name: 'All divisions' }, ...DEPTS].map((d) => ({
        id: `d-${d.id}`,
        group: 'Division',
        label: d.name,
        hint: filters.dept === d.id ? 'Current' : undefined,
        icon: Building2,
        run: close(() => setFilter('dept', d.id)),
      })),
      ...FYS.map((f) => ({ id: `f-${f.id}`, group: 'Financial year', label: f.label, hint: filters.fy === f.id ? 'Current' : undefined, icon: Landmark, run: close(() => setFilter('fy', f.id)) })),
    ]
  }, [goTo, setFilter, resetFilters, startPresenting, setMode, setPaletteOpen, filters])

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return items
    return items.filter((i) => `${i.group} ${i.label} ${i.hint || ''}`.toLowerCase().includes(s))
  }, [items, q])

  useEffect(() => {
    if (paletteOpen) {
      setQ('')
      setActive(0)
      setTimeout(() => inputRef.current?.focus(), 20)
    }
  }, [paletteOpen])

  useEffect(() => setActive(0), [q])
  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const onKey = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(shown.length - 1, a + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(0, a - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      shown[active]?.run()
    } else if (e.key === 'Escape') {
      setPaletteOpen(false)
    }
  }

  let last = null
  return createPortal(
    <AnimatePresence>
      {paletteOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center px-3 pt-[12vh]">
          <motion.div className="absolute inset-0 bg-[#020817]/45 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }} onClick={() => setPaletteOpen(false)} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Jump to"
            initial={{ opacity: 0, y: -8, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.99 }}
            transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-[560px] overflow-hidden rounded-[8px] border border-line bg-surface shadow-pop"
            onKeyDown={onKey}
          >
            <div className="flex items-center gap-2 border-b border-line px-3.5">
              <Search size={15} className="text-ink-3" />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Jump to a module, change a filter or theme…"
                className="h-11 flex-1 bg-transparent text-[13.5px] text-ink outline-none placeholder:text-ink-3"
                aria-label="Search commands"
                role="combobox"
                aria-expanded="true"
                aria-controls="palette-list"
              />
              <kbd className="rounded-[3px] border border-line px-1 font-sans text-[10.5px] text-ink-3">Esc</kbd>
            </div>
            <ul id="palette-list" ref={listRef} role="listbox" className="max-h-[min(56vh,420px)] overflow-y-auto p-1.5">
              {shown.length === 0 && <li className="px-3 py-6 text-center text-[12.5px] text-ink-3">No matches. Try a module name such as “quality”.</li>}
              {shown.map((it, i) => {
                const header = it.group !== last ? it.group : null
                last = it.group
                const Icon = it.icon
                return (
                  <li key={it.id} role="presentation">
                    {header && <div className="px-2 pb-1 pt-2 text-[11px] font-medium text-ink-3">{header}</div>}
                    <button
                      type="button"
                      role="option"
                      aria-selected={i === active}
                      data-idx={i}
                      onMouseMove={() => setActive(i)}
                      onClick={it.run}
                      className={cn('flex h-8 w-full items-center gap-2.5 rounded-[5px] px-2 text-left text-[13px]', i === active ? 'bg-surface-3 text-ink' : 'text-ink-2')}
                    >
                      <Icon size={14.5} className="shrink-0 text-ink-3" />
                      <span className="shrink-0 font-medium text-ink">{it.label}</span>
                      {it.hint && <span className="truncate text-[12px] text-ink-3">{it.hint}</span>}
                      <span className="ml-auto flex shrink-0 items-center gap-1">
                        {it.kbd && <kbd className="rounded-[3px] border border-line px-1 font-sans text-[10.5px] text-ink-3">{it.kbd}</kbd>}
                        {i === active && <CornerDownLeft size={12} className="text-ink-3" />}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
