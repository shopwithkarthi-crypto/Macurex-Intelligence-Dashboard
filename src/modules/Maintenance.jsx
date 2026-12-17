import { useMemo } from 'react'
import { useApp } from '../context/AppContext'
import { buildMaintenance } from '../data/builders'
import { machineDrill } from '../data/drills'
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
import { MachineGrid } from '../components/widgets/MachineGrid'

const dShort = (d) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

export default function Maintenance() {
  const { core, openDrill } = useApp()
  const d = useMemo(() => buildMaintenance(core), [core])
  const attention = d.machines.filter((m) => m.status === 'crit' || m.status === 'warn').length

  const woCols = [
    { key: 'machine', label: 'Machine', render: (r) => <span className="block max-w-[150px] truncate font-medium" title={`${r.id}: ${r.machine}`}>{r.machine}</span> },
    { key: 'task', label: 'Task', render: (r) => <span className="block max-w-[150px] truncate text-ink-2" title={r.task}>{r.task}</span> },
    {
      key: 'type',
      label: 'Type',
      render: (r) => (r.type === 'Breakdown' ? <StatusBadge tone="crit">Breakdown</StatusBadge> : <span className="text-ink-2">{r.type}</span>),
    },
    { key: 'due', label: 'Due', align: 'right', render: (r) => (r.status === 'crit' ? 'Today' : dShort(r.due)), sortValue: (r) => r.due.getTime() },
    { key: 'tech', label: 'Assigned to', className: 'text-ink-2' },
  ]

  return (
    <Bento>
      <KpiStrip kpis={d.kpis} moduleTitle="Maintenance" />

      <Panel
        title="Breakdown register"
        subtitle={
          d.recorded === 0
            ? 'Plant-wide'
            : d.recorded < d.register.length
              ? `Plant-wide, ${d.recorded} of ${d.register.length} ${core.weekly ? 'weeks' : 'months'} recorded`
              : 'Plant-wide'
        }
        className="md:col-span-2 xl:col-span-7"
        legend={d.recorded > 0 && <Legend items={[{ label: 'Raised', color: 'var(--c1)' }, { label: 'Closed', color: 'var(--c3)' }, { label: 'Raised last year', color: 'var(--ink-3)', type: 'line' }]} />}
        table={{
          columns: [
            { key: 'label', label: 'Period' },
            { key: 'raised', label: 'Raised', align: 'right', format: (v) => (v == null ? 'Not recorded' : num(v)) },
            { key: 'closed', label: 'Closed', align: 'right', format: (v) => (v == null ? '–' : num(v)) },
            { key: 'open', label: 'Open at end', align: 'right', format: (v) => (v == null ? '–' : num(v)) },
            { key: 'lastYear', label: 'Raised last year', align: 'right', format: (v) => (v == null ? 'Not recorded' : num(v)) },
          ],
          rows: d.register,
          rowKey: 'label',
        }}
      >
        {d.recorded > 0 ? (
          <TrendChart
            data={d.register}
            format="num"
            barSize={core.weekly ? 26 : 14}
            series={[
              { key: 'raised', name: 'Raised', type: 'bar', color: 'var(--c1)' },
              { key: 'closed', name: 'Closed', type: 'bar', color: 'var(--c3)' },
              { key: 'lastYear', name: 'Raised last year', type: 'line', color: 'var(--ink-3)', width: 1.5 },
            ]}
            footer={(r) => (r.raised == null ? 'No entries in the ERP for this period' : r.open != null ? `${num(r.open)} still open at the end` : '')}
          />
        ) : (
          <p className="flex h-full items-center px-2 text-[12.5px] leading-relaxed text-ink-2">
            The ERP breakdown register has no entries for this period. It has entries for {recordedSpans('breakdowns')}.
          </p>
        )}
      </Panel>

      <Panel
        title="Downtime by reason"
        subtitle="Hours lost"
        className="xl:col-span-5"
        est
        flow
        table={{ columns: [{ key: 'name', label: 'Reason' }, { key: 'value', label: 'Hours', align: 'right', format: (v) => Math.round(v) }], rows: d.downtime, rowKey: 'name' }}
      >
        <HBarList items={d.downtime.map((x) => ({ ...x, color: x.id === 'pm' ? 'var(--c-muted)' : 'var(--c1)', title: x.id === 'pm' ? 'Planned, not a failure' : undefined }))} format="hours0" labelWidth="44%" />
      </Panel>

      <Panel
        title="Machine health"
        subtitle={attention ? `${attention} need attention, click a machine` : 'All machines within limits'}
        className="md:col-span-2 xl:col-span-7"
        est
        flow
        table={{
          columns: [
            { key: 'id', label: 'Machine' },
            { key: 'name', label: 'Name' },
            { key: 'health', label: 'Health', align: 'right', format: (v) => Math.round(v) },
            { key: 'util', label: 'Utilisation', align: 'right', format: (v) => pct(v, 0) },
            { key: 'vibration', label: 'Vibration (mm/s)', align: 'right', format: (v) => v.toFixed(1) },
            { key: 'statusText', label: 'Status' },
          ],
          rows: d.machines,
        }}
      >
        <MachineGrid machines={d.machines} />
      </Panel>

      <Panel title="Maintenance schedule" subtitle="Open work orders, soonest first" className="md:col-span-2 xl:col-span-5" est flow table={{ columns: woCols, rows: d.schedule }}>
        <DataTable columns={woCols} rows={d.schedule} onRowClick={(r) => openDrill({ type: 'content', content: machineDrill(d.machines.find((m) => m.id === r.machineId), core) })} />
      </Panel>
    </Bento>
  )
}
