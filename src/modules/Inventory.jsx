import { useMemo } from 'react'
import { useReducedMotion } from 'framer-motion'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useApp } from '../context/AppContext'
import { buildInventory } from '../data/builders'
import { materialDrill } from '../data/drills'
import { axisFmt, inr, num } from '../lib/format'
import { STOCK_COLOR } from '../lib/palette'
import { cn } from '../lib/cn'
import { Bento } from '../components/ui/Bento'
import { KpiStrip } from '../components/ui/KpiCard'
import { Panel } from '../components/ui/Panel'
import { Legend } from '../components/ui/Legend'
import { DataTable } from '../components/ui/DataTable'
import { StatusBadge } from '../components/ui/StatusBadge'
import { TrendChart } from '../components/charts/TrendChart'
import { HBarList } from '../components/charts/HBarList'
import { OrdinalColumns } from '../components/charts/OrdinalColumns'
import { ChartTooltip } from '../components/charts/ChartTooltip'
import { axisTick, gridProps } from '../components/charts/axis'

const STOCK_LEGEND = [
  { label: 'Raw material', color: STOCK_COLOR.rm },
  { label: 'Work in progress', color: STOCK_COLOR.wip },
  { label: 'Finished goods', color: STOCK_COLOR.fg },
]
const dShort = (d) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

export default function Inventory() {
  const { core, openDrill } = useApp()
  const d = useMemo(() => buildInventory(core), [core])
  const reduce = useReducedMotion()

  const shortageCols = [
    { key: 'name', label: 'Material', render: (r) => <span className="block max-w-[200px] truncate font-medium">{r.name}</span> },
    { key: 'deptName', label: 'Division', className: 'text-ink-2' },
    { key: 'onHand', label: 'On hand', align: 'right', render: (r) => `${num(r.onHand)} ${r.unit}`, sortValue: (r) => r.onHand },
    { key: 'daily', label: 'Daily use', align: 'right', format: (v) => num(v) },
    {
      key: 'cover',
      label: 'Cover',
      align: 'right',
      render: (r) => <StatusBadge tone={r.status}>{`${r.cover.toFixed(1)} days`}</StatusBadge>,
      sortValue: (r) => r.cover,
    },
    { key: 'eta', label: 'Next receipt', align: 'right', format: (v) => dShort(v), sortValue: (r) => r.eta.getTime() },
  ]

  return (
    <Bento>
      <KpiStrip kpis={d.kpis} moduleTitle="Inventory" />

      <Panel
        title="Inventory value"
        subtitle="Stock held at each period end"
        className="md:col-span-2 xl:col-span-6"
        legend={<Legend items={STOCK_LEGEND} />}
        table={{
          columns: [
            { key: 'label', label: 'Period' },
            { key: 'rm', label: 'Raw material', align: 'right', format: (v) => inr(v) },
            { key: 'wip', label: 'Work in progress', align: 'right', format: (v) => inr(v) },
            { key: 'fg', label: 'Finished goods', align: 'right', format: (v) => inr(v) },
          ],
          rows: d.trend,
          rowKey: 'label',
        }}
      >
        <TrendChart
          data={d.trend}
          format="inr"
          series={[
            { key: 'rm', name: 'Raw material', type: 'area', color: STOCK_COLOR.rm, stackId: 'inv' },
            { key: 'wip', name: 'Work in progress', type: 'area', color: STOCK_COLOR.wip, stackId: 'inv' },
            { key: 'fg', name: 'Finished goods', type: 'area', color: STOCK_COLOR.fg, stackId: 'inv' },
          ]}
          footer={(r) => `Total ${inr(r.rm + r.wip + r.fg)}`}
        />
      </Panel>

      <Panel title="Stock ageing" subtitle="Value by days held" className="xl:col-span-3" table={{ columns: [{ key: 'name', label: 'Age' }, { key: 'value', label: 'Value', align: 'right', format: (v) => inr(v) }], rows: d.ageing, rowKey: 'name' }}>
        <OrdinalColumns data={d.ageing} name="Stock value" />
      </Panel>

      <Panel
        title="Days of cover"
        subtitle="By material category"
        className="xl:col-span-3"
        flow
        table={{ columns: [{ key: 'name', label: 'Category' }, { key: 'value', label: 'Days', align: 'right', format: (v) => v.toFixed(1) }], rows: d.coverage, rowKey: 'name' }}
      >
        <HBarList items={d.coverage} format="days" target={30} targetLabel="Policy 30 days, orange is above 45" labelWidth="46%" colorFor={(it) => (it.value > 45 ? 'var(--c3)' : 'var(--c1)')} />
      </Panel>

      <Panel title="Shortages and reorders" subtitle="Lowest cover first, click a material" className="md:col-span-2 xl:col-span-7" flow table={{ columns: shortageCols, rows: d.shortages }}>
        <DataTable columns={shortageCols} rows={d.shortages} onRowClick={(m) => openDrill({ type: 'content', content: materialDrill(m, core) })} />
      </Panel>

      <Panel
        title="Inventory by division"
        className="md:col-span-2 xl:col-span-5"
        legend={<Legend items={STOCK_LEGEND} />}
        table={{
          columns: [
            { key: 'name', label: 'Division' },
            { key: 'rm', label: 'Raw material', align: 'right', format: (v) => inr(v) },
            { key: 'wip', label: 'WIP', align: 'right', format: (v) => inr(v) },
            { key: 'fg', label: 'Finished goods', align: 'right', format: (v) => inr(v) },
          ],
          rows: d.byDept,
        }}
      >
        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0} initialDimension={{ width: 300, height: 200 }}>
          <BarChart data={d.byDept} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 0 }} barCategoryGap="28%">
            <CartesianGrid horizontal={false} vertical stroke="var(--grid)" />
            <XAxis type="number" tick={axisTick} tickLine={false} axisLine={false} tickFormatter={axisFmt.inr} />
            <YAxis
              type="category"
              dataKey="name"
              width={92}
              tickLine={false}
              axisLine={{ stroke: 'var(--axis)' }}
              tick={({ x, y, payload }) => {
                const row = d.byDept.find((b) => b.name === payload.value)
                return (
                  <text x={x - 6} y={y} dy={4} textAnchor="end" className={cn('text-[11.5px]', row?.active ? 'fill-[var(--ink-2)]' : 'fill-[var(--ink-3)]')}>
                    {payload.value}
                  </text>
                )
              }}
            />
            <Tooltip content={<ChartTooltip format={inr} footer={(r) => `Total ${inr(r.rm + r.wip + r.fg)}`} />} cursor={{ fill: 'var(--accent-soft)' }} isAnimationActive={false} />
            {['rm', 'wip', 'fg'].map((k, i) => (
              <Bar key={k} dataKey={k} name={STOCK_LEGEND[i].label} stackId="s" fill={STOCK_COLOR[k]} stroke="var(--surface)" strokeWidth={1} maxBarSize={20} radius={k === 'fg' ? [0, 3, 3, 0] : 0} isAnimationActive={!reduce} animationDuration={550} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </Panel>
    </Bento>
  )
}
