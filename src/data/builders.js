// Module-level datasets derived from the core facts and the ERP snapshot.
// KPIs and panels that are modelled rather than read from the ERP carry
// `est: true` so the interface can mark them.

import { seeded } from '../lib/random'
import {
  DEPTS, DEPT_BY_ID, PURCHASE_TYPES, SUPPLY_CATEGORIES, SUPPLIERS, LINES, MACHINES,
  DOWNTIME_REASONS, DEFECTS, INSTRUMENTS, MATERIALS, TRANSPORT_MODES,
} from './catalog'
import { MONTHS, MONTHS_LONG, TODAY, buildCore, monthYear } from './core'
import { CUSTOMER_ACCOUNTS, ERP, FAMILIES, FAMILY_BY_ID, ITEMS, LAST_CLOSED, salesOf, salesWeeksOf, scheduleLines } from './erp'

const sum = (arr, f = (x) => x) => arr.reduce((s, x) => s + f(x), 0)
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const divsOf = (dept) => (dept === 'all' ? DEPTS.map((d) => d.id) : [dept])

/** Generic KPI with value, comparison, sparkline, trend and division split. */
export function makeKpi(core, def) {
  const { total, prev, series, prevSeries, byDept } = core
  const get = def.get
  return {
    good: 'up',
    ...def,
    value: def.value !== undefined ? def.value : get(total),
    prev: def.prevValue !== undefined ? def.prevValue : get ? get(prev) : null,
    spark: def.spark ?? series.map(get),
    trend:
      def.trend ??
      series.map((s, i) => ({ label: s.label, long: s.long, value: get(s), prev: prevSeries[i] ? get(prevSeries[i]) : null })),
    breakdown: def.breakdown !== undefined ? def.breakdown : byDept.map((d) => ({ id: d.id, name: d.name, value: get(d), prev: get(d.prev), active: d.active })),
  }
}

const activeDepts = (core) => core.byDept.filter((d) => d.active)
const calLabel = (i) => {
  const [y, m] = ERP.months[i].split('-').map(Number)
  const fyM = (m + 8) % 12
  return { label: MONTHS[fyM], long: `${MONTHS_LONG[fyM]} ${y}`, short: `${MONTHS[fyM]} ${String(y).slice(2)}` }
}

// ------------------------------------------------------------ ERP sales mix

const mixCache = new Map()

/**
 * Customer and item mix for a set of snapshot months. Appliances uses the
 * invoiced value on each schedule line; Bosch schedules carry no invoiced
 * value, so Bosch sales are allocated by each month's schedule mix (estimated).
 */
export function salesMix(dept, idxs) {
  const key = `${dept}|${idxs.join(',')}`
  if (mixCache.has(key)) return mixCache.get(key)
  const accounts = new Map()
  const items = new Map()
  const bump = (map, k, v, extra) => {
    const row = map.get(k) || { value: 0, schedule: 0, actual: 0, pending: 0, estimated: 0, divs: new Set() }
    row.value += v
    row.schedule += extra.schedule || 0
    row.actual += extra.actual || 0
    row.pending += extra.pending || 0
    if (extra.estimated) row.estimated += v
    row.divs.add(extra.div)
    map.set(k, row)
  }
  for (const div of divsOf(dept)) {
    for (const i of idxs) {
      if (i < 0) continue
      const lines = scheduleLines(div, i)
      if (div === 'appliances') {
        for (const l of lines) {
          const x = { schedule: l.schedule, actual: l.actual, pending: l.pending, div }
          bump(accounts, l.c, l.actual, x)
          bump(items, l.it, l.actual, x)
        }
      } else {
        const sched = sum(lines, (l) => l.schedule)
        const sales = salesOf(div, i).revenue
        for (const l of lines) {
          const v = sched ? (sales * l.schedule) / sched : 0
          const x = { estimated: true, div }
          bump(accounts, l.c, v, x)
          bump(items, l.it, v, x)
        }
      }
    }
  }
  const total = sum([...accounts.values()], (a) => a.value)
  const out = { accounts, items, total }
  mixCache.set(key, out)
  return out
}

/** Customer groups (ZF CV Systems, John Deere…) with their ERP accounts. */
export function customerGroups(dept, idxs, prevIdxs) {
  const cur = salesMix(dept, idxs)
  const prev = prevIdxs ? salesMix(dept, prevIdxs) : null
  const prevByGroup = new Map()
  if (prev) for (const [c, a] of prev.accounts) prevByGroup.set(CUSTOMER_ACCOUNTS[c].group, (prevByGroup.get(CUSTOMER_ACCOUNTS[c].group) || 0) + a.value)
  const groups = new Map()
  for (const [c, a] of cur.accounts) {
    const acct = CUSTOMER_ACCOUNTS[c]
    const g = groups.get(acct.group) || { id: acct.group, name: acct.group, industry: acct.industry, value: 0, schedule: 0, actual: 0, pending: 0, estimated: 0, exportValue: 0, divs: new Set(), accounts: [] }
    g.value += a.value
    g.schedule += a.schedule
    g.actual += a.actual
    g.pending += a.pending
    g.estimated += a.estimated
    if (acct.export) g.exportValue += a.value
    a.divs.forEach((d) => g.divs.add(d))
    g.accounts.push({ ...acct, idx: c, value: a.value, schedule: a.schedule, actual: a.actual, pending: a.pending, estimated: a.estimated > 0 })
    groups.set(acct.group, g)
  }
  return [...groups.values()]
    .map((g) => {
      const p = prevByGroup.get(g.name) ?? 0
      return {
        ...g,
        divNames: [...g.divs].map((d) => DEPT_BY_ID[d].short).join(', '),
        prev: p,
        growth: p ? g.value / p - 1 : null,
        share: cur.total ? g.value / cur.total : 0,
        adherence: g.schedule ? g.actual / g.schedule : null,
        market: g.exportValue >= g.value * 0.98 ? 'Export' : g.exportValue > 0 ? 'Domestic & export' : 'Domestic',
        isEstimated: g.estimated > g.value * 0.5,
        accounts: g.accounts.sort((a, b) => b.value - a.value),
      }
    })
    .filter((g) => g.value > 0 || g.schedule > 0)
    .sort((a, b) => b.value - a.value)
}

/** Product families with their top items. */
export function familyRows(dept, idxs, prevIdxs) {
  const cur = salesMix(dept, idxs)
  const prev = prevIdxs ? salesMix(dept, prevIdxs) : null
  const fam = new Map(FAMILIES.map((f) => [f.id, { ...f, value: 0, prev: 0, estimated: 0, items: [] }]))
  for (const [it, a] of cur.items) {
    const item = ITEMS[it]
    const f = fam.get(item.family)
    f.value += a.value
    f.estimated += a.estimated
    f.items.push({ name: item.name, div: item.div, value: a.value, schedule: a.schedule, actual: a.actual, pending: a.pending, estimated: a.estimated > 0 })
  }
  if (prev) for (const [it, a] of prev.items) fam.get(ITEMS[it].family).prev += a.value
  return [...fam.values()]
    .map((f) => ({
      ...f,
      growth: f.prev ? f.value / f.prev - 1 : null,
      share: cur.total ? f.value / cur.total : 0,
      isEstimated: f.estimated > f.value * 0.5,
      items: f.items.sort((a, b) => b.value - a.value),
    }))
    .filter((f) => f.value > 0)
    .sort((a, b) => b.value - a.value)
}

/** Monthly Appliances schedule against invoiced value. One month expands to the six months ending there. */
export function scheduleTrend(core) {
  let idxs = core.erpMonths.filter((i) => i >= 0)
  if (core.weekly) {
    const end = idxs[0]
    idxs = Array.from({ length: 6 }, (_, k) => end - 5 + k).filter((i) => i >= 0)
  }
  return idxs.map((i) => {
    const lines = scheduleLines('appliances', i)
    const schedule = sum(lines, (l) => l.schedule)
    const actual = sum(lines, (l) => l.actual)
    const pending = sum(lines, (l) => l.pending)
    const cal = calLabel(i)
    return { ...cal, label: core.weekly ? cal.short : cal.label, idx: i, schedule, actual, pending, adherence: schedule ? actual / schedule : null, selected: core.erpMonths.includes(i) }
  })
}

/** Sales per division for each point of the current series (weeks or months). */
export function divisionSeries(core, idxs = core.erpMonths, weekly = core.weekly) {
  if (weekly) {
    const i = idxs[0]
    const weeks = i >= 0 ? salesWeeksOf('appliances', i).length : 4
    return Array.from({ length: weeks }, (_, w) => Object.fromEntries(DEPTS.map((d) => [d.id, i >= 0 ? salesWeeksOf(d.id, i)[w]?.revenue ?? 0 : 0])))
  }
  return idxs.map((i) => Object.fromEntries(DEPTS.map((d) => [d.id, i >= 0 ? salesOf(d.id, i).revenue : 0])))
}

const monthMix = (core, i) => salesMix(core.dept, [i])

/** Bosch schedules are not matched to invoices, so schedule KPIs have no Bosch value. */
const BOSCH_UNTRACKED = { value: null, prevValue: null, spark: [], trend: [], missing: 'Not tracked for Bosch' }

/** Schedule adherence KPI (Appliances). One-month views trend over the six months ending there. */
function adherenceDef(core, extra = {}) {
  const def = {
    id: 'adherence',
    label: 'Schedule adherence',
    get: (x) => x.adherence,
    format: 'pct',
    note:
      core.dept === 'bosch'
        ? 'Not available for Bosch: its schedules are not matched to invoices in the ERP.'
        : 'Appliances: invoiced value ÷ customer schedule value. Bosch schedules are not matched to invoices in the ERP.',
    breakdown: core.byDept.filter((d) => d.adherence != null).map((d) => ({ id: d.id, name: d.name, value: d.adherence, prev: d.prev.adherence, active: d.active })),
    ...(core.dept === 'bosch' ? BOSCH_UNTRACKED : {}),
    ...extra,
  }
  if (core.weekly && core.dept !== 'bosch') {
    const sched = scheduleTrend(core)
    def.spark = sched.map((s) => s.adherence)
    def.trend = sched.map((s) => ({ label: s.label, long: s.long, value: s.adherence }))
  }
  return def
}

// ------------------------------------------------------------ workflow

export const STAGES = [
  { id: 'inward', name: 'Raw material inward', short: 'Inward', dwell: 0.4, owner: 'Stores' },
  { id: 'iqc', name: 'Incoming quality', short: 'IQC', dwell: 0.7, owner: 'Quality' },
  { id: 'production', name: 'Production', short: 'Production', dwell: 1.2, owner: 'Production' },
  { id: 'assembly', name: 'Assembly', short: 'Assembly', dwell: 0.9, owner: 'Production' },
  { id: 'testing', name: 'Testing & calibration', short: 'Testing', dwell: 1.1, owner: 'Test lab' },
  { id: 'fqc', name: 'Final quality', short: 'Final QC', dwell: 0.4, owner: 'Quality' },
  { id: 'fg', name: 'Finished goods', short: 'FG store', dwell: 3.2, owner: 'Stores' },
  { id: 'dispatch', name: 'Dispatch', short: 'Dispatch', dwell: 0.6, owner: 'Logistics' },
]

export function buildWorkflow(core) {
  const acc = STAGES.map((s) => ({ ...s, qty: 0, plan: 0, queue: 0, rejected: 0 }))
  const days = Math.max(1, core.days)
  for (const d of activeDepts(core)) {
    if (!d.unitsSold) continue
    const cfg = DEPT_BY_ID[d.id]
    const rej = {
      inward: 0,
      iqc: d.iqcRate,
      production: d.ipRate * 0.55,
      assembly: d.ipRate * 0.45,
      testing: (1 - d.calPassRate) * 0.22,
      fqc: d.finalRate,
      fg: 0,
      dispatch: 0,
    }
    // hold = share of a month's flow sitting in front of the stage (a stock, not a flow)
    const hold = { inward: 0.012, ...cfg.hold, dispatch: 0 }
    const keepAll = STAGES.slice(1, 7).reduce((p, s) => p * (1 - rej[s.id]) * (1 - hold[s.id] * 0.9), 1)
    const q0 = (d.unitsSold * 1.025) / keepAll
    let up = q0
    let planKeep = 1
    STAGES.forEach((s, i) => {
      const r = rej[s.id]
      const queue = (up / days) * 34 * hold[s.id]
      // throughput falls short of plan where work piles up in front of a stage
      const drag = 1 - hold[s.id] * 0.9
      const qty = s.id === 'dispatch' ? d.unitsSold : i === 0 ? q0 : up * (1 - r) * drag
      planKeep *= 1 - r
      acc[i].qty += qty
      acc[i].plan += (q0 * planKeep) / d.attainment
      acc[i].queue += queue
      acc[i].rejected += up * r
      up = qty
    })
  }
  const stages = acc.map((s) => {
    const perDay = s.qty / days
    const backlog = perDay ? s.queue / perDay : 0
    return { ...s, completion: s.plan ? Math.min(1, s.qty / s.plan) : 0, perDay, backlog, dwellDays: s.dwell + backlog * 0.6 }
  })
  const candidates = stages.slice(1, 7)
  const worst = candidates.reduce((a, b) => (b.backlog > a.backlog ? b : a))
  stages.forEach((s) => {
    s.bottleneck = s.id === worst.id && worst.backlog > 0.6
    s.status = s.bottleneck ? 'crit' : s.backlog > 0.8 ? 'warn' : 'good'
  })
  const yieldPct = stages[0].qty ? stages[6].qty / stages[0].qty : 0
  return { stages, bottleneck: stages.find((s) => s.bottleneck), yieldPct, totalWip: sum(stages.slice(1, 7), (s) => s.queue) }
}

// ------------------------------------------------------------ sales

export function buildSales(core) {
  const { total, series, prevSeries } = core
  const idxs = core.erpMonths
  const customers = customerGroups(core.dept, idxs, core.prevErpMonths)
  const families = familyRows(core.dept, idxs, core.prevErpMonths)
  const mix = salesMix(core.dept, idxs)
  const prevMix = salesMix(core.dept, core.prevErpMonths)
  const exportOf = (m) => sum([...m.accounts.entries()], ([c, a]) => (CUSTOMER_ACCOUNTS[c].export ? a.value : 0))
  const exportValue = exportOf(mix)
  const exportShare = mix.total ? exportValue / mix.total : 0
  const sched = scheduleTrend(core)

  const bySplit = divisionSeries(core)
  const prevSplit = divisionSeries(core, core.prevErpMonths)
  const trend = series.map((s, i) => ({
    label: s.label,
    long: s.long,
    revenue: s.revenue,
    ...Object.fromEntries(DEPTS.map((d) => [d.id, core.dept === 'all' || core.dept === d.id ? bySplit[i]?.[d.id] ?? 0 : 0])),
    lastYear: prevSeries[i]?.revenue ?? null,
    lastYearDivs: prevSplit[i],
  }))

  const industries = [...customers.reduce((m, c) => m.set(c.industry, (m.get(c.industry) || 0) + c.value), new Map())]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => (a.name === 'Others' ? 1 : b.name === 'Others' ? -1 : b.value - a.value))

  const types = [
    { name: 'Regular', value: total.salesRegular },
    { name: 'Letter of credit', value: total.salesLc },
    { name: 'Others', value: total.salesOthers },
  ]

  const top = customers[0]
  const monthIdx = core.weekly ? [] : idxs
  const exportTrend = monthIdx.map((i, k) => {
    const m = monthMix(core, i)
    const p = core.prevErpMonths[k] >= 0 ? monthMix(core, core.prevErpMonths[k]) : null
    return { ...calLabel(i), value: exportOf(m), prev: p ? exportOf(p) : null }
  })
  const topTrend = monthIdx.map((i) => {
    const m = monthMix(core, i)
    const g = top ? sum(top.accounts, (a) => m.accounts.get(a.idx)?.value ?? 0) : 0
    return { ...calLabel(i), value: m.total ? g / m.total : 0 }
  })
  return {
    kpis: [
      makeKpi(core, { id: 'revenue', label: 'Sales', get: (x) => x.revenue, format: 'inr', note: 'Invoiced value before GST, from the ERP sales register' }),
      makeKpi(core, { id: 'invoice', label: 'Invoice value', get: (x) => x.invoiceValue, format: 'inr', note: 'Sales including CGST, SGST and IGST' }),
      makeKpi(core, adherenceDef(core)),
      makeKpi(core, {
        id: 'pending',
        label: 'Unfulfilled schedules',
        get: (x) => x.schedPending,
        format: 'inr',
        good: 'down',
        note: 'Appliances schedule value not invoiced in the month it was due',
        breakdown: core.byDept.filter((d) => d.id === 'appliances').map((d) => ({ id: d.id, name: d.name, value: d.schedPending, prev: d.prev.schedPending, active: d.active })),
        ...(core.dept === 'bosch' ? BOSCH_UNTRACKED : {}),
      }),
      makeKpi(core, {
        id: 'export',
        label: 'Export sales',
        get: null,
        value: exportValue,
        prevValue: exportOf(prevMix) || null,
        format: 'inr',
        note: `${(exportShare * 100).toFixed(1)}% of sales, to customer entities outside India`,
        spark: core.weekly ? [] : exportTrend.map((t) => t.value),
        trend: core.weekly ? [{ label: calLabel(idxs[0]).label, long: calLabel(idxs[0]).long, value: exportValue }] : exportTrend,
        breakdown: DEPTS.map((d) => ({ id: d.id, name: d.name, value: exportOf(salesMix(d.id, idxs)), active: core.dept === 'all' || core.dept === d.id })),
      }),
      makeKpi(core, {
        id: 'top-share',
        label: top ? `${top.name} share` : 'Largest customer share',
        get: null,
        value: top ? top.share : 0,
        prevValue: null,
        format: 'pct',
        good: 'neutral',
        note: top ? `${top.name}: share of sales in the period` : undefined,
        spark: topTrend.map((t) => t.value),
        trend: core.weekly ? [{ label: calLabel(idxs[0]).label, long: calLabel(idxs[0]).long, value: top?.share ?? 0 }] : topTrend,
        breakdown: customers.slice(0, 6).map((c) => ({ id: c.id, name: c.name, value: c.share })),
        breakdownTitle: 'Largest customers',
      }),
    ],
    trend,
    sched,
    customers,
    families,
    industries,
    types,
    exportValue,
    exportShare,
    mtd: core.mtd,
  }
}

// ------------------------------------------------------------ purchase

export function buildPurchase(core) {
  const { total, series, prevSeries } = core
  const r = seeded(`purchase|${core.key}`)
  const typeKey = { intra: 'purchIntra', inter: 'purchInter', imports: 'purchImport', jobWork: 'purchJobWork', consumables: 'purchConsumables' }
  const spendTrend = series.map((s) => ({ label: s.label, long: s.long, ...Object.fromEntries(PURCHASE_TYPES.map((t) => [t.id, s[typeKey[t.id]]])) }))
  const typeTotals = PURCHASE_TYPES.map((t) => ({ ...t, value: total[typeKey[t.id]], prev: core.prev[typeKey[t.id]] }))
  const vsSales = series.map((s, i) => ({ label: s.label, long: s.long, purchases: s.procurement, sales: s.revenue, ratio: s.revenue ? s.procurement / s.revenue : null, lastYear: prevSeries[i]?.revenue ? prevSeries[i].procurement / prevSeries[i].revenue : null }))

  const suppliers = SUPPLIERS.map((s) => {
    const spend = total.procurement * s.share * r.jitter(0.08)
    const otd = Math.min(0.995, s.otd * r.jitter(0.025))
    const ppm = s.ppm * r.jitter(0.18)
    const lead = s.lead * r.jitter(0.08)
    const score = otd * 55 + Math.max(0, 1 - ppm / 2000) * 30 + Math.max(0, 1 - lead / 60) * 15
    const rating = score >= 82 ? 'A' : score >= 74 ? 'B' : 'C'
    return {
      ...s,
      categoryName: SUPPLY_CATEGORIES.find((c) => c.id === s.category).name,
      spend,
      otd,
      ppm,
      lead,
      score,
      rating,
      openPOs: Math.max(1, Math.round(total.openPOs * s.share * r.jitter(0.2))),
      status: rating === 'A' ? 'good' : rating === 'B' ? 'warn' : 'crit',
    }
  }).sort((a, b) => b.spend - a.spend)

  const open = total.openPOs
  const poStatus = [
    { name: 'Awaiting approval', share: 0.14 },
    { name: 'Approved, not sent', share: 0.09 },
    { name: 'With supplier', share: 0.44 },
    { name: 'Partially received', share: 0.21 },
    { name: 'Past due date', share: 0.12 },
  ].map((s) => ({
    name: s.name,
    value: Math.round(open * s.share * r.jitter(0.12)),
    amount: total.pendingPOValue * s.share * r.jitter(0.12),
    tone: s.name === 'Past due date' ? 'crit' : undefined,
  }))

  return {
    kpis: [
      makeKpi(core, { id: 'procurement', label: 'Material purchases', get: (x) => x.procurement, format: 'inr', good: 'neutral', note: 'Domestic, imported and consumable purchases from the ERP, excluding capital goods and job work' }),
      makeKpi(core, { id: 'ratio', label: 'Purchases to sales', get: (x) => x.purchaseToSales, format: 'pct', good: 'down', note: 'Material purchases ÷ sales. Above the consumption rate means stock is building.' }),
      makeKpi(core, { id: 'imports', label: 'Imports', get: (x) => x.purchImport, format: 'inr', good: 'neutral' }),
      makeKpi(core, { id: 'jobwork', label: 'Job work', get: (x) => x.purchJobWork, format: 'inr', good: 'neutral', note: 'Work sent to outside processors (labour bills)' }),
      makeKpi(core, { id: 'capital', label: 'Capital purchases', get: (x) => x.purchCapital, format: 'inr', good: 'neutral', note: 'Machinery, tooling and other capital goods' }),
      makeKpi(core, { id: 'supplier-otd', label: 'Supplier on-time', get: (x) => x.supplierOtd, format: 'pct', note: 'Receipts delivered on or before the PO date', est: true }),
    ],
    spendTrend,
    typeTotals,
    vsSales,
    suppliers,
    poStatus,
  }
}

// ------------------------------------------------------------ inventory

export function buildInventory(core) {
  const { total, series } = core
  const r = seeded(`inventory|${core.key}`)
  const trend = series.map((s) => ({ label: s.label, long: s.long, rm: s.rm, wip: s.wip, fg: s.fg }))
  const ageing = [
    { name: '0–30 d', share: 0.47 },
    { name: '31–60 d', share: 0.23 },
    { name: '61–90 d', share: 0.13 },
    { name: '91–180 d', share: 0.1 },
    { name: '> 180 d', share: 0.07 },
  ].map((b) => ({ name: b.name, w: b.share * r.jitter(0.1) }))
    .map((b, _, all) => ({ name: b.name, value: (total.inventory * b.w) / all.reduce((s, x) => s + x.w, 0) }))

  const coverage = SUPPLY_CATEGORIES.map((c, i) => ({ name: c.name, value: [24, 31, 36, 44, 29][i] * r.jitter(0.14) }))

  const shortages = MATERIALS.filter((m) => core.dept === 'all' || m.dept === core.dept)
    .map((m) => {
      const cover = r.range(1.6, 26)
      const daily = m.daily * r.jitter(0.1)
      const onHand = daily * cover
      const openQty = daily * r.range(12, 30)
      const eta = addDays(TODAY, Math.round(r.range(2, 18)))
      const status = cover < 5 ? 'crit' : cover < 10 ? 'warn' : 'good'
      return { ...m, deptName: DEPT_BY_ID[m.dept].short, daily, onHand, cover, openQty, eta, status, value: onHand * m.cost, supplierName: SUPPLIERS.find((s) => s.id === m.supplier).name }
    })
    .sort((a, b) => a.cover - b.cover)

  // One critical shortage and two materials running low
  const story = [3.4, r.range(6.2, 8.4), r.range(8.6, 9.7)]
  story.forEach((cover, i) => {
    const m = shortages[i]
    if (!m || m.cover <= cover) return
    m.cover = cover
    m.onHand = m.daily * cover
    m.value = m.onHand * m.cost
    m.status = cover < 5 ? 'crit' : 'warn'
  })
  shortages.sort((a, b) => a.cover - b.cover)

  const byDept = core.byDept.map((d) => ({ name: d.short, id: d.id, rm: d.rm, wip: d.wip, fg: d.fg, active: d.active }))
  const shortageCount = shortages.filter((s) => s.status !== 'good').length
  const rs = seeded(`short-spark|${core.key}`)

  return {
    kpis: [
      makeKpi(core, { id: 'inventory', label: 'Inventory value', get: (x) => x.inventory, format: 'inr', good: 'down', note: 'Raw material, work in progress and finished goods at period end' }),
      makeKpi(core, { id: 'rm', label: 'Raw materials', get: (x) => x.rm, format: 'inr', good: 'down', note: 'Follows the ERP material purchases' }),
      makeKpi(core, { id: 'wip', label: 'Work in progress', get: (x) => x.wip, format: 'inr', good: 'down' }),
      makeKpi(core, { id: 'fg', label: 'Finished goods', get: (x) => x.fg, format: 'inr', good: 'down' }),
      makeKpi(core, { id: 'turns', label: 'Inventory turns', get: (x) => x.turns, format: 'x', note: 'Annualised cost of goods sold ÷ average inventory' }),
      makeKpi(core, {
        id: 'shortages',
        label: 'Items below cover',
        get: null,
        value: shortageCount,
        prevValue: shortageCount + 2,
        format: 'num',
        good: 'down',
        note: 'Materials with less than 10 days of stock cover',
        spark: series.map(() => Math.round(shortageCount + rs.range(0, 4))),
        trend: series.map((s) => ({ label: s.label, long: s.long, value: Math.round(shortageCount + rs.range(0, 4)) })),
        breakdown: core.byDept.map((d) => ({ id: d.id, name: d.name, value: shortages.filter((m) => m.dept === d.id && m.status !== 'good').length, active: d.active })),
      }),
    ],
    trend,
    ageing,
    coverage,
    shortages,
    byDept,
  }
}

// ------------------------------------------------------------ production

export function buildProduction(core) {
  const { series } = core
  const r = seeded(`production|${core.key}`)
  const trend = series.map((s) => ({ label: s.label, long: s.long, planned: s.plannedUnits, actual: s.actualUnits, oee: s.oee, availability: s.availability, performance: s.performance, quality: s.quality }))

  const lines = LINES.filter((l) => core.dept === 'all' || l.dept === core.dept).map((l) => {
    const d = core.byDept.find((x) => x.id === l.dept)
    let util = d.utilisation * r.jitter(0.07)
    if (l.id === 'L1') util = Math.min(0.985, util * 1.16)
    if (l.id === 'L7') util = Math.min(0.97, util * 1.12)
    return { ...l, value: Math.min(0.99, util), output: l.cap * util * core.days * 0.86 }
  }).sort((a, b) => b.value - a.value)

  // Daily output heatmap: last 14 calendar days of the period, % of line capacity
  const end = periodEnd(core)
  const dates = Array.from({ length: 14 }, (_, i) => addDays(end, i - 13))
  const heat = lines.map((l) => ({
    id: l.id,
    name: l.name,
    cells: dates.map((dt) => {
      const sunday = dt.getDay() === 0
      const v = sunday ? (l.id === 'L1' ? r.range(0.35, 0.55) : r.range(0, 0.12)) : Math.min(1.02, l.value * r.jitter(0.12))
      return { date: dt, value: v, units: Math.round(l.cap * v) }
    }),
  }))

  const t = core.total
  return {
    kpis: [
      makeKpi(core, { id: 'units', label: 'Units produced', get: (x) => x.actualUnits, format: 'num', note: 'Modelled from invoiced sales at an average unit price per division' }),
      makeKpi(core, { id: 'attainment', label: 'Plan attainment', get: (x) => x.attainment, format: 'pct', note: 'Actual output ÷ planned output' }),
      makeKpi(core, { id: 'oee', label: 'OEE', get: (x) => x.oee, format: 'pct', note: 'Availability × performance × quality' }),
      makeKpi(core, { id: 'utilisation', label: 'Capacity utilisation', get: (x) => x.utilisation, format: 'pct' }),
      makeKpi(core, { id: 'fpy', label: 'First pass yield', get: (x) => x.fpy, format: 'pct', note: 'Units passing every stage without rework or rejection' }),
      makeKpi(core, { id: 'cycle', label: 'Average cycle time', get: (x) => x.cycleTime, format: 'min', good: 'down' }),
    ],
    trend,
    oee: { oee: t.oee, availability: t.availability, performance: t.performance, quality: t.quality, prev: core.prev.oee },
    lines,
    heat: { rows: heat, dates },
  }
}

function periodEnd(core) {
  const m = core.months[core.months.length - 1]
  const y = monthYear(core.fy, m)
  const calMonth = (m + 3) % 12
  return new Date(y, calMonth + 1, 0)
}

// ------------------------------------------------------------ quality

export function buildQuality(core) {
  const { total, series, prevSeries } = core
  const r = seeded(`quality|${core.key}`)
  const trend = series.map((s) => ({ label: s.label, long: s.long, iqc: s.iqcRate, inprocess: s.ipRate, final: s.finalRate }))
  const complaints = series.map((s, i) => ({
    label: s.label,
    long: s.long,
    customer: s.customerComplaints,
    supplier: s.supplierComplaints,
    lastYear: prevSeries[i]?.customerComplaints ?? null,
  }))

  const totalRejects = total.ipRejected + total.finalRejected + (total.calibrations - total.calPass) * 0.22
  let cum = 0
  const defects = DEFECTS.map((d) => ({ ...d, value: Math.round(totalRejects * d.share * r.jitter(0.1)) })).sort((a, b) => b.value - a.value)
  const dsum = sum(defects, (d) => d.value) || 1
  defects.forEach((d) => {
    cum += d.value
    d.cum = cum / dsum
    d.share = d.value / dsum
  })

  const calibration = INSTRUMENTS.filter((i) => core.dept === 'all' || i.dept === core.dept)
    .map((ins, idx) => {
      const left = Math.round(r.range(-6, 75)) - (idx === 2 ? 40 : 0)
      const due = addDays(TODAY, left)
      const last = addDays(due, -ins.interval)
      const status = left < 0 ? 'crit' : left <= 14 ? 'warn' : 'good'
      return { ...ins, deptName: DEPT_BY_ID[ins.dept].short, due, last, left, status, cert: `MX-CAL-${2600 + idx * 37}`, lab: idx % 3 === 0 ? 'NABL partner lab' : 'In-house metrology' }
    })
    .sort((a, b) => a.left - b.left)
  if (calibration.length && calibration[0].left >= 0) {
    const c = calibration[0]
    c.left = -3
    c.due = addDays(TODAY, -3)
    c.last = addDays(c.due, -c.interval)
    c.status = 'crit'
  }

  const plant = { breakdown: null }
  return {
    kpis: [
      makeKpi(core, { id: 'cust-complaints', label: 'Customer complaints', get: (x) => x.customerComplaints, format: 'num', good: 'down', note: 'Logged in the ERP, plant-wide. Closures are not recorded in the ERP.', ...plant }),
      makeKpi(core, { id: 'sup-complaints', label: 'Supplier complaints', get: (x) => x.supplierComplaints, format: 'num', good: 'down', note: 'Raised against suppliers in the ERP, plant-wide. Register kept from March 2026.', ...plant }),
      makeKpi(core, { id: 'sup-open', label: 'Supplier complaints open', get: (x) => x.supplierOpen, format: 'num', good: 'down', note: 'Not closed in the latest month with entries', spark: series.map((s) => s.supplierOpen), ...plant }),
      makeKpi(core, { id: 'fpy', label: 'First pass yield', get: (x) => x.fpy, format: 'pct', est: true }),
      makeKpi(core, { id: 'rejection', label: 'Rejection rate', get: (x) => x.rejection, format: 'pct2', good: 'down', note: 'In-process and final rejections ÷ units produced', est: true }),
      makeKpi(core, { id: 'calpass', label: 'Test pass rate', get: (x) => x.calPassRate, format: 'pct', note: 'Units passing end-of-line test at the first attempt', est: true }),
    ],
    trend,
    complaints,
    defects,
    calibration,
  }
}

// ------------------------------------------------------------ maintenance

export function buildMaintenance(core) {
  const { total, series, prevSeries } = core
  const r = seeded(`maint|${core.key}`)
  const machines = MACHINES.filter((m) => core.dept === 'all' || m.dept === core.dept).map((m, i) => {
    const health = Math.max(42, Math.min(99, m.base * r.jitter(0.05)))
    const planned = m.id === 'ENV-01'
    const status = planned ? 'idle' : health < 65 ? 'crit' : health < 80 ? 'warn' : 'good'
    const util = planned ? 0 : r.range(0.62, 0.94)
    return {
      ...m,
      deptName: DEPT_BY_ID[m.dept].short,
      health,
      status,
      statusText: planned ? 'Planned maintenance' : status === 'crit' ? 'Needs attention' : status === 'warn' ? 'Watch' : 'Running',
      util,
      temp: r.range(34, 58) + (status === 'crit' ? 9 : 0),
      vibration: r.range(1.2, 3.1) + (status === 'crit' ? 2.4 : status === 'warn' ? 0.9 : 0),
      runHrs: Math.round(r.range(380, 610) * (core.months.length || 1)),
      nextPm: addDays(TODAY, Math.round(r.range(1, 30))),
      lastFailure: addDays(TODAY, -Math.round(r.range(3, 60))),
      idx: i,
    }
  })

  const downtime = DOWNTIME_REASONS.map((d) => ({ name: d.name, id: d.id, value: total.downtimeHrs * d.share * r.jitter(0.12) })).sort((a, b) => b.value - a.value)

  const register = series.map((s, i) => ({
    label: s.label,
    long: s.long,
    raised: s.breakdowns,
    closed: s.bdClosedN,
    open: s.bdOpenN,
    lastYear: prevSeries[i]?.breakdowns ?? null,
  }))
  const recorded = register.filter((x) => x.raised != null).length

  const tasks = ['Tensioner and nozzle check', 'Wire guide replacement', 'Mould temperature controller service', 'Platen parallelism check', 'Laser optics alignment', 'Fixture and probe verification', 'Crimp height audit', 'Chamber sensor calibration', 'Pneumatic cylinder overhaul', 'Press-fit force verification', 'Electrode dressing', 'Harness tester self-check']
  const techs = ['R. Kulkarni', 'S. Iyer', 'A. Deshmukh', 'M. Khan', 'P. Nair', 'V. Patil']
  const schedule = machines
    .map((m) => ({
      id: `WO-${4100 + m.idx * 13}`,
      machine: m.name,
      machineId: m.id,
      task: tasks[MACHINES.findIndex((x) => x.id === m.id) % tasks.length],
      type: m.status === 'crit' ? 'Breakdown' : r.next() > 0.7 ? 'Calibration' : 'Preventive',
      due: m.status === 'crit' ? TODAY : m.nextPm,
      tech: techs[m.idx % techs.length],
      status: m.status === 'crit' ? 'crit' : m.status === 'warn' ? 'warn' : 'good',
    }))
    .sort((a, b) => a.due - b.due)

  const plant = { breakdown: null }
  return {
    kpis: [
      makeKpi(core, { id: 'breakdowns', label: 'Breakdowns logged', get: (x) => x.breakdowns, format: 'num', good: 'down', note: 'Breakdown register in the ERP, plant-wide', ...plant }),
      makeKpi(core, { id: 'bd-closed', label: 'Breakdowns closed', get: (x) => x.bdClosedN, format: 'num', note: 'Closed in the period, including ones raised earlier', ...plant }),
      makeKpi(core, { id: 'bd-closure', label: 'Closure rate', get: (x) => x.bdClosure, format: 'pct', note: 'Closed ÷ raised in the period. Above 100% means the backlog is shrinking.', ...plant }),
      makeKpi(core, { id: 'bd-open', label: 'Open breakdowns', get: (x) => x.bdOpenN, format: 'num', good: 'down', note: 'Still open in the latest month with entries', ...plant }),
      makeKpi(core, { id: 'availability', label: 'Machine availability', get: (x) => x.availability, format: 'pct', est: true }),
      makeKpi(core, { id: 'mttr', label: 'Mean time to repair', get: (x) => x.mttr, format: 'hours', good: 'down', est: true }),
    ],
    machines,
    downtime,
    register,
    recorded,
    schedule,
  }
}

// ------------------------------------------------------------ finance

export function buildFinance(core) {
  const { total, series } = core
  const r = seeded(`finance|${core.key}`)
  const trend = series.map((s) => ({ label: s.label, long: s.long, revenue: s.revenue, expenses: s.cogs + s.opex, ebitda: s.ebitda }))

  const expenses = [
    { name: 'Materials', value: total.materialCost },
    { name: 'Direct labour & job work', value: total.labourCost },
    { name: 'Manufacturing overhead', value: total.mfgOverhead },
    { name: 'Staff salaries', value: total.empCost },
    { name: 'Administration', value: total.adminCost },
    { name: 'Power & fuel', value: total.energyCost },
    { name: 'Freight & logistics', value: total.logisticsCost },
    { name: 'Selling & marketing', value: total.sellingCost },
    { name: 'Research & development', value: total.rndCost },
  ].sort((a, b) => b.value - a.value)

  const bridge = [
    { name: 'Revenue', value: total.revenue, kind: 'total' },
    { name: 'Materials', value: -total.materialCost, kind: 'step' },
    { name: 'Conversion', value: -(total.labourCost + total.mfgOverhead), kind: 'step', long: 'Labour, job work and manufacturing overhead' },
    { name: 'Opex', value: -total.opex, kind: 'step', long: 'Operating expenses' },
    { name: 'EBITDA', value: total.ebitda, kind: 'total' },
  ]

  const receivablesAgeing = [
    { name: '0–30 d', share: 0.4 },
    { name: '31–60 d', share: 0.3 },
    { name: '61–90 d', share: 0.19 },
    { name: '> 90 d', share: 0.11 },
  ].map((b) => ({ name: b.name, w: b.share * r.jitter(0.1) }))
    .map((b, _, all) => ({ name: b.name, value: (total.receivables * b.w) / all.reduce((s, x) => s + x.w, 0) }))

  // Real customers, modelled balances: receivables follow each customer's share of sales.
  const customers = customerGroups(core.dept, core.erpMonths)
  const outstanding = customers.slice(0, 8).map((c) => {
    const bal = total.receivables * c.share * r.range(0.85, 1.25)
    const overdue = bal * r.range(0.08, 0.42)
    const days = Math.round(r.range(38, 92))
    return { ...c, outstanding: bal, overdue, days, status: days > 75 ? 'crit' : days > 60 ? 'warn' : 'good' }
  }).sort((a, b) => b.overdue - a.overdue)

  return {
    kpis: [
      makeKpi(core, { id: 'revenue', label: 'Revenue', get: (x) => x.revenue, format: 'inr', note: 'ERP sales before GST' }),
      makeKpi(core, { id: 'gst', label: 'GST billed', get: (x) => x.gst, format: 'inr', good: 'neutral', note: 'CGST, SGST and IGST on sales invoices' }),
      makeKpi(core, { id: 'expenses', label: 'Total expenses', get: (x) => x.cogs + x.opex, format: 'inr', good: 'down', note: 'Cost of goods sold plus operating expenses', est: true }),
      makeKpi(core, { id: 'gm', label: 'Gross margin', get: (x) => x.gmPct, format: 'pct', est: true }),
      makeKpi(core, { id: 'ebitda', label: 'EBITDA', get: (x) => x.ebitda, format: 'inr', est: true }),
      makeKpi(core, { id: 'receivables', label: 'Receivables', get: (x) => x.receivables, format: 'inr', good: 'down', note: 'Outstanding customer invoices at period end', est: true }),
    ],
    trend,
    expenses,
    bridge,
    receivablesAgeing,
    outstanding,
    dso: total.dso,
  }
}

// ------------------------------------------------------------ dispatch

export function buildDispatch(core) {
  const { total, series } = core
  const r = seeded(`dispatch|${core.key}`)
  const split = divisionSeries(core)
  const trend = series.map((s, i) => ({ label: s.label, long: s.long, ...Object.fromEntries(DEPTS.map((d) => [d.id, core.dept === 'all' || core.dept === d.id ? split[i]?.[d.id] ?? 0 : 0])), total: s.revenue }))

  const hasAppliances = core.dept !== 'bosch'
  const fulfilment = hasAppliances
    ? customerGroups('appliances', core.erpMonths)
        .filter((c) => c.schedule > 0)
        .slice(0, 8)
        .map((c) => ({ id: c.id, name: c.name, value: c.adherence, schedule: c.schedule, actual: c.actual, pending: c.pending }))
    : []

  // Open schedule lines for the last month in the period (Appliances)
  const lastIdx = core.erpMonths[core.erpMonths.length - 1]
  const pendingLines = hasAppliances && lastIdx >= 0
    ? scheduleLines('appliances', lastIdx)
        .filter((l) => l.pending > 0)
        .map((l) => {
          const fill = l.schedule ? l.actual / l.schedule : 0
          return {
            id: `${l.c}-${l.it}`,
            customer: CUSTOMER_ACCOUNTS[l.c].name,
            group: CUSTOMER_ACCOUNTS[l.c].group,
            code: CUSTOMER_ACCOUNTS[l.c].code,
            item: ITEMS[l.it].name,
            family: FAMILY_BY_ID[ITEMS[l.it].family]?.name,
            schedule: l.schedule,
            actual: l.actual,
            pending: l.pending,
            fill,
            tone: fill < 0.5 ? 'crit' : fill < 0.9 ? 'warn' : 'good',
          }
        })
        .sort((a, b) => b.pending - a.pending)
    : []
  const lastMonth = lastIdx >= 0 ? calLabel(lastIdx).long : ''

  const open = total.pendingDispatch
  const pipeline = [
    { name: 'Schedule received', value: open * 1.0 },
    { name: 'Material allocated', value: open * 0.82 },
    { name: 'Picked & packed', value: open * 0.61 },
    { name: 'Invoiced', value: open * 0.48 },
    { name: 'In transit', value: open * 0.36 },
  ].map((s) => ({ ...s, value: Math.round(s.value * r.jitter(0.04)) }))

  const modes = TRANSPORT_MODES.map((m) => ({ name: m.name, value: Math.min(0.995, m.otd * r.jitter(0.015)), share: m.share, cost: total.freight * m.share * r.jitter(0.1) }))

  return {
    kpis: [
      makeKpi(core, { id: 'dispatched', label: 'Dispatched value', get: (x) => x.revenue, format: 'inr', note: 'Invoiced (dispatched) value before GST, from the ERP' }),
      makeKpi(core, adherenceDef(core, { id: 'fulfilment', label: 'Schedule fulfilment' })),
      makeKpi(core, {
        id: 'unfulfilled',
        label: 'Unfulfilled schedules',
        get: (x) => x.schedPending,
        format: 'inr',
        good: 'down',
        note: 'Appliances schedule value not invoiced in its month',
        breakdown: core.byDept.filter((d) => d.id === 'appliances').map((d) => ({ id: d.id, name: d.name, value: d.schedPending, prev: d.prev.schedPending, active: d.active })),
        ...(core.dept === 'bosch' ? BOSCH_UNTRACKED : {}),
      }),
      makeKpi(core, { id: 'otif', label: 'On time in full', get: (x) => x.otifPct, format: 'pct', note: 'Shipments delivered on the promised date with every line complete', est: true }),
      makeKpi(core, { id: 'lead', label: 'Order to dispatch', get: (x) => x.dispatchLead, format: 'days', good: 'down', est: true }),
      makeKpi(core, { id: 'freight', label: 'Freight cost', get: (x) => x.freightPct, format: 'pct2', good: 'down', note: 'Outbound freight as a share of sales', est: true }),
    ],
    trend,
    fulfilment,
    pendingLines,
    lastMonth,
    pipeline,
    modes,
  }
}

// ------------------------------------------------------------ overview

export function buildOverview(core) {
  const { series, prevSeries } = core
  const split = divisionSeries(core)
  const trend = series.map((s, i) => ({
    label: s.label,
    long: s.long,
    revenue: s.revenue,
    ...Object.fromEntries(DEPTS.map((d) => [d.id, core.dept === 'all' || core.dept === d.id ? split[i]?.[d.id] ?? 0 : 0])),
    lastYear: prevSeries[i]?.revenue ?? null,
  }))
  const divisions = core.byDept.map((d) => ({
    id: d.id,
    name: d.name,
    short: d.short,
    blurb: DEPT_BY_ID[d.id].blurb,
    revenue: d.revenue,
    growth: d.prev.revenue ? d.revenue / d.prev.revenue - 1 : null,
    gm: d.gmPct,
    adherence: d.adherence,
    oee: d.oee,
    purchaseToSales: d.purchaseToSales,
    active: d.active,
    spark: buildCore({ fy: core.fy.id, period: core.period, dept: d.id }).series.map((x) => x.revenue),
  }))
  const plant = { breakdown: null }
  return {
    kpis: [
      makeKpi(core, { id: 'revenue', label: 'Sales', get: (x) => x.revenue, format: 'inr', note: 'Invoiced value before GST, from the ERP' }),
      makeKpi(core, adherenceDef(core)),
      makeKpi(core, { id: 'purchases', label: 'Material purchases', get: (x) => x.procurement, format: 'inr', good: 'neutral', note: 'ERP purchases excluding capital goods and job work' }),
      makeKpi(core, { id: 'breakdowns', label: 'Breakdowns', get: (x) => x.breakdowns, format: 'num', good: 'down', note: 'ERP breakdown register, plant-wide', ...plant }),
      makeKpi(core, { id: 'gm', label: 'Gross margin', get: (x) => x.gmPct, format: 'pct', est: true }),
      makeKpi(core, { id: 'oee', label: 'OEE', get: (x) => x.oee, format: 'pct', note: 'Overall equipment effectiveness', est: true }),
    ],
    trend,
    divisions,
  }
}

export { DEPTS, LAST_CLOSED }
