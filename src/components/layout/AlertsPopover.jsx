import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Bell, ArrowRight } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { MODULE_BY_ID } from '../../modules/registry'
import { cn } from '../../lib/cn'
import { IconButton } from '../ui/IconButton'
import { StatusIcon } from '../ui/StatusBadge'

export function AlertsPopover() {
  const { alerts, unread, markAllRead, markRead, readAlerts, goTo } = useApp()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e) => !ref.current?.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDoc)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <IconButton tone="mast" label={`Alerts, ${unread} unread`} active={open} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Bell size={15} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-crit-mark px-1 text-[10px] font-semibold text-white ring-2 ring-mast tnum">
            {unread}
          </span>
        )}
      </IconButton>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12 }}
            className="absolute right-0 top-full z-50 mt-2 w-[min(400px,calc(100vw-16px))] overflow-hidden rounded-[8px] border border-line bg-surface text-ink shadow-pop"
          >
            <div className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
              <div>
                <h2 className="text-[13px] font-semibold">Operational alerts</h2>
                <p className="text-[11.5px] text-ink-3">{unread ? `${unread} need attention` : 'All caught up'}</p>
              </div>
              <button type="button" onClick={markAllRead} disabled={!unread} className="rounded-[4px] px-1.5 py-1 text-[12px] font-medium text-accent-ink hover:bg-accent-soft disabled:text-ink-3 disabled:hover:bg-transparent">
                Mark all as read
              </button>
            </div>
            <ul className="max-h-[min(70vh,460px)] overflow-y-auto py-1">
              {alerts.map((a) => {
                const read = readAlerts.has(a.id)
                return (
                  <li key={a.id}>
                    <button
                      type="button"
                      onClick={() => {
                        markRead(a.id)
                        goTo(a.module)
                        setOpen(false)
                      }}
                      className="group flex w-full gap-2.5 px-3.5 py-2 text-left hover:bg-surface-2"
                    >
                      <StatusIcon tone={a.tone} size={14} className="mt-[2px] shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className={cn('block text-[12.5px] leading-snug', read ? 'text-ink-2' : 'font-semibold text-ink')}>{a.title}</span>
                        <span className="mt-0.5 block text-[12px] leading-snug text-ink-2">{a.body}</span>
                        <span className="mt-1 flex items-center gap-2 text-[11px] text-ink-3">
                          {a.time}
                          <span className="inline-flex items-center gap-0.5 text-accent-ink opacity-0 transition-opacity group-hover:opacity-100">
                            Open {MODULE_BY_ID[a.module].label}
                            <ArrowRight size={11} />
                          </span>
                        </span>
                      </span>
                      {!read && <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" aria-label="Unread" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
