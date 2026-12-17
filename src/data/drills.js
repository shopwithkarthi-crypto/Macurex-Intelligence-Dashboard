// Drill-down payloads for the analytics drawer. Each returns the same schema:
// { kicker, title, subtitle, headline, stats, trend, breakdown, table, notes }

import { seeded } from '../lib/random'
import { fmt, inr, num, pct } from '../lib/format'
import { DEPTS, DEPT_BY_ID, DOWNTIME_REASONS } from './catalog'
import { buildCore, deptMonthRows, TODAY } from './core'
import { buildWorkflow, familyRows, salesMix } from './builders'
import { CUSTOMER_ACCOUNTS, ERP, FAMILY_BY_ID, ITEMS, scheduleLines } from './erp'
import { MONTHS, MONTHS_LONG } from './core'

const sum = (a, f = (x) => x) => a.reduce((s, x) => s + f(x), 0)
const clip = (v) => (v.length > 38 ? `${v.slice(0, 37)}…` : v)
const dShort = (d) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

const thisYear = (core) => core.fy.label.replace('FY ', 'FY')
const lastYear = (core) => core.prevFy.label.replace('FY ', 'FY')

const calLabel = (i) => {
  const [y, m] = ERP.months[i].split('-').map(Number)
  const p = (m + 8) % 12
  return { label: MONTHS[p], long: `${MONTHS_LONG[p]} ${y}`, short: `${MONTHS[p]} ${String(y).slice(2)}` }
}

/** Snapshot months to chart in a drill: the period's months, or six months of context for a single month. */
const contextMonths = (core) => {
  const idxs = core.erpMonths.filter((i) => i >= 0)
  if (!core.weekly) return idxs
  return Array.from({ length: 6 }, (_, k) => idxs[0] - 5 + k).filter((i) => i >= 0)
}

const ESTIMATE_NOTE = {
  tone: 'info',
  text: 'Bosch figures are estimated: the ERP holds Bosch schedules but not invoiced value per customer, so Bosch sales are split by each month’s schedule mix.',
}

export function kpiDrill(kpi, moduleTitle, core) {
  const f = fmt[kpi.format] || fmt.num
  const ratio = ['pct', 'pct2', 'x', 'days', 'hours', 'min', 'ppm'].includes(kpi.format)
  const valid = kpi.trend.filter((t) => Number.isFinite(t.value))
  const peak = valid.reduce((a, b) => (b.value > a.value ? b : a), valid[0])
  const low = valid.reduce((a, b) => (b.value < a.value ? b : a), valid[0])
  const hasPrev = kpi.trend.some((t) => t.prev != null)
  const show = (v) => (v == null || !Number.isFinite(v) ? '–' : f(v))
  const items = (kpi.breakdown || []).filter((b) => Number.isFinite(b.value))
  return {
    kicker: moduleTitle,
    title: kpi.label,
    subtitle: `${kpi.breakdown === null ? 'Plant-wide' : core.deptName}, ${core.periodText}`,
    headline: { value: show(kpi.value), prev: kpi.prev, raw: kpi.value, format: kpi.format, good: kpi.good, note: kpi.note },
    stats: [
      { label: 'This period', value: show(kpi.value) },
      { label: 'Same period last year', value: show(kpi.prev) },
      { label: kpi.good === 'down' ? 'Highest (worst)' : 'Best period', value: peak ? f(peak.value) : '–', sub: peak?.label },
      { label: kpi.good === 'down' ? 'Lowest (best)' : 'Weakest period', value: low ? f(low.value) : '–', sub: low?.label },
    ],
    notes: [
      ...(kpi.est ? [{ tone: 'info', text: 'Modelled from ERP sales and purchases. The ERP does not record this measure.' }] : []),
      ...(kpi.trend.some((t) => t.value == null) && !kpi.est ? [{ tone: 'info', text: 'Gaps are months when the register was not kept in the ERP.' }] : []),
    ],
    trend: valid.length
      ? {
          title: core.weekly && kpi.trend.length <= 5 && kpi.trend[0]?.label?.startsWith('Wk') ? 'Week by week' : 'Month by month',
          data: kpi.trend,
          format: kpi.format,
          series: [
            { key: 'value', name: thisYear(core), type: ratio ? 'area' : 'bar', color: 'var(--c1)' },
            ...(hasPrev ? [{ key: 'prev', name: lastYear(core), type: 'line', color: 'var(--ink-3)', width: 1.5 }] : []),
          ],
        }
      : null,
    breakdown: items.length > 1 ? { title: kpi.breakdownTitle || 'By division', format: kpi.format, items: items.map((b) => ({ ...b, dim: b.active === false })) } : null,
    table: {
      title: 'Period detail',
      columns: [
        { key: 'label', label: 'Period' },
        { key: 'value', label: thisYear(core), align: 'right', format: show },
        ...(hasPrev
          ? [
              { key: 'prev', label: lastYear(core), align: 'right', format: show },
              {
                key: 'chg',
                label: 'Change',
                align: 'right',
                sortValue: (r) => (r.prev && r.value != null ? r.value / r.prev - 1 : 0),
                render: (r) => (r.prev && r.value != null ? (ratio && kpi.format.startsWith('pct') ? `${((r.value - r.prev) * 100).toFixed(1)} pts` : pct(r.value / r.prev - 1)) : '–'),
              },
            ]
          : []),
      ],
      rows: kpi.trend.map((t) => ({ ...t, id: t.label })),
    },
  }
}

export function periodDrill(index, core) {
  const s = core.series[index]
  const p = core.prevSeries[index]
  if (!s) return null
  const m = core.weekly ? core.months[0] : core.months[index]
  const depts = deptMonthRows(core.fy.id, m).filter((d) => core.dept === 'all' || d.id === core.dept)
  const month = depts.reduce((a, d) => ({ schedule: a.schedule + d.schedule, actual: a.actual + d.schedActual }), { schedule: 0, actual: 0 })
  const adh = month.schedule ? month.actual / month.schedule : null
  return {
    kicker: core.weekly ? 'Week' : 'Month',
    title: s.long || s.label,
    subtitle: core.deptName,
    headline: { value: inr(s.revenue), prev: p?.revenue, raw: s.revenue, format: 'inr', good: 'up', note: 'Sales before GST, from the ERP' },
    stats: [
      { label: core.weekly ? 'Schedule adherence, whole month' : 'Schedule adherence', value: adh == null ? 'Not tracked' : pct(adh), sub: adh == null ? undefined : 'Appliances', tone: adh == null ? undefined : adh >= 0.9 ? 'good' : adh >= 0.75 ? 'warn' : 'crit' },
      { label: 'Invoice value incl. GST', value: inr(s.invoiceValue) },
      { label: 'Material purchases', value: inr(s.procurement), sub: s.revenue ? `${pct(s.procurement / s.revenue, 0)} of sales` : undefined },
      { label: 'Breakdowns logged', value: s.breakdowns == null ? 'Not recorded' : num(s.breakdowns), sub: 'Plant-wide' },
      { label: 'EBITDA (modelled)', value: inr(s.ebitda), sub: pct(s.ebitdaPct) },
      { label: 'OEE (modelled)', value: pct(s.oee) },
    ],
    breakdown: {
      title: core.weekly ? 'Sales by division, whole month' : 'Sales by division',
      format: 'inr',
      items: depts.map((d) => ({ id: d.id, name: d.name, value: d.revenue })).sort((a, b) => b.value - a.value),
    },
    table: {
      title: 'Division snapshot',
      columns: [
        { key: 'short', label: 'Division' },
        { key: 'revenue', label: 'Sales', align: 'right', format: (v) => inr(v) },
        { key: 'adherence', label: 'Schedule', align: 'right', format: (v) => (v == null ? '–' : pct(v)) },
        { key: 'procurement', label: 'Purchases', align: 'right', format: (v) => inr(v) },
        { key: 'gmPct', label: 'Margin (est.)', align: 'right', format: (v) => pct(v) },
      ],
      rows: depts,
    },
  }
}

/** Schedule lines of one customer group over the given months. */
function groupLines(group, dept, idxs) {
  const divs = dept === 'all' ? DEPTS.map((d) => d.id) : [dept]
  const items = new Map()
  const accounts = new Map()
  for (const div of divs) {
    for (const i of idxs) {
      if (i < 0) continue
      const lines = scheduleLines(div, i)
      const sched = sum(lines, (l) => l.schedule)
      const sales = div === 'bosch' ? ERP.sales.bosch[i].slice(0, 3).reduce((a, b) => a + b, 0) : 0
      for (const l of lines) {
        if (CUSTOMER_ACCOUNTS[l.c].group !== group) continue
        const value = div === 'appliances' ? l.actual : sched ? (sales * l.schedule) / sched : 0
        const it = items.get(l.it) || { name: ITEMS[l.it].name, family: ITEMS[l.it].family, value: 0, schedule: 0, actual: 0 }
        it.value += value
        if (div === 'appliances') {
          it.schedule += l.schedule
          it.actual += l.actual
        }
        items.set(l.it, it)
        const a = accounts.get(l.c) || { ...CUSTOMER_ACCOUNTS[l.c], value: 0, schedule: 0, actual: 0, div }
        a.value += value
        if (div === 'appliances') {
          a.schedule += l.schedule
          a.actual += l.actual
        }
        accounts.set(l.c, a)
      }
    }
  }
  return { items: [...items.values()].sort((a, b) => b.value - a.value), accounts: [...accounts.values()].sort((a, b) => b.value - a.value) }
}

export function customerDrill(c, core) {
  const months = contextMonths(core)
  const trend = months.map((i) => {
    const g = groupLines(c.name, core.dept, [i])
    return { ...calLabel(i), label: core.weekly ? calLabel(i).short : calLabel(i).label, value: sum(g.accounts, (a) => a.value), schedule: sum(g.accounts, (a) => a.schedule) || null }
  })
  const detail = groupLines(c.name, core.dept, core.erpMonths)
  const byFamily = [...detail.items.reduce((m, it) => m.set(it.family, (m.get(it.family) || 0) + it.value), new Map())]
    .map(([id, value]) => ({ id, name: FAMILY_BY_ID[id]?.name ?? id, value }))
    .sort((a, b) => b.value - a.value)
  const hasSchedule = c.schedule > 0
  return {
    kicker: `Customer, ${c.industry.toLowerCase()}`,
    title: c.name,
    subtitle: `${c.market}, ${c.divNames} division${c.divs.size > 1 ? 's' : ''}, ${core.periodText}`,
    headline: { value: inr(c.value), prev: c.prev || null, raw: c.value, format: 'inr', good: 'up', note: 'Invoiced value before GST' },
    stats: [
      { label: 'Share of sales', value: pct(c.share) },
      { label: 'Schedule adherence', value: hasSchedule ? pct(c.adherence) : 'Not tracked', sub: hasSchedule ? 'Appliances' : undefined, tone: hasSchedule ? (c.adherence >= 0.9 ? 'good' : c.adherence >= 0.75 ? 'warn' : 'crit') : undefined },
      { label: 'Unfulfilled schedules', value: hasSchedule ? inr(c.pending) : '–' },
      { label: 'ERP accounts', value: num(c.accounts.length) },
    ],
    trend: {
      title: hasSchedule ? 'Invoiced against schedule' : 'Sales',
      data: trend,
      format: 'inr',
      series: [
        { key: 'value', name: 'Invoiced', type: 'bar', color: 'var(--c1)' },
        ...(hasSchedule ? [{ key: 'schedule', name: 'Schedule', type: 'line', color: 'var(--ink-2)', dashed: true, width: 1.5 }] : []),
      ],
    },
    breakdown: byFamily.length > 1 ? { title: 'By product family', format: 'inr', items: byFamily } : null,
    table: {
      title: 'Top items',
      columns: [
        { key: 'name', label: 'Item', format: clip },
        { key: 'value', label: 'Invoiced', align: 'right', format: (v) => inr(v) },
        { key: 'fill', label: 'Of schedule', align: 'right', render: (r) => (r.schedule ? pct(r.actual / r.schedule, 0) : '–'), sortValue: (r) => (r.schedule ? r.actual / r.schedule : -1) },
      ],
      rows: detail.items.slice(0, 12).map((it, k) => ({ ...it, id: `${k}-${it.name}` })),
    },
    notes: [
      ...(c.accounts.length > 1 ? [{ tone: 'info', text: `Billed through ${c.accounts.length} ERP accounts: ${c.accounts.slice(0, 4).map((a) => a.code).join(', ')}${c.accounts.length > 4 ? '…' : ''}.` }] : []),
      ...(c.estimated > 0 ? [ESTIMATE_NOTE] : []),
    ],
  }
}

export function familyDrill(f, core) {
  const months = contextMonths(core)
  const trend = months.map((i) => {
    const mix = salesMix(core.dept, [i])
    let value = 0
    for (const [it, a] of mix.items) if (ITEMS[it].family === f.id) value += a.value
    return { ...calLabel(i), label: core.weekly ? calLabel(i).short : calLabel(i).label, value }
  })
  const buyers = new Map()
  const cur = salesMix(core.dept, core.erpMonths)
  for (const div of core.dept === 'all' ? DEPTS.map((d) => d.id) : [core.dept]) {
    for (const i of core.erpMonths) {
      if (i < 0) continue
      const lines = scheduleLines(div, i)
      const sched = sum(lines, (l) => l.schedule)
      const sales = div === 'bosch' ? ERP.sales.bosch[i].slice(0, 3).reduce((a, b) => a + b, 0) : 0
      for (const l of lines) {
        if (ITEMS[l.it].family !== f.id) continue
        const v = div === 'appliances' ? l.actual : sched ? (sales * l.schedule) / sched : 0
        const g = CUSTOMER_ACCOUNTS[l.c].group
        buyers.set(g, (buyers.get(g) || 0) + v)
      }
    }
  }
  const top = [...buyers].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  return {
    kicker: 'Product family',
    title: f.name,
    subtitle: `${core.deptName}, ${core.periodText}`,
    headline: { value: inr(f.value), prev: f.prev || null, raw: f.value, format: 'inr', good: 'up' },
    stats: [
      { label: 'Share of sales', value: pct(cur.total ? f.value / cur.total : 0) },
      { label: 'Growth on last year', value: f.growth == null ? '–' : pct(f.growth), tone: f.growth == null ? undefined : f.growth >= 0 ? 'good' : 'crit' },
      { label: 'Items invoiced', value: num(f.items.filter((it) => it.value > 0).length) },
      { label: 'Largest buyer', value: top[0]?.name ?? '–' },
    ],
    trend: { title: 'Sales', data: trend, format: 'inr', series: [{ key: 'value', name: 'Sales', type: 'bar', color: 'var(--c1)' }] },
    breakdown: top.length > 1 ? { title: 'Largest buyers', format: 'inr', items: top.slice(0, 6) } : null,
    table: {
      title: 'Items',
      columns: [
        { key: 'name', label: 'Item', format: clip },
        { key: 'div', label: 'Division', className: 'text-ink-2', format: (v) => DEPT_BY_ID[v]?.short ?? v },
        { key: 'value', label: 'Sales', align: 'right', format: (v) => inr(v) },
      ],
      rows: f.items.slice(0, 14).map((it, k) => ({ ...it, id: `${k}-${it.name}` })),
    },
    notes: f.estimated > 0 ? [ESTIMATE_NOTE] : [],
  }
}

export function divisionDrill(d, core) {
  const dc = buildCore({ fy: core.fy.id, period: core.period, dept: d.id })
  const fams = familyRows(d.id, dc.erpMonths)
  const adh = dc.total.adherence
  return {
    kicker: 'Division',
    title: DEPT_BY_ID[d.id].name,
    subtitle: `${DEPT_BY_ID[d.id].blurb}. ${core.periodText}.`,
    headline: { value: inr(dc.total.revenue), prev: dc.prev.revenue, raw: dc.total.revenue, format: 'inr', good: 'up', note: 'Sales before GST, from the ERP' },
    stats: [
      { label: 'Schedule adherence', value: adh == null ? 'Not tracked' : pct(adh), tone: adh == null ? undefined : adh >= 0.9 ? 'good' : adh >= 0.75 ? 'warn' : 'crit' },
      { label: 'Material purchases', value: inr(dc.total.procurement), sub: `${pct(dc.total.purchaseToSales, 0)} of sales` },
      { label: 'Gross margin (modelled)', value: pct(dc.total.gmPct) },
      { label: 'OEE (modelled)', value: pct(dc.total.oee) },
    ],
    trend: {
      title: 'Sales against last year',
      data: dc.series.map((s, i) => ({ label: s.label, long: s.long, revenue: s.revenue, lastYear: dc.prevSeries[i]?.revenue })),
      format: 'inr',
      series: [
        { key: 'revenue', name: thisYear(core), type: 'bar', color: 'var(--c1)' },
        { key: 'lastYear', name: lastYear(core), type: 'line', color: 'var(--ink-3)', width: 1.5 },
      ],
    },
    breakdown: { title: 'Sales by product family', format: 'inr', items: fams.slice(0, 8).map((f) => ({ id: f.id, name: f.name, value: f.value })) },
    notes: d.id === 'bosch' ? [ESTIMATE_NOTE] : [],
  }
}

const STAGE_CAUSES = {
  iqc: ['Copper wire lots held for enamel adhesion checks', 'Two inspectors on leave this week'],
  production: ['Coil winder CW-4 running below rated speed', 'Changeovers between ABS coil variants on line A'],
  assembly: ['Solenoid switch line 2 running a single shift', 'Connector housings arriving in part lots'],
  testing: ['End-of-line tester EOL-3 health at 57, running at reduced cycle', 'Coil resistance retests after the winding changeover', 'Second shift covers only one of two test benches'],
  fqc: ['Final inspection sampling raised after a customer complaint'],
  fg: ['Export lots for ZF Poland waiting for consolidated shipment'],
}

export function stageDrill(stage, core) {
  const perDept = DEPTS.filter((d) => core.dept === 'all' || d.id === core.dept).map((d) => {
    const dc = buildCore({ fy: core.fy.id, period: core.period, dept: d.id })
    const s = buildWorkflow(dc).stages.find((x) => x.id === stage.id)
    return { id: d.id, name: d.name, value: s.queue }
  })
  const r = seeded(`st|${stage.id}|${core.key}`)
  const n = core.series.length || 1
  const avgUnits = core.total.actualUnits / n || 1
  const trend = core.series.map((s) => ({ label: s.label, long: s.long, value: (stage.qty / n) * (s.actualUnits / avgUnits) * r.jitter(0.03) }))
  return {
    kicker: 'Manufacturing workflow, modelled',
    title: stage.name,
    subtitle: `${core.deptName}, ${core.periodText}`,
    stats: [
      { label: 'Units processed', value: num(stage.qty) },
      { label: 'Completion against plan', value: pct(stage.completion), tone: stage.completion > 0.9 ? 'good' : 'warn' },
      { label: 'Waiting in queue', value: num(stage.queue), tone: stage.status },
      { label: 'Average dwell time', value: `${stage.dwellDays.toFixed(1)} days` },
    ],
    trend: { title: 'Throughput', data: trend, format: 'num', series: [{ key: 'value', name: 'Units', type: 'bar', color: 'var(--c2)' }] },
    breakdown: perDept.length > 1 ? { title: 'Queue by division', format: 'num', items: perDept.sort((a, b) => b.value - a.value) } : null,
    notes: [
      ...(stage.bottleneck
        ? [{ tone: 'crit', text: `Bottleneck: ${stage.backlog.toFixed(1)} days of output waiting. Downstream stages are running below plan.` }]
        : [{ tone: stage.status, text: `${stage.backlog.toFixed(1)} days of output in queue, owned by ${stage.owner.toLowerCase()}.` }]),
      ...(STAGE_CAUSES[stage.id] || []).map((t) => ({ tone: 'info', text: t })),
      { tone: 'info', text: 'Units are modelled from ERP sales value; the ERP has no shop-floor records.' },
    ],
  }
}

export function supplierDrill(s, core) {
  const r = seeded(`sp|${s.id}|${core.key}`)
  const trend = core.series.map((x) => ({ label: x.label, long: x.long, value: (s.spend / core.series.length) * r.jitter(0.15) }))
  const pos = Array.from({ length: Math.min(6, s.openPOs) }, (_, i) => {
    const late = r.next() < 1 - s.otd + 0.05
    const due = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() + Math.round(r.range(-6, 20)))
    return { id: `PO-26-${3300 + i * 17 + Math.floor(r.next() * 9)}`, value: (s.spend / 12) * r.range(0.3, 1.1), due, status: due < TODAY || late ? 'Late' : 'On track' }
  })
  return {
    kicker: `Supplier, ${s.categoryName}`,
    title: s.name,
    subtitle: `${s.city}. Illustrative supplier: the ERP snapshot has no supplier-level data.`,
    headline: { value: inr(s.spend), note: 'Modelled share of ERP material purchases' },
    stats: [
      { label: 'On-time delivery', value: pct(s.otd), tone: s.otd >= 0.93 ? 'good' : s.otd >= 0.88 ? 'warn' : 'crit' },
      { label: 'Quality', value: `${num(s.ppm)} ppm`, tone: s.ppm < 600 ? 'good' : 'warn' },
      { label: 'Average lead time', value: `${Math.round(s.lead)} days` },
      { label: 'Rating', value: s.rating, tone: s.status },
    ],
    trend: { title: 'Spend', data: trend, format: 'inr', series: [{ key: 'value', name: 'Spend', type: 'bar', color: 'var(--c1)' }] },
    table: {
      title: 'Open purchase orders',
      columns: [
        { key: 'id', label: 'PO' },
        { key: 'value', label: 'Value', align: 'right', format: (v) => inr(v) },
        { key: 'due', label: 'Due', align: 'right', format: (v) => dShort(v), sortValue: (r) => r.due.getTime() },
        { key: 'status', label: 'Status', align: 'right' },
      ],
      rows: pos,
    },
  }
}

export function machineDrill(m) {
  const r = seeded(`mc|${m.id}`)
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const drift = m.status === 'crit' ? (11 - i) * 2.2 : m.status === 'warn' ? (11 - i) * 0.9 : 0
    return { label: `W${i + 1}`, long: `Week ${i + 1} of 12`, value: Math.min(99, m.health + drift * r.range(0.8, 1.2) + r.range(-2, 2)) }
  })
  const reasons = DOWNTIME_REASONS.map((d) => ({ name: d.name, value: d.share * m.runHrs * 0.06 * r.jitter(0.5) })).sort((a, b) => b.value - a.value).slice(0, 5)
  const action =
    m.status === 'crit'
      ? 'Stop for inspection within this shift. Vibration trend suggests bearing wear.'
      : m.status === 'warn'
        ? 'Bring the next preventive maintenance forward and monitor vibration daily.'
        : m.status === 'idle'
          ? 'Planned maintenance in progress. Returns to service after verification.'
          : 'Operating within limits. No action needed.'
  return {
    kicker: `Machine ${m.id}, ${m.deptName}`,
    title: m.name,
    subtitle: `${m.statusText}. Modelled condition data.`,
    headline: { value: `${Math.round(m.health)} / 100`, note: 'Health score from vibration, temperature and fault history' },
    stats: [
      { label: 'Utilisation', value: pct(m.util, 0) },
      { label: 'Vibration', value: `${m.vibration.toFixed(1)} mm/s`, tone: m.vibration > 4.5 ? 'crit' : m.vibration > 3.5 ? 'warn' : 'good' },
      { label: 'Temperature', value: `${m.temp.toFixed(0)} °C` },
      { label: 'Next maintenance', value: dShort(m.nextPm) },
    ],
    trend: {
      title: 'Health score, last 12 weeks',
      data: weeks,
      format: 'dec1',
      series: [{ key: 'value', name: 'Health', type: 'area', color: m.status === 'crit' ? 'var(--crit-mark)' : 'var(--c1)' }],
      refLines: [{ y: 65, label: 'Alert at 65' }],
      yDomain: [30, 100],
    },
    breakdown: { title: 'Downtime by reason, hours', format: 'hours', items: reasons },
    notes: [{ tone: m.status === 'good' ? 'good' : m.status === 'idle' ? 'info' : m.status, text: action }],
  }
}

export function materialDrill(m, core) {
  const r = seeded(`mt|${m.id}|${core.key}`)
  const etaDays = Math.max(1, Math.round((m.eta - TODAY) / 86400000))
  const safety = m.daily * 7
  let stock = m.onHand
  const proj = Array.from({ length: 21 }, (_, i) => {
    if (i === etaDays) stock += m.openQty
    const row = { label: `D${i}`, long: dShort(new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() + i)), value: Math.max(0, stock) }
    stock -= m.daily * r.jitter(0.08)
    return row
  })
  const stockout = proj.find((p) => p.value <= 0)
  return {
    kicker: `Material ${m.id}, modelled`,
    title: m.name,
    subtitle: `${m.deptName}, supplied by ${m.supplierName}`,
    headline: { value: `${m.cover.toFixed(1)} days of cover`, note: `${num(m.onHand)} ${m.unit} on hand, worth ${inr(m.value)}` },
    stats: [
      { label: 'Daily consumption', value: `${num(m.daily)} ${m.unit}` },
      { label: 'Open order quantity', value: `${num(m.openQty)} ${m.unit}` },
      { label: 'Next receipt', value: dShort(m.eta) },
      { label: 'Status', value: m.status === 'crit' ? 'Critical' : m.status === 'warn' ? 'Low' : 'Healthy', tone: m.status },
    ],
    trend: {
      title: 'Projected stock, next 21 days',
      data: proj,
      format: 'num',
      series: [{ key: 'value', name: `Stock (${m.unit})`, type: 'area', color: 'var(--c1)' }],
      refLines: [{ y: safety, label: 'Safety stock' }],
    },
    notes: [
      stockout
        ? { tone: 'crit', text: `Stock runs out on ${stockout.long} unless the receipt is expedited.` }
        : { tone: 'good', text: 'Stock stays positive through the planned receipt.' },
    ],
  }
}
