import { useMemo } from 'react'
import { useApp } from '../context/AppContext'
import { buildProduction } from '../data/builders'
import { num, pct } from '../lib/format'
import { Bento } from '../components/ui/Bento'
import { KpiStrip } from '../components/ui/KpiCard'
import { Panel } from '../components/ui/Panel'
import { Legend } from '../components/ui/Legend'
import { Delta } from '../components/ui/Delta'
import { TrendChart } from '../components/charts/TrendChart'
import { HBarList } from '../components/charts/HBarList'
import { Heatmap } from '../components/charts/Heatmap'
import { Ring } from '../components/charts/OeeRing'

export default function Production() {
  const { core } = useApp()
  const d = useMemo(() => buildProduction(core), [core])
  const o = d.oee
  const [lossName, lossValue] = [['availability', o.availability], ['performance', o.performance], ['quality', o.quality]].sort((a, b) => a[1] - b[1])[0]

  return (
    <Bento>
      <KpiStrip kpis={d.kpis} moduleTitle="Production" />

      <Panel
        title="Planned against actual output"
        subtitle="Units"
        className="md:col-span-2 xl:col-span-6"
        legend={<Legend items={[{ label: 'Planned', color: 'var(--c-muted)' }, { label: 'Actual', color: 'var(--c1)' }]} />}
        table={{
          columns: [
            { key: 'label', label: 'Period' },
            { key: 'planned', label: 'Planned', align: 'right', format: (v) => num(v) },
            { key: 'actual', label: 'Actual', align: 'right', format: (v) => num(v) },
            { key: 'att', label: 'Attainment', align: 'right', render: (r) => pct(r.actual / r.planned), sortValue: (r) => r.actual / r.planned },
          ],
          rows: d.trend,
          rowKey: 'label',
        }}
      >
        <TrendChart
          data={d.trend}
          format="num"
          barSize={18}
          series={[
            { key: 'planned', name: 'Planned', type: 'bar', color: 'var(--c-muted)' },
            { key: 'actual', name: 'Actual', type: 'bar', color: 'var(--c1)' },
          ]}
          footer={(r) => `${pct(r.actual / r.planned)} of plan`}
        />
      </Panel>

      <Panel
        title="OEE breakdown"
        subtitle="This period"
        className="xl:col-span-3"
        flow
        table={{
          columns: [
            { key: 'name', label: 'Factor' },
            { key: 'value', label: 'Value', align: 'right', format: (v) => pct(v) },
          ],
          rows: [
            { name: 'Availability', value: o.availability },
            { name: 'Performance', value: o.performance },
            { name: 'Quality', value: o.quality },
            { name: 'OEE', value: o.oee },
          ],
          rowKey: 'name',
        }}
      >
        {({ expanded }) => (
          <div className={expanded ? 'flex flex-col items-center gap-6 py-4 sm:flex-row' : 'flex h-full flex-col justify-center gap-3'}>
            <div className="flex items-center gap-4">
              <Ring value={o.oee} size={expanded ? 160 : 100} stroke={expanded ? 12 : 9} label="OEE" />
              <div className="space-y-1 text-[12px]">
                <Delta value={o.oee} prev={o.prev} format="pct" />
                <p className="max-w-[150px] leading-snug text-ink-3">Availability × performance × quality</p>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <HBarList
                spread={false}
                format="pct"
                max={1}
                target={0.9}
                targetLabel="Factor target, 90%"
                labelWidth="34%"
                items={[
                  { name: 'Availability', value: o.availability, color: 'var(--c1)' },
                  { name: 'Performance', value: o.performance, color: 'var(--c1)' },
                  { name: 'Quality', value: o.quality, color: 'var(--c1)' },
                ]}
              />
              <p className="mt-2 border-t border-line pt-2 text-[12px] leading-snug text-ink-2">
                Biggest loss is <span className="font-medium text-ink">{lossName}</span>, {((1 - lossValue) * 100).toFixed(1)} pts below perfect.
              </p>
            </div>
          </div>
        )}
      </Panel>

      <Panel
        title="OEE trend"
        className="xl:col-span-3"
        table={{ columns: [{ key: 'label', label: 'Period' }, { key: 'oee', label: 'OEE', align: 'right', format: (v) => pct(v) }], rows: d.trend, rowKey: 'label' }}
      >
        <TrendChart data={d.trend} format="pct" series={[{ key: 'oee', name: 'OEE', type: 'line', color: 'var(--c1)', dots: true }]} refLines={[{ y: 0.8, label: 'Plant target 80%' }]} yDomain={[0.65, 0.9]} />
      </Panel>

      <Panel
        title="Line utilisation"
        subtitle="Output ÷ capacity"
        className="xl:col-span-5"
        flow
        table={{
          columns: [
            { key: 'name', label: 'Line' },
            { key: 'value', label: 'Utilisation', align: 'right', format: (v) => pct(v) },
            { key: 'output', label: 'Output (units)', align: 'right', format: (v) => num(v) },
          ],
          rows: d.lines,
        }}
      >
        <HBarList
          items={d.lines.map((l) => ({ ...l, title: `${num(l.output)} units`, color: l.value > 0.92 ? 'var(--c3)' : 'var(--c1)' }))}
          format="pct"
          max={1}
          target={0.85}
          targetLabel="Planned load 85%, above 92% in orange"
          labelWidth="44%"
        />
      </Panel>

      <Panel title="Daily output by line" subtitle="Last 14 days, share of line capacity" className="md:col-span-2 xl:col-span-7" flow>
        <Heatmap rows={d.heat.rows} dates={d.heat.dates} />
      </Panel>
    </Bento>
  )
}
