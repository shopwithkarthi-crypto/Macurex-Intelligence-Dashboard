import { useMemo } from 'react'
import { ArrowRight } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { buildInsights } from '../../data/insights'
import { MODULE_BY_ID } from '../../modules/registry'
import { Panel } from '../ui/Panel'
import { StatusIcon } from '../ui/StatusBadge'

export function InsightsPanel({ className }) {
  const { core, goTo } = useApp()
  const insights = useMemo(() => buildInsights(core), [core])
  return (
    <Panel title="Insights" subtitle="Generated from this period’s data" className={className} flow>
      <ul className="-mx-1 flex h-full flex-col justify-between gap-0.5">
        {insights.map((it) => (
          <li key={it.id}>
            <button type="button" onClick={() => goTo(it.module)} className="group flex w-full gap-2.5 rounded-[5px] px-1 py-1.5 text-left hover:bg-surface-2">
              <StatusIcon tone={it.tone} size={14} className="mt-[2px] shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1 text-[12.5px] font-semibold leading-snug text-ink">
                  {it.title}
                  <ArrowRight size={12} className="shrink-0 text-ink-3 opacity-0 transition-opacity group-hover:opacity-100" aria-label={`Open ${MODULE_BY_ID[it.module].label}`} />
                </span>
                <span className="mt-0.5 block text-[12px] leading-snug text-ink-2">{it.body}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
