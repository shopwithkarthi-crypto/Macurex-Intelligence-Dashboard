import { useMemo } from 'react'
import { useApp } from '../context/AppContext'
import { buildPurchase } from '../data/builders'
import { supplierDrill } from '../data/drills'
import { PURCHASE_TYPES } from '../data/catalog'
import { inr, num, pct } from '../lib/format'
import { SERIES } from '../lib/palette'
import { Bento } from '../components/ui/Bento'
import { KpiStrip } from '../components/ui/KpiCard'
import { Panel } from '../components/ui/Panel'
import { Legend } from '../components/ui/Legend'
import { DataTable } from '../components/ui/DataTable'
import { StatusBadge } from '../components/ui/StatusBadge'
import { TrendChart } from '../components/charts/TrendChart'
import { HBarList } from '../components/charts/HBarList'

export default function Purchase() {
  const { core, openDrill } = useApp()
  const d = useMemo(() => buildPurchase(core), [core])
  const typeSeries = PURCHASE_TYPES.map((t, i) => ({ key: t.id, name: t.name, type: 'bar', color: SERIES[i], stackId: 'type', radius: i === PURCHASE_TYPES.length - 1 ? [3, 3, 0, 0] : 0 }))
  const typeSum = (r) => PURCHASE_TYPES.reduce((s, t) => s + (r[t.id] || 0), 0)

  const supplierCols = [
    { key: 'name', label: 'Supplier', render: (r) => <span className="block max-w-[210px] truncate font-medium">{r.name}</span> },
    { key: 'categoryName', label: 'Category', className: 'text-ink-2', render: (r) => <span className="block max-w-[150px] truncate">{r.categoryName}</span> },
    { key: 'spend', label: 'Spend', align: 'right', format: (v) => inr(v) },
    { key: 'otd', label: 'On time', align: 'right', format: (v) => pct(v) },
    { key: 'ppm', label: 'Defects (ppm)', align: 'right', format: (v) => num(v) },
    { key: 'lead', label: 'Lead time', align: 'right', format: (v) => `${Math.round(v)} d` },
    { key: 'openPOs', label: 'Open POs', align: 'right', format: (v) => num(v) },
    {
      key: 'rating',
      label: 'Rating',
      align: 'right',
      render: (r) => (
        <StatusBadge tone={r.status}>
          {r.rating === 'A' ? 'A, preferred' : r.rating === 'B' ? 'B, monitor' : 'C, at risk'}
        </StatusBadge>
      ),
      sortValue: (r) => r.score,
    },
  ]

  return (
    <Bento>
      <KpiStrip kpis={d.kpis} moduleTitle="Purchase" />

      <Panel
        title="Purchases by type"
        subtitle={core.weekly ? 'Weekly, excluding capital goods' : 'Monthly, excluding capital goods'}
        className="md:col-span-2 xl:col-span-7"
        legend={<Legend items={PURCHASE_TYPES.map((t, i) => ({ label: t.name, color: SERIES[i] }))} />}
        table={{
          columns: [
            { key: 'label', label: 'Period' },
            ...PURCHASE_TYPES.map((t) => ({ key: t.id, label: t.name, align: 'right', format: (v) => inr(v) })),
            { key: 'total', label: 'Total', align: 'right', render: (r) => inr(typeSum(r)), sortValue: typeSum, csv: (r) => inr(typeSum(r)) },
          ],
          rows: d.spendTrend,
          rowKey: 'label',
        }}
      >
        <TrendChart data={d.spendTrend} series={typeSeries} format="inr" barSize={core.weekly ? 34 : 22} footer={(r) => `Total ${inr(typeSum(r))}`} />
      </Panel>

      <Panel
        title="Purchases to sales"
        subtitle="Material purchases as a share of sales"
        className="xl:col-span-5"
        legend={<Legend items={[{ label: 'This year', color: 'var(--s5)', type: 'line' }, { label: 'Last year', color: 'var(--ink-3)', type: 'line' }]} />}
        table={{
          columns: [
            { key: 'label', label: 'Period' },
            { key: 'purchases', label: 'Material purchases', align: 'right', format: (v) => inr(v) },
            { key: 'sales', label: 'Sales', align: 'right', format: (v) => inr(v) },
            { key: 'ratio', label: 'Ratio', align: 'right', format: (v) => pct(v) },
            { key: 'lastYear', label: 'Last year', align: 'right', format: (v) => pct(v) },
          ],
          rows: d.vsSales,
          rowKey: 'label',
        }}
      >
        <TrendChart
          data={d.vsSales}
          format="pct"
          series={[
            { key: 'ratio', name: 'This year', type: 'line', color: 'var(--s5)', dots: d.vsSales.length <= 6 },
            { key: 'lastYear', name: 'Last year', type: 'line', color: 'var(--ink-3)', width: 1.5 },
          ]}
          footer={(r) => `${inr(r.purchases)} bought against ${inr(r.sales)} sold`}
        />
      </Panel>

      <Panel title="Supplier scorecard" subtitle="Illustrative suppliers, click one" className="md:col-span-2 xl:col-span-8" est flow table={{ columns: supplierCols, rows: d.suppliers }}>
        <DataTable columns={supplierCols} rows={d.suppliers} onRowClick={(s) => openDrill({ type: 'content', content: supplierDrill(s, core) })} />
      </Panel>

      <Panel
        title="Open purchase orders"
        subtitle="Count by status"
        className="md:col-span-2 xl:col-span-4"
        est
        flow
        table={{
          columns: [
            { key: 'name', label: 'Status' },
            { key: 'value', label: 'Orders', align: 'right', format: (v) => num(v) },
            { key: 'amount', label: 'Value', align: 'right', format: (v) => inr(v) },
          ],
          rows: d.poStatus,
          rowKey: 'name',
        }}
      >
        <HBarList
          items={d.poStatus.map((s) => ({ ...s, color: s.tone === 'crit' ? 'var(--crit-mark)' : 'var(--c1)', title: `${inr(s.amount)} pending` }))}
          format="num"
          labelWidth="40%"
        />
      </Panel>
    </Bento>
  )
}
