import { useMemo } from 'react'
import { useApp } from '../context/AppContext'
import { buildSales } from '../data/builders'
import { DEPTS } from '../data/catalog'
import { customerDrill, familyDrill, periodDrill } from '../data/drills'
import { inr, pct } from '../lib/format'
import { DEPT_COLOR } from '../lib/palette'
import { Bento } from '../components/ui/Bento'
import { KpiStrip } from '../components/ui/KpiCard'
import { Panel } from '../components/ui/Panel'
import { Legend } from '../components/ui/Legend'
import { DataTable } from '../components/ui/DataTable'
import { EstTag } from '../components/ui/EstTag'
import { TrendChart } from '../components/charts/TrendChart'
import { HBarList } from '../components/charts/HBarList'
import { SegmentBar } from '../components/charts/SegmentBar'

const signed = (g) => (g == null ? '–' : `${g >= 0 ? '+' : '−'}${pct(Math.abs(g))}`)
const growthCell = (g) => (g == null ? <span className="text-ink-3">New</span> : <span className={g >= 0 ? 'text-good' : 'text-crit'}>{signed(g)}</span>)

/** Keep the five largest slices and fold the rest into Others. */
function topWithOthers(items, n = 5) {
  const named = items.filter((x) => x.name !== 'Others').sort((a, b) => b.value - a.value)
  const rest = [...named.slice(n), ...items.filter((x) => x.name === 'Others')]
  const others = rest.reduce((s, x) => s + x.value, 0)
  return [...named.slice(0, n), ...(others > 0 ? [{ name: 'Others', value: others }] : [])]
}

export default function Sales() {
  const { core, openDrill } = useApp()
  const d = useMemo(() => buildSales(core), [core])
  const active = DEPTS.filter((x) => core.dept === 'all' || core.dept === x.id)
  const hasBosch = active.some((x) => x.id === 'bosch')
  const hasAppliances = active.some((x) => x.id === 'appliances')
  const drillCustomer = (c) => openDrill({ type: 'content', content: customerDrill(c, core) })

  const trendSeries = [
    ...active.map((x, i) => ({ key: x.id, name: x.name, type: 'bar', color: DEPT_COLOR[x.id], stackId: 'div', radius: i === active.length - 1 ? [3, 3, 0, 0] : 0 })),
    { key: 'lastYear', name: 'Last year', type: 'line', color: 'var(--ink-3)', width: 1.5 },
  ]

  const customerCols = [
    {
      key: 'name',
      label: 'Customer',
      render: (r) => (
        <span className="flex max-w-[190px] items-center gap-1.5">
          <span className="truncate font-medium">{r.name}</span>
          {r.isEstimated && <EstTag />}
        </span>
      ),
    },
    { key: 'industry', label: 'Industry', className: 'text-ink-2', render: (r) => <span className="block max-w-[130px] truncate">{r.industry}</span> },
    { key: 'value', label: 'Sales', align: 'right', format: (v) => inr(v) },
    { key: 'share', label: 'Share', align: 'right', format: (v) => pct(v) },
    { key: 'growth', label: 'Growth', align: 'right', render: (r) => growthCell(r.growth), sortValue: (r) => r.growth ?? -99, csv: (r) => signed(r.growth) },
    { key: 'adherence', label: 'Schedule', align: 'right', format: (v) => (v == null ? '–' : pct(v, 0)), sortValue: (r) => r.adherence ?? -1 },
  ]

  const gaps = d.customers.filter((c) => c.pending > 0).sort((a, b) => b.pending - a.pending).slice(0, 7)

  return (
    <Bento>
      <KpiStrip kpis={d.kpis} moduleTitle="Sales" />

      <Panel
        title="Sales by division"
        subtitle={core.weekly ? 'Weekly, click a week for detail' : 'Monthly, click a month for detail'}
        className="md:col-span-2 xl:col-span-6"
        legend={<Legend items={[...active.map((x) => ({ label: x.name, color: DEPT_COLOR[x.id] })), { label: 'Last year', color: 'var(--ink-3)', type: 'line' }]} />}
        table={{
          columns: [
            { key: 'label', label: 'Period' },
            ...active.map((x) => ({ key: x.id, label: x.name, align: 'right', format: (v) => inr(v) })),
            { key: 'revenue', label: 'Total', align: 'right', format: (v) => inr(v) },
            { key: 'lastYear', label: 'Last year', align: 'right', format: (v) => inr(v) },
          ],
          rows: d.trend,
          rowKey: 'label',
        }}
      >
        <TrendChart
          data={d.trend}
          series={trendSeries}
          barSize={core.weekly ? 34 : 18}
          onSelect={(_, i) => openDrill({ type: 'content', content: periodDrill(i, core) })}
          footer={(r) => (r.lastYear ? `Total ${inr(r.revenue)}, ${signed(r.revenue / r.lastYear - 1)} on last year` : `Total ${inr(r.revenue)}`)}
        />
      </Panel>

      <Panel
        title="Schedule against invoiced"
        subtitle={!hasAppliances ? undefined : core.weekly ? 'Appliances, six months to date' : 'Appliances'}
        className="xl:col-span-3"
        legend={hasAppliances && <Legend items={[{ label: 'Scheduled', color: 'var(--c-muted)' }, { label: 'Invoiced', color: DEPT_COLOR.appliances }]} />}
        table={
          hasAppliances && {
            columns: [
              { key: 'long', label: 'Month' },
              { key: 'schedule', label: 'Scheduled', align: 'right', format: (v) => inr(v) },
              { key: 'actual', label: 'Invoiced', align: 'right', format: (v) => inr(v) },
              { key: 'adherence', label: 'Adherence', align: 'right', format: (v) => (v == null ? '–' : pct(v)) },
            ],
            rows: d.sched,
            rowKey: 'long',
          }
        }
      >
        {hasAppliances ? (
          <TrendChart
            data={d.sched}
            series={[
              { key: 'schedule', name: 'Scheduled', type: 'bar', color: 'var(--c-muted)' },
              { key: 'actual', name: 'Invoiced', type: 'bar', color: DEPT_COLOR.appliances },
            ]}
            barSize={d.sched.length > 8 ? 7 : 11}
            footer={(r) => (r.adherence == null ? '' : `${pct(r.adherence)} adherence, ${inr(r.pending)} unfulfilled`)}
          />
        ) : (
          <p className="flex h-full items-center px-2 text-[12.5px] leading-relaxed text-ink-2">
            The ERP records Bosch customer schedules but not the invoiced value against them, so adherence can’t be measured for Bosch.
          </p>
        )}
      </Panel>

      <Panel
        title="Sales by industry"
        subtitle={hasBosch ? 'Bosch split estimated' : undefined}
        className="xl:col-span-3"
        flow
        table={{ columns: [{ key: 'name', label: 'Industry' }, { key: 'value', label: 'Sales', align: 'right', format: (v) => inr(v) }], rows: d.industries, rowKey: 'name' }}
      >
        <SegmentBar items={topWithOthers(d.industries)} />
      </Panel>

      <Panel
        title="Sales by product family"
        subtitle="Click a family"
        className="xl:col-span-4"
        flow
        table={{
          columns: [
            { key: 'name', label: 'Family' },
            { key: 'value', label: 'Sales', align: 'right', format: (v) => inr(v) },
            { key: 'share', label: 'Share', align: 'right', format: (v) => pct(v) },
            { key: 'growth', label: 'Growth', align: 'right', format: (v) => signed(v) },
          ],
          rows: d.families,
        }}
      >
        <HBarList
          items={d.families.map((f) => ({
            id: f.id,
            name: f.name,
            value: f.value,
            color: f.isEstimated ? DEPT_COLOR.bosch : DEPT_COLOR.appliances,
            title: `${pct(f.share)} of sales${f.growth != null ? `, ${signed(f.growth)} on last year` : ''}${f.isEstimated ? '. Mostly Bosch, estimated from schedules' : ''}`,
          }))}
          onSelect={(it) => openDrill({ type: 'content', content: familyDrill(d.families.find((f) => f.id === it.id), core) })}
          labelWidth="46%"
        />
      </Panel>

      <Panel title="Top customers" subtitle="Click a customer" className="md:col-span-2 xl:col-span-5" flow table={{ columns: customerCols, rows: d.customers }}>
        <DataTable columns={customerCols} rows={d.customers} onRowClick={drillCustomer} defaultSort={{ key: 'value', dir: 'desc' }} />
      </Panel>

      <Panel
        title="Unfulfilled schedules"
        subtitle={hasAppliances ? 'Appliances, by customer' : undefined}
        className="xl:col-span-3"
        flow
        table={{
          columns: [
            { key: 'name', label: 'Customer' },
            { key: 'pending', label: 'Not invoiced', align: 'right', format: (v) => inr(v) },
            { key: 'adherence', label: 'Adherence', align: 'right', format: (v) => (v == null ? '–' : pct(v)) },
          ],
          rows: gaps,
        }}
      >
        {gaps.length ? (
          <HBarList
            items={gaps.map((c) => ({ id: c.id, name: c.name, value: c.pending, color: 'var(--c3)', title: `${pct(c.adherence ?? 0)} of ${inr(c.schedule)} scheduled was invoiced` }))}
            onSelect={(it) => drillCustomer(gaps.find((c) => c.id === it.id))}
            labelWidth="44%"
          />
        ) : (
          <p className="flex h-full items-center text-[12.5px] text-ink-2">{hasAppliances ? 'Every Appliances schedule in the period was invoiced.' : 'Bosch schedules aren’t matched to invoices in the ERP.'}</p>
        )}
      </Panel>
    </Bento>
  )
}
