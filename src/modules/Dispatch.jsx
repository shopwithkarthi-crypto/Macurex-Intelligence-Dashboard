import { useMemo } from 'react'
import { useApp } from '../context/AppContext'
import { buildDispatch } from '../data/builders'
import { DEPTS } from '../data/catalog'
import { periodDrill } from '../data/drills'
import { inr, num, pct } from '../lib/format'
import { DEPT_COLOR } from '../lib/palette'
import { Bento } from '../components/ui/Bento'
import { KpiStrip } from '../components/ui/KpiCard'
import { Panel } from '../components/ui/Panel'
import { Legend } from '../components/ui/Legend'
import { DataTable } from '../components/ui/DataTable'
import { StatusBadge } from '../components/ui/StatusBadge'
import { TrendChart } from '../components/charts/TrendChart'
import { HBarList } from '../components/charts/HBarList'
import { FunnelSteps } from '../components/charts/FunnelSteps'

const BOSCH_NOTE = 'The ERP records Bosch schedules but not the invoiced value against them, so fulfilment is measured for Appliances only.'

export default function Dispatch() {
  const { core, openDrill } = useApp()
  const d = useMemo(() => buildDispatch(core), [core])
  const active = DEPTS.filter((x) => core.dept === 'all' || core.dept === x.id)
  const hasAppliances = active.some((x) => x.id === 'appliances')
  const short = d.pendingLines.filter((l) => l.tone === 'crit').length
  const gap = d.pendingLines.reduce((s, l) => s + l.pending, 0)

  const lineCols = [
    {
      key: 'group',
      label: 'Customer',
      render: (r) => (
        <span className="block max-w-[150px] truncate font-medium" title={`${r.customer} (${r.code})`}>
          {r.group}
        </span>
      ),
      csv: (r) => r.customer,
    },
    {
      key: 'item',
      label: 'Item',
      render: (r) => (
        <span className="block max-w-[220px] truncate text-ink-2" title={`${r.item}, ${r.family}`}>
          {r.item}
        </span>
      ),
    },
    { key: 'schedule', label: 'Scheduled', align: 'right', format: (v) => inr(v) },
    { key: 'actual', label: 'Invoiced', align: 'right', format: (v) => inr(v) },
    { key: 'pending', label: 'Not invoiced', align: 'right', format: (v) => inr(v) },
    {
      key: 'fill',
      label: 'Filled',
      align: 'right',
      render: (r) => <StatusBadge tone={r.tone}>{pct(r.fill, 0)}</StatusBadge>,
      csv: (r) => pct(r.fill, 0),
    },
  ]

  return (
    <Bento>
      <KpiStrip kpis={d.kpis} moduleTitle="Dispatch" />

      <Panel
        title="Dispatched value by division"
        subtitle={core.weekly ? 'Weekly, click a week for detail' : 'Monthly, click a month for detail'}
        className="md:col-span-2 xl:col-span-6"
        legend={<Legend items={active.map((x) => ({ label: x.name, color: DEPT_COLOR[x.id] }))} />}
        table={{
          columns: [
            { key: 'label', label: 'Period' },
            ...active.map((x) => ({ key: x.id, label: x.name, align: 'right', format: (v) => inr(v) })),
            { key: 'total', label: 'Total', align: 'right', format: (v) => inr(v) },
          ],
          rows: d.trend,
          rowKey: 'label',
        }}
      >
        <TrendChart
          data={d.trend}
          barSize={core.weekly ? 34 : 18}
          series={active.map((x, i) => ({ key: x.id, name: x.name, type: 'bar', color: DEPT_COLOR[x.id], stackId: 'div', radius: i === active.length - 1 ? [3, 3, 0, 0] : 0 }))}
          onSelect={(_, i) => openDrill({ type: 'content', content: periodDrill(i, core) })}
          footer={(r) => `Total ${inr(r.total)}`}
        />
      </Panel>

      <Panel
        title="Schedule fulfilment"
        subtitle={hasAppliances ? 'Appliances, by customer' : undefined}
        className="xl:col-span-3"
        flow
        table={
          hasAppliances && {
            columns: [
              { key: 'name', label: 'Customer' },
              { key: 'schedule', label: 'Scheduled', align: 'right', format: (v) => inr(v) },
              { key: 'actual', label: 'Invoiced', align: 'right', format: (v) => inr(v) },
              { key: 'value', label: 'Fulfilled', align: 'right', format: (v) => pct(v) },
            ],
            rows: d.fulfilment,
          }
        }
      >
        {hasAppliances && d.fulfilment.length ? (
          <HBarList
            items={d.fulfilment.map((c) => ({ ...c, color: DEPT_COLOR.appliances, title: `${inr(c.actual)} invoiced of ${inr(c.schedule)} scheduled` }))}
            format="pct"
            max={Math.max(1, ...d.fulfilment.map((c) => c.value))}
            labelWidth="44%"
          />
        ) : (
          <p className="flex h-full items-center text-[12.5px] leading-relaxed text-ink-2">{hasAppliances ? 'No Appliances schedules in this period.' : BOSCH_NOTE}</p>
        )}
      </Panel>

      <Panel
        title="Fulfilment pipeline"
        subtitle="Open orders by stage"
        className="xl:col-span-3"
        est
        flow
        table={{ columns: [{ key: 'name', label: 'Stage' }, { key: 'value', label: 'Orders', align: 'right', format: (v) => num(v) }], rows: d.pipeline, rowKey: 'name' }}
      >
        <FunnelSteps steps={d.pipeline} showConversion={false} />
      </Panel>

      <Panel
        title="Unfulfilled schedule lines"
        subtitle={
          hasAppliances && d.pendingLines.length
            ? `Appliances, ${d.lastMonth}: ${num(d.pendingLines.length)} lines, ${inr(gap)} not invoiced${short ? `, ${short} under half filled` : ''}`
            : hasAppliances
              ? `Appliances, ${d.lastMonth}`
              : undefined
        }
        className="md:col-span-2 xl:col-span-8"
        flow
        table={hasAppliances && { columns: lineCols, rows: d.pendingLines }}
      >
        {hasAppliances && d.pendingLines.length ? (
          <DataTable columns={lineCols} rows={d.pendingLines} defaultSort={{ key: 'pending', dir: 'desc' }} />
        ) : (
          <p className="flex h-full items-center text-[12.5px] leading-relaxed text-ink-2">{hasAppliances ? `Every Appliances schedule line in ${d.lastMonth} was invoiced in full.` : BOSCH_NOTE}</p>
        )}
      </Panel>

      <Panel
        title="Delivery by transport mode"
        subtitle="On-time share"
        className="md:col-span-2 xl:col-span-4"
        est
        flow
        table={{
          columns: [
            { key: 'name', label: 'Mode' },
            { key: 'value', label: 'On time', align: 'right', format: (v) => pct(v) },
            { key: 'cost', label: 'Freight cost', align: 'right', format: (v) => inr(v) },
          ],
          rows: d.modes,
          rowKey: 'name',
        }}
      >
        <HBarList
          items={d.modes.map((m) => ({ ...m, color: m.value < 0.95 ? 'var(--c3)' : 'var(--c1)', title: `${inr(m.cost)} freight, ${pct(m.share, 0)} of shipments` }))}
          format="pct"
          dot
          domainMin={0.8}
          max={1}
          target={0.95}
          targetLabel="Target 95%"
          labelWidth="38%"
        />
      </Panel>
    </Bento>
  )
}
