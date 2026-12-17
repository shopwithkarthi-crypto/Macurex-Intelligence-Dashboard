import { useMemo } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Container, ScanLine, Cpu, Cog, Gauge, ShieldCheck, PackageCheck, Truck, OctagonAlert } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { buildWorkflow } from '../../data/builders'
import { stageDrill } from '../../data/drills'
import { num, pct } from '../../lib/format'
import { cn } from '../../lib/cn'
import { AnimatedNumber } from '../ui/AnimatedNumber'
import { Panel } from '../ui/Panel'

const ICONS = { inward: Container, iqc: ScanLine, production: Cpu, assembly: Cog, testing: Gauge, fqc: ShieldCheck, fg: PackageCheck, dispatch: Truck }

/**
 * The plant's operational lifecycle as a conveyor: eight stages on one rail,
 * units flowing left to right, the bottleneck called out.
 */
export function WorkflowPipeline({ className }) {
  const { core, openDrill } = useApp()
  const wf = useMemo(() => buildWorkflow(core), [core])
  const reduce = useReducedMotion()
  const table = {
    columns: [
      { key: 'name', label: 'Stage' },
      { key: 'qty', label: 'Units processed', align: 'right', format: (v) => num(v) },
      { key: 'completion', label: 'Against plan', align: 'right', format: (v) => pct(v) },
      { key: 'queue', label: 'Waiting', align: 'right', format: (v) => num(v) },
      { key: 'backlog', label: 'Backlog (days)', align: 'right', format: (v) => v.toFixed(1) },
      { key: 'dwellDays', label: 'Dwell (days)', align: 'right', format: (v) => v.toFixed(1) },
    ],
    rows: wf.stages,
  }

  return (
    <Panel
      title="Manufacturing workflow"
      subtitle="Units through each stage, modelled from invoiced sales"
      est
      className={className}
      table={table}
      minH="min-h-0"
      flow
      actions={
        <div className="mr-2 hidden items-center gap-4 text-[12px] text-ink-3 lg:flex">
          <span>
            Flow yield <span className="font-semibold text-ink tnum">{pct(wf.yieldPct)}</span>
          </span>
          <span>
            In process <span className="font-semibold text-ink tnum">{num(wf.totalWip)}</span> units
          </span>
        </div>
      }
    >
      {({ expanded }) => (
        <div className="relative pt-1">
          {/* rail */}
          <div className="pointer-events-none absolute left-[13px] top-[14px] hidden h-[2px] xl:block" style={{ right: 'calc(12.5% - 13px)' }} aria-hidden>
            <div className="absolute inset-0 rounded-full opacity-70" style={{ background: 'linear-gradient(90deg, var(--c1), var(--teal))' }} />
            {!reduce &&
              Array.from({ length: 9 }, (_, i) => (
                <span key={i} className="flow-rail-dot absolute top-1/2 size-[5px] -translate-y-1/2 rounded-full bg-accent" style={{ animationDelay: `${(-i * 7) / 9}s` }} />
              ))}
          </div>
          <ol className={cn('relative grid grid-cols-2 gap-y-3 sm:grid-cols-4 xl:grid-cols-8 xl:gap-y-0', expanded && 'xl:gap-y-0')}>
            {wf.stages.map((s, i) => {
              const Icon = ICONS[s.id]
              return (
                <li key={s.id} className="min-w-0 pr-3">
                  <button
                    type="button"
                    onClick={() => openDrill({ type: 'content', content: stageDrill(s, core) })}
                    className={cn(
                      'group -ml-1.5 -mt-1 w-full rounded-[6px] px-1.5 pb-1.5 pt-1 text-left transition-colors hover:bg-surface-2',
                      s.bottleneck && 'bg-crit-soft/60 hover:bg-crit-soft',
                    )}
                    aria-label={`${s.name}: ${num(s.qty)} units, ${pct(s.completion)} of plan${s.bottleneck ? ', bottleneck' : ''}. Open details`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          'relative z-[1] flex size-[26px] shrink-0 items-center justify-center rounded-full border-[1.5px] bg-surface',
                          s.bottleneck ? 'ping-soft border-crit-mark text-crit' : s.status === 'warn' ? 'border-warn-mark text-warn' : 'border-line-strong text-ink-2 group-hover:border-accent group-hover:text-accent-ink',
                        )}
                      >
                        <Icon size={13} strokeWidth={2.1} />
                      </span>
                      <span className="text-[11px] text-ink-3 tnum xl:hidden">{i + 1}</span>
                      {s.bottleneck && (
                        <span className="inline-flex h-[18px] items-center gap-1 rounded-[3px] bg-surface px-1 text-[10.5px] font-semibold text-crit ring-1 ring-crit/30">
                          <OctagonAlert size={11} strokeWidth={2.4} />
                          Bottleneck
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 truncate text-[12px] font-medium text-ink-2 group-hover:text-ink">{s.name}</div>
                    <div className="mt-0.5 flex items-baseline gap-1">
                      <span className="text-[18px] font-semibold leading-6 tracking-[-0.02em] text-ink">
                        <AnimatedNumber value={s.qty} format={(v) => num(v)} />
                      </span>
                      <span className="text-[11px] text-ink-3">units</span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="h-[4px] flex-1 overflow-hidden rounded-full bg-surface-3">
                        <motion.div
                          className="h-full rounded-full"
                          style={{ background: s.bottleneck ? 'var(--crit-mark)' : s.status === 'warn' ? 'var(--warn-mark)' : 'var(--c2)' }}
                          initial={reduce ? false : { width: 0 }}
                          animate={{ width: `${s.completion * 100}%` }}
                          transition={{ duration: 0.7, delay: reduce ? 0 : i * 0.05, ease: [0.22, 1, 0.36, 1] }}
                        />
                      </div>
                      <span className="w-10 text-right text-[11.5px] font-medium text-ink-2 tnum">{pct(s.completion, 0)}</span>
                    </div>
                    <div className={cn('mt-1 truncate text-[11.5px]', s.bottleneck ? 'font-medium text-crit' : 'text-ink-3')}>
                      {s.id === 'dispatch' ? `${num(s.perDay)} units a day` : `${num(s.queue)} waiting, ${s.backlog.toFixed(1)} d`}
                    </div>
                  </button>
                </li>
              )
            })}
          </ol>
        </div>
      )}
    </Panel>
  )
}
