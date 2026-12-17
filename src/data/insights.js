// Alerts and plain-language insights. Most read the ERP snapshot directly;
// the few that come from modelled plant data say so (`est: true`).

import { inr, num, pct } from '../lib/format'
import { buildMaintenance, buildWorkflow, customerGroups } from './builders'
import { MONTHS_LONG } from './core'
import { ERP, plantOf, scheduleLines } from './erp'

const sum = (a, f = (x) => x) => a.reduce((s, x) => s + f(x), 0)
const monthName = (i) => {
  const [y, m] = ERP.months[i].split('-').map(Number)
  return `${MONTHS_LONG[(m + 8) % 12]} ${y}`
}
const asOfText = () => new Date(`${ERP.meta.asOf}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

export function buildAlerts(core) {
  const alerts = []
  const last = core.erpMonths[core.erpMonths.length - 1]
  const lastName = last >= 0 ? monthName(last) : ''

  // Appliances schedule gap in the latest month of the period
  if (core.dept !== 'bosch' && last >= 0) {
    const lines = scheduleLines('appliances', last)
    const schedule = sum(lines, (l) => l.schedule)
    const actual = sum(lines, (l) => l.actual)
    const adh = schedule ? actual / schedule : 1
    if (adh < 0.9) {
      const gap = customerGroups('appliances', [last]).sort((a, b) => b.pending - a.pending)[0]
      alerts.push({
        id: 'schedule',
        tone: adh < 0.75 ? 'crit' : 'warn',
        module: 'dispatch',
        title: `Appliances schedules ${pct(adh, 0)} fulfilled in ${lastName}`,
        body: `${inr(schedule - actual)} not invoiced against ${inr(schedule)} scheduled. Largest gap: ${gap?.name} (${inr(gap?.pending)}).`,
        time: `ERP, ${lastName}`,
      })
    }
  }

  // The open month, as far as the ERP has it
  if (core.mtd) {
    const m = core.mtd
    const pace = m.revenue * (m.daysInMonth / m.through)
    alerts.push({
      id: 'mtd',
      tone: 'info',
      module: 'sales',
      title: `${m.label} so far: ${inr(m.revenue)} invoiced`,
      body: `${m.through} of ${m.daysInMonth} days, on pace for about ${inr(pace)}.${m.schedule ? ` ${pct(m.schedActual / m.schedule, 0)} of Appliances schedules invoiced.` : ''}`,
      time: `ERP, to ${asOfText()}`,
    })
  }

  // Purchases outrunning sales
  const t = core.total
  const p = core.prev
  if (t.revenue && p.revenue && t.purchaseToSales - p.purchaseToSales > 0.04) {
    alerts.push({
      id: 'purchases',
      tone: 'warn',
      module: 'purchase',
      title: `Material purchases at ${pct(t.purchaseToSales, 0)} of sales`,
      body: `Up from ${pct(p.purchaseToSales, 0)} in the same months last year. Check for stock build-up or price increases.`,
      time: `ERP, ${core.periodText}`,
    })
  }

  // Open breakdowns in the latest month with a register entry
  const bdIdx = [...core.erpMonths].reverse().find((i) => i >= 0 && plantOf(i).breakdowns)
  if (bdIdx != null) {
    const bd = plantOf(bdIdx).breakdowns
    if (bd.open > 0) {
      alerts.push({
        id: 'breakdowns',
        tone: bd.open >= 5 ? 'crit' : 'warn',
        module: 'maintenance',
        title: `${num(bd.open)} breakdown${bd.open === 1 ? '' : 's'} still open from ${monthName(bdIdx)}`,
        body: `${num(bd.raised)} raised and ${num(bd.closed)} closed that month, plant-wide.`,
        time: `ERP, ${monthName(bdIdx)}`,
      })
    }
  }

  // Customer complaints in the latest month
  if (last >= 0) {
    const cc = plantOf(last).customer
    if (cc && cc.total >= 5) {
      alerts.push({
        id: 'complaints',
        tone: 'warn',
        module: 'quality',
        title: `${num(cc.total)} customer complaints in ${lastName}`,
        body: 'Logged in the ERP, plant-wide. Closures are not being recorded against them.',
        time: `ERP, ${lastName}`,
      })
    }
  }

  // Modelled plant signals
  const wf = buildWorkflow(core)
  if (wf.bottleneck) {
    const b = wf.bottleneck
    alerts.push({
      id: 'bottleneck',
      tone: 'warn',
      module: 'production',
      title: `${b.name} is the likely bottleneck`,
      body: `About ${b.backlog.toFixed(1)} days of output waiting in the flow model.`,
      time: 'Modelled',
      est: true,
    })
  }
  const sick = [...buildMaintenance(core).machines].filter((m) => m.status === 'crit').sort((a, b) => a.health - b.health)[0]
  if (sick) {
    alerts.push({
      id: 'machine',
      tone: 'warn',
      module: 'maintenance',
      title: `${sick.name} health at ${Math.round(sick.health)}`,
      body: `Vibration ${sick.vibration.toFixed(1)} mm/s against a 4.5 mm/s limit.`,
      time: 'Modelled',
      est: true,
    })
  }
  return alerts
}

/** Short, specific, data-backed statements for the overview. */
export function buildInsights(core) {
  const { total, prev, byDept } = core
  const out = []
  const customers = customerGroups(core.dept, core.erpMonths, core.prevErpMonths)

  // 1. Schedules (Appliances)
  if (total.schedule) {
    const top = [...customerGroups('appliances', core.erpMonths)].sort((a, b) => b.pending - a.pending)[0]
    const adh = total.adherence
    out.push({
      id: 'schedule',
      tone: adh >= 0.9 ? 'good' : adh >= 0.75 ? 'warn' : 'crit',
      module: 'dispatch',
      title: `Appliances fulfilled ${pct(adh, 0)} of schedules`,
      body: `${inr(total.schedPending)} scheduled but not invoiced${top ? `, ${pct(top.pending / total.schedPending, 0)} of it for ${top.name}` : ''}.${prev.adherence != null ? ` Last year: ${pct(prev.adherence, 0)}.` : ''}`,
    })
  }

  // 2. Growth
  if (prev.revenue) {
    const g = total.revenue / prev.revenue - 1
    const active = byDept.filter((d) => d.active && d.prev.revenue)
    out.push({
      id: 'growth',
      tone: g >= 0 ? 'good' : 'warn',
      module: 'sales',
      title: `Sales ${g >= 0 ? 'up' : 'down'} ${pct(Math.abs(g))} on last year`,
      body:
        active.length > 1
          ? `${inr(total.revenue)} in total. ${active.map((d) => `${d.short} ${d.revenue >= d.prev.revenue ? '+' : '−'}${pct(Math.abs(d.revenue / d.prev.revenue - 1))}`).join(', ')}.`
          : `${inr(total.revenue)} against ${inr(prev.revenue)} in the same months last year.`,
    })
  }

  // 3. Concentration
  if (customers.length > 2) {
    const [a, b, c] = customers
    out.push({
      id: 'concentration',
      tone: a.share > 0.4 ? 'warn' : 'info',
      module: 'sales',
      title: `${a.name} is ${pct(a.share, 0)} of sales`,
      body: `With ${b.name} and ${c.name}, the top three customers take ${pct(a.share + b.share + c.share, 0)}.${a.isEstimated ? ' Bosch split estimated from schedules.' : ''}`,
    })
  }

  // 4. Purchases against sales
  if (total.revenue) {
    const up = prev.revenue ? total.purchaseToSales - prev.purchaseToSales : 0
    out.push({
      id: 'purchases',
      tone: up > 0.04 ? 'warn' : 'good',
      module: 'purchase',
      title: `Purchases at ${pct(total.purchaseToSales, 0)} of sales`,
      body: `${inr(total.procurement)} of material bought${prev.revenue ? `, against ${pct(prev.purchaseToSales, 0)} of sales last year` : ''}. Capital goods: ${inr(total.purchCapital)}.`,
    })
  }

  // 5. Breakdown register
  if (total.breakdowns != null) {
    const months = total.bdRecorded
    out.push({
      id: 'breakdowns',
      tone: total.bdClosure != null && total.bdClosure >= 0.95 ? 'good' : 'warn',
      module: 'maintenance',
      title: `${num(total.breakdowns)} breakdowns logged`,
      body: `About ${num(total.breakdowns / months, 1)} a month across ${months} month${months === 1 ? '' : 's'} on record, ${pct(total.bdClosure ?? 0, 0)} closed. ${num(total.bdOpen)} open in the latest month.`,
    })
  }
  return out.slice(0, 5)
}
