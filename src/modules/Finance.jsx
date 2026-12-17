import { useMemo } from 'react'
import { useApp } from '../context/AppContext'
import { buildFinance } from '../data/builders'
import { customerDrill, periodDrill } from '../data/drills'
import { inr, pct } from '../lib/format'
import { Bento } from '../components/ui/Bento'
import { KpiStrip } from '../components/ui/KpiCard'
import { Panel } from '../components/ui/Panel'
import { Legend } from '../components/ui/Legend'
import { DataTable } from '../components/ui/DataTable'
import { StatusBadge } from '../components/ui/StatusBadge'
import { TrendChart } from '../components/charts/TrendChart'
import { HBarList } from '../components/charts/HBarList'
import { OrdinalColumns } from '../components/charts/OrdinalColumns'
import { Waterfall } from '../components/charts/Waterfall'

export default function Finance() {
  const { core, openDrill } = useApp()
  const d = useMemo(() => buildFinance(core), [core])
  const rev = core.total.revenue

  const outCols = [
    { key: 'name', label: 'Customer', render: (r) => <span className="block max-w-[180px] truncate font-medium">{r.name}</span> },
    { key: 'outstanding', label: 'Outstanding', align: 'right', format: (v) => inr(v) },
    { key: 'overdue', label: 'Overdue', align: 'right', format: (v) => inr(v) },
    { key: 'days', label: 'Oldest', align: 'right', render: (r) => <StatusBadge tone={r.status}>{`${r.days} days`}</StatusBadge>, sortValue: (r) => r.days },
  ]

  return (
    <Bento>
      <KpiStrip kpis={d.kpis} moduleTitle="Finance" />

      <Panel
        title="Revenue, expenses and EBITDA"
        subtitle="Revenue from the ERP, click a period"
        className="md:col-span-2 xl:col-span-7"
        est
        legend={<Legend items={[{ label: 'Revenue', color: 'var(--c1)' }, { label: 'Expenses', color: 'var(--c3)' }, { label: 'EBITDA', color: 'var(--c2)', type: 'line' }]} />}
        table={{
          columns: [
            { key: 'label', label: 'Period' },
            { key: 'revenue', label: 'Revenue', align: 'right', format: (v) => inr(v) },
            { key: 'expenses', label: 'Expenses', align: 'right', format: (v) => inr(v) },
            { key: 'ebitda', label: 'EBITDA', align: 'right', format: (v) => inr(v) },
            { key: 'm', label: 'EBITDA margin', align: 'right', render: (r) => pct(r.ebitda / r.revenue), sortValue: (r) => r.ebitda / r.revenue },
          ],
          rows: d.trend,
          rowKey: 'label',
        }}
      >
        <TrendChart
          data={d.trend}
          format="inr"
          barSize={16}
          series={[
            { key: 'revenue', name: 'Revenue', type: 'bar', color: 'var(--c1)' },
            { key: 'expenses', name: 'Expenses', type: 'bar', color: 'var(--c3)' },
            { key: 'ebitda', name: 'EBITDA', type: 'line', color: 'var(--c2)', dots: true },
          ]}
          onSelect={(_, i) => openDrill({ type: 'content', content: periodDrill(i, core) })}
          footer={(r) => `EBITDA margin ${pct(r.ebitda / r.revenue)}`}
        />
      </Panel>

      <Panel
        title="Where the money goes"
        subtitle="Expenses, share of revenue in tooltip"
        className="xl:col-span-5"
        est
        flow
        table={{
          columns: [
            { key: 'name', label: 'Expense' },
            { key: 'value', label: 'Amount', align: 'right', format: (v) => inr(v) },
            { key: 'share', label: 'Of revenue', align: 'right', render: (r) => pct(r.value / rev), sortValue: (r) => r.value },
          ],
          rows: d.expenses,
          rowKey: 'name',
        }}
      >
        <HBarList items={d.expenses.map((e) => ({ ...e, title: `${pct(e.value / rev)} of revenue` }))} color="var(--c3)" labelWidth="42%" />
      </Panel>

      <Panel
        title="Revenue to EBITDA"
        subtitle="Margin bridge"
        className="xl:col-span-4"
        est
        table={{
          columns: [
            { key: 'name', label: 'Step' },
            { key: 'value', label: 'Amount', align: 'right', format: (v) => inr(v) },
            { key: 'p', label: 'Of revenue', align: 'right', render: (r) => pct(Math.abs(r.value) / rev), sortValue: (r) => Math.abs(r.value) },
          ],
          rows: d.bridge,
          rowKey: 'name',
        }}
      >
        <Waterfall steps={d.bridge} />
      </Panel>

      <Panel
        title="Receivables ageing"
        subtitle={`DSO ${Math.round(d.dso)} days`}
        className="xl:col-span-3"
        est
        table={{ columns: [{ key: 'name', label: 'Age' }, { key: 'value', label: 'Amount', align: 'right', format: (v) => inr(v) }], rows: d.receivablesAgeing, rowKey: 'name' }}
      >
        <OrdinalColumns data={d.receivablesAgeing} name="Receivable" />
      </Panel>

      <Panel title="Overdue by customer" subtitle="Real customers, click one" className="md:col-span-2 xl:col-span-5" est flow table={{ columns: outCols, rows: d.outstanding }}>
        <DataTable columns={outCols} rows={d.outstanding} onRowClick={(c) => openDrill({ type: 'content', content: customerDrill(c, core) })} />
      </Panel>
    </Bento>
  )
}
