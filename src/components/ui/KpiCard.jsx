import { Info } from 'lucide-react'
import { fmt } from '../../lib/format'
import { useApp } from '../../context/AppContext'
import { AnimatedNumber } from './AnimatedNumber'
import { Delta } from './Delta'
import { Sparkline } from './Sparkline'
import { EstTag } from './EstTag'

export function KpiCard({ kpi, moduleTitle }) {
  const { openDrill } = useApp()
  const base = fmt[kpi.format] || fmt.num
  const format = (v) => (v == null || !Number.isFinite(v) ? '–' : base(v))
  const deltaGood = kpi.good
  return (
    <button
      type="button"
      onClick={() => openDrill({ type: 'kpi', kpi, moduleTitle })}
      className="group relative flex h-[84px] min-w-0 flex-col justify-between rounded-[6px] border border-line bg-surface px-3 py-2.5 text-left shadow-card transition-[border-color,background-color] duration-150 hover:border-line-strong hover:bg-surface-2/60"
      aria-label={`${kpi.label}: ${format(kpi.value)}. Open details`}
    >
      <div className="flex items-center gap-1.5">
        <span className="truncate text-[12px] font-medium text-ink-2">{kpi.label}</span>
        {kpi.est && <EstTag />}
        {kpi.note && (
          <span className="text-ink-3 opacity-0 transition-opacity group-hover:opacity-100" title={kpi.note}>
            <Info size={12} aria-hidden />
          </span>
        )}
      </div>
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-[19px] font-semibold leading-[26px] tracking-[-0.02em] text-ink sm:text-[21px]">
            <AnimatedNumber value={kpi.value} format={format} />
          </div>
          {kpi.value == null ? (
            <span className="block truncate text-[11.5px] text-ink-3" title={kpi.missing ? kpi.note : 'The ERP register has no entries for this period'}>{kpi.missing || 'Not recorded'}</span>
          ) : (
            <Delta value={kpi.value} prev={kpi.prev} format={kpi.format} good={deltaGood} />
          )}
        </div>
        <div className="hidden shrink-0 pb-0.5 opacity-90 transition-opacity group-hover:opacity-100 sm:block">
          <Sparkline data={kpi.spark || []} color={kpi.color || 'var(--c1)'} />
        </div>
      </div>
    </button>
  )
}

export function KpiStrip({ kpis, moduleTitle }) {
  return (
    <div className="col-span-full grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
      {kpis.map((k) => (
        <KpiCard key={k.id} kpi={k} moduleTitle={moduleTitle} />
      ))}
    </div>
  )
}
