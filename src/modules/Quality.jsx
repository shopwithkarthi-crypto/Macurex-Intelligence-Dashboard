import { useMemo } from 'react'
import { useApp } from '../context/AppContext'
import { buildQuality } from '../data/builders'
import { recordedSpans } from '../data/erp'
import { num, pct } from '../lib/format'
import { Bento } from '../components/ui/Bento'
import { KpiStrip } from '../components/ui/KpiCard'
import { Panel } from '../components/ui/Panel'
import { Legend } from '../components/ui/Legend'
import { DataTable } from '../components/ui/DataTable'
import { StatusBadge } from '../components/ui/StatusBadge'
import { TrendChart } from '../components/charts/TrendChart'
import { HBarList } from '../components/charts/HBarList'

const dShort = (d) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' })
export default function Quality() {
  const { core } = useApp()
  const d = useMemo(() => buildQuality(core), [core])
  const top3 = d.defects[2]?.cum ?? 0
  const anyComplaints = d.complaints.some((c) => c.customer != null || c.supplier != null)

  const calCols = [
    { key: 'name', label: 'Instrument', render: (r) => <span className="block max-w-[210px] truncate font-medium">{r.name}</span> },
    { key: 'deptName', label: 'Division', className: 'text-ink-2' },
    { key: 'last', label: 'Last calibrated', align: 'right', format: (v) => dShort(v), sortValue: (r) => r.last.getTime() },
    { key: 'due', label: 'Due', align: 'right', format: (v) => dShort(v), sortValue: (r) => r.due.getTime() },
    {
      key: 'left',
      label: 'Status',
      align: 'right',
      render: (r) => <StatusBadge tone={r.status}>{r.left < 0 ? `Overdue ${Math.abs(r.left)} d` : r.left <= 14 ? `Due in ${r.left} d` : 'Valid'}</StatusBadge>,
    },
    { key: 'lab', label: 'Calibrated by', className: 'text-ink-2' },
  ]

  return (
    <Bento>
      <KpiStrip kpis={d.kpis} moduleTitle="Quality" />

      <Panel
        title="Complaints logged"
        subtitle="Plant-wide"
        className="md:col-span-2 xl:col-span-7"
        legend={anyComplaints && <Legend items={[{ label: 'From customers', color: 'var(--c1)' }, { label: 'Against suppliers', color: 'var(--c3)' }, { label: 'Customer, last year', color: 'var(--ink-3)', type: 'line' }]} />}
        table={{
          columns: [
            { key: 'label', label: 'Period' },
            { key: 'customer', label: 'From customers', align: 'right', format: (v) => (v == null ? 'Not recorded' : num(v)) },
            { key: 'supplier', label: 'Against suppliers', align: 'right', format: (v) => (v == null ? 'Not recorded' : num(v)) },
            { key: 'lastYear', label: 'Customer, last year', align: 'right', format: (v) => (v == null ? 'Not recorded' : num(v)) },
          ],
          rows: d.complaints,
          rowKey: 'label',
        }}
      >
        {anyComplaints ? (
          <TrendChart
            data={d.complaints}
            format="num"
            barSize={core.weekly ? 26 : 14}
            series={[
              { key: 'customer', name: 'From customers', type: 'bar', color: 'var(--c1)' },
              { key: 'supplier', name: 'Against suppliers', type: 'bar', color: 'var(--c3)' },
              { key: 'lastYear', name: 'Customer, last year', type: 'line', color: 'var(--ink-3)', width: 1.5 },
            ]}
            footer={(r) => (r.supplier == null ? 'Supplier complaints not recorded yet' : '')}
          />
        ) : (
          <p className="flex h-full items-center px-2 text-[12.5px] leading-relaxed text-ink-2">
            No complaints were entered in the ERP for this period. Customer complaints have entries for {recordedSpans('customerComplaints')}; supplier complaints for {recordedSpans('supplierComplaints')}.
          </p>
        )}
      </Panel>

      <Panel
        title="Rejection rate by stage"
        subtitle="Rejected ÷ inspected"
        className="md:col-span-2 xl:col-span-5"
        est
        legend={<Legend items={[{ label: 'Incoming', color: 'var(--s3)', type: 'line' }, { label: 'In-process', color: 'var(--s4)', type: 'line' }, { label: 'Final', color: 'var(--s6)', type: 'line' }]} />}
        table={{
          columns: [
            { key: 'label', label: 'Period' },
            { key: 'iqc', label: 'Incoming', align: 'right', format: (v) => pct(v, 2) },
            { key: 'inprocess', label: 'In-process', align: 'right', format: (v) => pct(v, 2) },
            { key: 'final', label: 'Final', align: 'right', format: (v) => pct(v, 2) },
          ],
          rows: d.trend,
          rowKey: 'label',
        }}
      >
        <TrendChart
          data={d.trend}
          format="pct2"
          series={[
            { key: 'iqc', name: 'Incoming', type: 'line', color: 'var(--s3)', dots: d.trend.length <= 6 },
            { key: 'inprocess', name: 'In-process', type: 'line', color: 'var(--s4)', dots: d.trend.length <= 6 },
            { key: 'final', name: 'Final', type: 'line', color: 'var(--s6)', dots: d.trend.length <= 6 },
          ]}
        />
      </Panel>

      <Panel
        title="Defect causes"
        subtitle={`Top three explain ${pct(top3, 0)} of rejections`}
        className="xl:col-span-5"
        est
        flow
        table={{
          columns: [
            { key: 'name', label: 'Cause' },
            { key: 'stage', label: 'Found at' },
            { key: 'value', label: 'Units', align: 'right', format: (v) => num(v) },
            { key: 'cum', label: 'Cumulative', align: 'right', format: (v) => pct(v, 0) },
          ],
          rows: d.defects,
        }}
      >
        <HBarList items={d.defects.map((x, i) => ({ ...x, title: `${pct(x.share)} of rejections, found at ${x.stage}`, color: i < 3 ? 'var(--c1)' : 'var(--c-muted)' }))} format="num" labelWidth="38%" />
      </Panel>

      <Panel title="Calibration schedule" subtitle="Reference instruments, soonest due first" className="md:col-span-2 xl:col-span-7" est flow table={{ columns: calCols, rows: d.calibration }}>
        <DataTable columns={calCols} rows={d.calibration} />
      </Panel>
    </Bento>
  )
}
