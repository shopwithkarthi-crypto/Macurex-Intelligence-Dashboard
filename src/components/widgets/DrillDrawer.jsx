import { useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { X, Download } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { kpiDrill } from '../../data/drills'
import { downloadCsv } from '../../lib/csv'
import { cn } from '../../lib/cn'
import { IconButton } from '../ui/IconButton'
import { Delta } from '../ui/Delta'
import { DataTable } from '../ui/DataTable'
import { StatusIcon } from '../ui/StatusBadge'
import { Legend } from '../ui/Legend'
import { TrendChart } from '../charts/TrendChart'
import { HBarList } from '../charts/HBarList'

/** Right-hand analytics drawer for KPI and chart drill-downs. */
export function DrillDrawer() {
  const { drill, closeDrill, core } = useApp()
  const closeRef = useRef(null)

  const content = useMemo(() => {
    if (!drill) return null
    if (drill.type === 'kpi') return kpiDrill(drill.kpi, drill.moduleTitle, core)
    return drill.content
  }, [drill, core])

  useEffect(() => {
    if (!drill) return
    const prev = document.activeElement
    const t = setTimeout(() => closeRef.current?.focus(), 40)
    const onKey = (e) => e.key === 'Escape' && closeDrill()
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', onKey)
      prev?.focus?.()
    }
  }, [drill, closeDrill])

  return createPortal(
    <AnimatePresence>
      {content && (
        <div className="fixed inset-0 z-40">
          <motion.div
            className="absolute inset-0 bg-[#020817]/30"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={closeDrill}
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={content.title}
            className="absolute inset-y-0 right-0 flex w-full max-w-[540px] flex-col border-l border-line bg-surface shadow-pop"
            initial={{ x: 36, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 36, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <header className="flex shrink-0 items-start gap-3 border-b border-line px-5 pb-3 pt-4">
              <div className="min-w-0 flex-1">
                <div className="text-[12px] text-ink-3">{content.kicker}</div>
                <h2 className="mt-0.5 text-[17px] font-semibold leading-tight tracking-[-0.01em] text-ink">{content.title}</h2>
                {content.subtitle && <p className="mt-0.5 text-[12px] text-ink-2">{content.subtitle}</p>}
              </div>
              <IconButton ref={closeRef} label="Close details" onClick={closeDrill}>
                <X size={16} />
              </IconButton>
            </header>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
              {content.headline && (
                <div>
                  <div className="text-[28px] font-semibold leading-none tracking-[-0.025em] text-ink">{content.headline.value}</div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                    {content.headline.prev != null && (
                      <Delta value={content.headline.raw} prev={content.headline.prev} format={content.headline.format} good={content.headline.good} size="md" suffix="vs same period last year" />
                    )}
                  </div>
                  {content.headline.note && <p className="mt-1.5 text-[12px] text-ink-3">{content.headline.note}</p>}
                </div>
              )}

              {content.stats && (
                <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[6px] border border-line bg-line">
                  {content.stats.map((s) => (
                    <div key={s.label} className="bg-surface px-3 py-2.5">
                      <dt className="text-[11.5px] text-ink-3">{s.label}</dt>
                      <dd className="mt-0.5 flex items-center gap-1.5 text-[15px] font-semibold text-ink">
                        {s.tone && <StatusIcon tone={s.tone} />}
                        <span className="truncate">{s.value}</span>
                        {s.sub && <span className="text-[11.5px] font-normal text-ink-3">{s.sub}</span>}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}

              {content.notes?.length > 0 && (
                <ul className="space-y-1.5">
                  {content.notes.map((n, i) => (
                    <li key={i} className={cn('flex gap-2 rounded-[6px] border px-3 py-2 text-[12.5px] leading-snug text-ink', n.tone === 'crit' ? 'border-crit/25 bg-crit-soft' : n.tone === 'warn' ? 'border-warn/25 bg-warn-soft' : 'border-line bg-surface-2')}>
                      <StatusIcon tone={n.tone} className="mt-[2px] shrink-0" />
                      <span>{n.text}</span>
                    </li>
                  ))}
                </ul>
              )}

              {content.trend && (
                <section>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <h3 className="text-[12.5px] font-semibold text-ink">{content.trend.title}</h3>
                    {content.trend.series.length > 1 && (
                      <Legend items={content.trend.series.map((s) => ({ label: s.name, color: s.color, type: s.type === 'line' ? 'line' : 'bar' }))} />
                    )}
                  </div>
                  <div className="h-[200px]">
                    <TrendChart data={content.trend.data} series={content.trend.series} format={content.trend.format} refLines={content.trend.refLines} yDomain={content.trend.yDomain} barSize={18} />
                  </div>
                </section>
              )}

              {content.breakdown && (
                <section>
                  <h3 className="mb-1.5 text-[12.5px] font-semibold text-ink">{content.breakdown.title}</h3>
                  <HBarList items={content.breakdown.items} format={content.breakdown.format} spread={false} labelWidth="44%" />
                </section>
              )}

              {content.table && (
                <section>
                  <div className="mb-1 flex items-center justify-between">
                    <h3 className="text-[12.5px] font-semibold text-ink">{content.table.title}</h3>
                    <IconButton label="Download CSV" onClick={() => downloadCsv(`macurex-${content.title}-${content.table.title}`, content.table.columns, content.table.rows)}>
                      <Download size={14} />
                    </IconButton>
                  </div>
                  <DataTable columns={content.table.columns} rows={content.table.rows} className="h-auto overflow-visible" />
                </section>
              )}
            </div>
            <footer className="shrink-0 border-t border-line px-5 py-2 text-[11.5px] text-ink-3">Demonstration data. Figures are illustrative and do not represent actual company results.</footer>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
