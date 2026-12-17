import { motion, useReducedMotion } from 'framer-motion'
import { useApp } from '../../context/AppContext'
import { machineDrill } from '../../data/drills'
import { pct } from '../../lib/format'
import { cn } from '../../lib/cn'
import { StatusBadge } from '../ui/StatusBadge'

const BAR = { good: 'var(--good-mark)', warn: 'var(--warn-mark)', crit: 'var(--crit-mark)', idle: 'var(--line-strong)' }

export function MachineGrid({ machines }) {
  const { core, openDrill } = useApp()
  const reduce = useReducedMotion()
  return (
    <div className="grid h-full gap-2 [grid-template-columns:repeat(auto-fill,minmax(148px,1fr))] xl:auto-rows-fr">
      {machines.map((m, i) => (
        <button
          key={m.id}
          type="button"
          onClick={() => openDrill({ type: 'content', content: machineDrill(m, core) })}
          className={cn(
            'flex min-h-[86px] flex-col justify-between rounded-[5px] border bg-surface-2/60 px-2.5 py-2 text-left transition-colors hover:border-line-strong hover:bg-surface-2',
            m.status === 'crit' ? 'border-crit/35' : 'border-line',
          )}
          aria-label={`${m.name}, health ${Math.round(m.health)}, ${m.statusText}. Open details`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-ink-3 tnum">{m.id}</span>
            <StatusBadge tone={m.status} className="h-[18px] px-1 text-[10.5px]">
              {m.status === 'good' ? 'Running' : m.status === 'idle' ? 'PM' : m.status === 'warn' ? 'Watch' : 'Alarm'}
            </StatusBadge>
          </div>
          <div className="truncate text-[12px] font-medium text-ink">{m.name}</div>
          <div>
            <div className="flex items-baseline justify-between">
              <span className="text-[16px] font-semibold leading-5 tracking-[-0.02em] text-ink">
                {Math.round(m.health)}
                <span className="text-[11px] font-normal text-ink-3"> health</span>
              </span>
              <span className="text-[11px] text-ink-3 tnum">{m.status === 'idle' ? 'Stopped' : `${pct(m.util, 0)} used`}</span>
            </div>
            <div className="mt-1 h-[3px] overflow-hidden rounded-full bg-surface-3">
              <motion.div
                className="h-full rounded-full"
                style={{ background: BAR[m.status] }}
                initial={reduce ? false : { width: 0 }}
                animate={{ width: `${m.health}%` }}
                transition={{ duration: 0.6, delay: reduce ? 0 : i * 0.03 }}
              />
            </div>
          </div>
        </button>
      ))}
    </div>
  )
}
