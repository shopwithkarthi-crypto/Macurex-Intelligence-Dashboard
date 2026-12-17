import { useMemo } from 'react'
import { useApp } from '../context/AppContext'
import { buildOverview } from '../data/builders'
import { divisionDrill, periodDrill } from '../data/drills'
import { inr, pct } from '../lib/format'
import { DEPT_COLOR } from '../lib/palette'
import { DEPTS } from '../data/catalog'
import { cn } from '../lib/cn'
import { Bento } from '../components/ui/Bento'
import { KpiStrip } from '../components/ui/KpiCard'
import { Panel } from '../components/ui/Panel'
import { Legend } from '../components/ui/Legend'
import { MiniArea } from '../components/charts/MiniArea'
import { TrendChart } from '../components/charts/TrendChart'
import { WorkflowPipeline } from '../components/widgets/WorkflowPipeline'
import { InsightsPanel } from '../components/widgets/InsightsPanel'
import { motion, useReducedMotion } from 'framer-motion'

export default function Overview() {
  const { core, openDrill } = useApp()
  const d = useMemo(() => buildOverview(core), [core])
  const reduce = useReducedMotion()

  const active = DEPTS.filter((x) => core.dept === 'all' || core.dept === x.id)
  const trendSeries = [
    ...active.map((x, i) => ({ key: x.id, name: x.name, type: 'bar', color: DEPT_COLOR[x.id], stackId: 'div', radius: i === active.length - 1 ? [3, 3, 0, 0] : 0 })),
    { key: 'lastYear', name: 'Last year', type: 'line', color: 'var(--ink-3)', width: 1.5 },
  ]
  const totalRev = d.divisions.reduce((s, x) => s + x.revenue, 0) || 1
  const signed = (g) => (g == null ? '–' : `${g >= 0 ? '+' : '−'}${pct(Math.abs(g))}`)

  const deptColumns = [
    {
      key: 'name',
      label: 'Division',
      render: (r) => (
        <span className={cn('flex items-center gap-2', !r.active && 'opacity-50')}>
          <span className="size-2 shrink-0 rounded-[2px]" style={{ background: DEPT_COLOR[r.id] }} />
          <span className="truncate">{r.name}</span>
        </span>
      ),
      sortValue: (r) => r.name,
    },
    { key: 'revenue', label: 'Sales', align: 'right', format: (v) => inr(v) },
    {
      key: 'growth',
      label: 'Growth',
      align: 'right',
      render: (r) => (r.growth == null ? '–' : <span className={r.growth >= 0 ? 'text-good' : 'text-crit'}>{signed(r.growth)}</span>),
      sortValue: (r) => r.growth ?? -99,
      csv: (r) => signed(r.growth),
    },
    { key: 'adherence', label: 'Schedule adherence', align: 'right', format: (v) => (v == null ? 'Not tracked' : pct(v)) },
    { key: 'purchaseToSales', label: 'Purchases to sales', align: 'right', format: (v) => (v == null ? '–' : pct(v)) },
    { key: 'gm', label: 'Margin (est.)', align: 'right', format: (v) => pct(v) },
    { key: 'oee', label: 'OEE (est.)', align: 'right', format: (v) => pct(v) },
  ]

  return (
    <Bento rows="auto auto minmax(260px,1fr)">
      <KpiStrip kpis={d.kpis} moduleTitle="Executive overview" />
      <WorkflowPipeline className="col-span-full" />

      <Panel
        title="Sales against last year"
        subtitle={core.weekly ? 'Weekly, click a week for detail' : 'Monthly, click a month for detail'}
        className="md:col-span-2 xl:col-span-5"
        legend={<Legend items={[...active.map((x) => ({ label: x.name, color: DEPT_COLOR[x.id] })), { label: 'Last year', color: 'var(--ink-3)', type: 'line' }]} />}
        table={{
          columns: [
            { key: 'label', label: 'Period' },
            ...active.map((x) => ({ key: x.id, label: x.name, align: 'right', format: (v) => inr(v) })),
            { key: 'revenue', label: 'Total', align: 'right', format: (v) => inr(v) },
            { key: 'lastYear', label: 'Last year', align: 'right', format: (v) => inr(v) },
            { key: 'yoy', label: 'Change', align: 'right', render: (r) => (r.lastYear ? signed(r.revenue / r.lastYear - 1) : '–'), sortValue: (r) => (r.lastYear ? r.revenue / r.lastYear : 0), csv: (r) => (r.lastYear ? signed(r.revenue / r.lastYear - 1) : '') },
          ],
          rows: d.trend,
          rowKey: 'label',
        }}
      >
        <TrendChart
          data={d.trend}
          series={trendSeries}
          format="inr"
          barSize={core.weekly ? 34 : 20}
          onSelect={(_, i) => openDrill({ type: 'content', content: periodDrill(i, core) })}
          footer={(r) => (r.lastYear ? `Total ${inr(r.revenue)}, ${signed(r.revenue / r.lastYear - 1)} on last year` : `Total ${inr(r.revenue)}`)}
        />
      </Panel>

      <Panel title="Division performance" subtitle="Click a division" className="xl:col-span-4" flow table={{ columns: deptColumns, rows: d.divisions }}>
        <div className="flex h-full flex-col gap-2.5 pt-0.5">
          <div className="flex h-2.5 w-full shrink-0 gap-[2px]" role="img" aria-label="Sales share by division">
            {d.divisions.map((x) => (
              <motion.div
                key={x.id}
                className={cn('h-full first:rounded-l-[3px] last:rounded-r-[3px]', !x.active && 'opacity-30')}
                style={{ background: DEPT_COLOR[x.id] }}
                initial={reduce ? false : { flexGrow: 0 }}
                animate={{ flexGrow: x.revenue / totalRev }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                title={`${x.name}: ${pct(x.revenue / totalRev)} of sales`}
              />
            ))}
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-2 gap-2 xl:auto-rows-fr">
            {d.divisions.map((x) => (
              <button
                key={x.id}
                type="button"
                onClick={() => openDrill({ type: 'content', content: divisionDrill(x, core) })}
                className={cn(
                  'flex min-h-[132px] min-w-0 flex-col gap-1 rounded-[5px] border border-line bg-surface-2/50 px-2.5 py-2 text-left transition-colors hover:border-line-strong hover:bg-surface-2',
                  !x.active && 'opacity-50',
                )}
                aria-label={`${x.name}: ${inr(x.revenue)} sales. Open details`}
                title={x.blurb}
              >
                <span className="flex items-center gap-1.5 text-[12px] font-medium text-ink-2">
                  <span className="size-2 shrink-0 rounded-[2px]" style={{ background: DEPT_COLOR[x.id] }} />
                  <span className="truncate">{x.name}</span>
                  <span className="ml-auto text-[11px] font-normal text-ink-3 tnum">{pct(x.revenue / totalRev, 0)}</span>
                </span>
                <span className="flex items-baseline gap-2">
                  <span className="text-[17px] font-semibold leading-6 tracking-[-0.02em] text-ink">{inr(x.revenue)}</span>
                  {x.growth != null && (
                    <span className={cn('text-[11.5px] font-medium tnum', x.growth >= 0 ? 'text-good' : 'text-crit')}>
                      {signed(x.growth)}
                      <span className="font-normal text-ink-3"> vs LY</span>
                    </span>
                  )}
                </span>
                <span className="relative -mx-1 block min-h-[34px] flex-1" aria-hidden>
                  <span className="absolute inset-0">
                    <MiniArea data={x.spark} color={DEPT_COLOR[x.id]} />
                  </span>
                </span>
                <span className="grid grid-cols-3 gap-1 border-t border-line pt-1.5 text-[11px] text-ink-3">
                  <span title={x.adherence == null ? 'The ERP does not match Bosch invoices to schedules' : 'Share of scheduled value invoiced, from the ERP'}>
                    Schedule <span className="block text-[12px] font-medium text-ink tnum">{x.adherence == null ? 'n/a' : pct(x.adherence)}</span>
                  </span>
                  <span title="Modelled from ERP sales and purchases">
                    Margin, est. <span className="block text-[12px] font-medium text-ink tnum">{pct(x.gm)}</span>
                  </span>
                  <span title="Modelled from ERP sales">
                    OEE, est. <span className="block text-[12px] font-medium text-ink tnum">{pct(x.oee)}</span>
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </Panel>

      <InsightsPanel className="xl:col-span-3" />
    </Bento>
  )
}
