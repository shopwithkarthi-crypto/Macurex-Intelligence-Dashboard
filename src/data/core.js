// Core data engine.
// One monthly fact row per (financial year, division, month). Sales, GST,
// customer schedules and purchases are read from the ERP snapshot; operating
// figures the ERP doesn't hold (units, OEE, costs, stock) are modelled from
// those real values so every module reconciles with the invoiced sales.
// Breakdown and complaint registers are plant-wide and are added per month.

import { seeded } from '../lib/random'
import { DEPTS, DEPT_BY_ID } from './catalog'
import {
  AS_OF, ERP, LAST_CLOSED, PARTIAL, monthIndex, plantOf, plantWeeksOf, purchaseOf, purchaseWeeksOf, salesOf, salesWeeksOf, scheduleLines, weeksOf,
} from './erp'

export const MONTHS = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar']
export const MONTHS_LONG = ['April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February', 'March']

// ---------------------------------------------------------------- financial years

const fyId = (s) => `${s}-${String(s + 1).slice(2)}`
const fyPos = (month1) => (month1 + 8) % 12 // April -> 0
const [lastYear, lastMonth] = ERP.months[LAST_CLOSED].split('-').map(Number)
const [firstYear, firstMonth] = ERP.months[0].split('-').map(Number)
const CURRENT_START = lastMonth >= 4 ? lastYear : lastYear - 1
const FIRST_START = firstMonth >= 4 ? firstYear : firstYear - 1

const ALL_FYS = []
for (let s = CURRENT_START; s >= FIRST_START; s--) {
  ALL_FYS.push({ id: fyId(s), label: `FY ${fyId(s)}`, start: s, closed: s === CURRENT_START ? fyPos(lastMonth) + 1 : 12, current: s === CURRENT_START })
}
/** Selectable years; the oldest year in the snapshot only serves as a comparison base. */
export const FYS = ALL_FYS.length > 1 ? ALL_FYS.slice(0, -1) : ALL_FYS

export const FY_BY_ID = Object.fromEntries(ALL_FYS.map((f) => [f.id, f]))
export const prevFyOf = (fy) => FY_BY_ID[fyId(fy.start - 1)] || { id: fyId(fy.start - 1), label: `FY ${fyId(fy.start - 1)}`, start: fy.start - 1, closed: 12 }

/** Date the ERP snapshot was pulled; the books are closed to the previous month. */
export const TODAY = AS_OF
export const DEFAULT_FILTERS = { fy: FYS[0].id, period: 'ytd', dept: 'all' }

export const monthYear = (fy, m) => (m <= 8 ? fy.start : fy.start + 1)
export const monthLabel = (fy, m) => `${MONTHS[m]} ${String(monthYear(fy, m)).slice(2)}`
export const monthLong = (fy, m) => `${MONTHS_LONG[m]} ${monthYear(fy, m)}`
/** Snapshot index of financial-year month m (0 = April), or -1 outside the snapshot. */
export const erpIndex = (fy, m) => monthIndex(monthYear(fy, m), (m + 3) % 12)

// ---------------------------------------------------------------- periods

export function periodOptions(fyIdArg) {
  const fy = FY_BY_ID[fyIdArg]
  const n = fy.closed
  const q = (i, label, months) => {
    const avail = months.filter((m) => m < n)
    return {
      id: `q${i}`,
      label: avail.length < months.length && avail.length > 0 ? `${label} to date` : label,
      hint: `${MONTHS[months[0]]}–${MONTHS[avail.length ? avail[avail.length - 1] : months[2]]}`,
      group: 'Quarter',
      disabled: avail.length === 0,
    }
  }
  return [
    { id: 'ytd', label: fy.current ? 'Year to date' : 'Full year', hint: `${MONTHS[0]}–${MONTHS[n - 1]}`, group: 'Range' },
    { id: 'h1', label: 'First half', hint: 'Apr–Sep', group: 'Range', disabled: n < 6 },
    { id: 'l3', label: 'Last 3 months', hint: `${MONTHS[Math.max(0, n - 3)]}–${MONTHS[n - 1]}`, group: 'Range' },
    q(1, 'Q1', [0, 1, 2]),
    q(2, 'Q2', [3, 4, 5]),
    q(3, 'Q3', [6, 7, 8]),
    q(4, 'Q4', [9, 10, 11]),
    ...Array.from({ length: n }, (_, m) => ({ id: `m${m}`, label: monthLong(fy, m), group: 'Month' })).reverse(),
  ]
}

export function periodMonths(fyIdArg, period) {
  const n = FY_BY_ID[fyIdArg].closed
  const all = Array.from({ length: n }, (_, i) => i)
  if (period === 'ytd') return all
  if (period === 'h1') return all.filter((m) => m < 6)
  if (period === 'l3') return all.slice(-3)
  if (period?.startsWith('q')) {
    const qi = Number(period.slice(1)) - 1
    return all.filter((m) => Math.floor(m / 3) === qi)
  }
  if (period?.startsWith('m')) {
    const m = Number(period.slice(1))
    return m < n ? [m] : []
  }
  return all
}

export function isValidPeriod(fyIdArg, period) {
  return periodMonths(fyIdArg, period).length > 0
}

export function periodLabel(fyIdArg, period) {
  const fy = FY_BY_ID[fyIdArg]
  const months = periodMonths(fyIdArg, period)
  if (!months.length) return ''
  if (months.length === 1) return monthLong(fy, months[0])
  const a = months[0]
  const b = months[months.length - 1]
  return `${MONTHS[a]} ${monthYear(fy, a)} – ${MONTHS[b]} ${monthYear(fy, b)}`
}

// ---------------------------------------------------------------- facts

/** Fields read from the ERP. Everything else in a row is modelled from them. */
const REAL = [
  'revenue', 'salesRegular', 'salesLc', 'salesOthers', 'gst',
  'schedule', 'schedActual', 'schedPending',
  'procurement', 'purchIntra', 'purchInter', 'purchImport', 'purchCapital', 'purchJobWork', 'purchConsumables', 'purchaseTotal',
]
const PLANT = ['bdRaised', 'bdClosed', 'bdRecorded', 'supComplaints', 'supClosed', 'supRecorded', 'custComplaints', 'custRecorded']
const PLANT_SNAPSHOT = ['bdOpen', 'supOpen']

const MODELLED = [
  'unitsSold', 'orders',
  'cogs', 'materialCost', 'labourCost', 'mfgOverhead',
  'empCost', 'adminCost', 'energyCost', 'logisticsCost', 'rndCost', 'sellingCost', 'opex', 'ebitda',
  'poCount', 'poOnTime', 'leadDaysSum', 'savings',
  'plannedUnits', 'actualUnits', 'goodUnits', 'capacityUnits', 'plannedHrs', 'runHrs', 'downtimeHrs', 'perfNum', 'cycleNum',
  'failures', 'repairHrs', 'pmPlanned', 'pmDone', 'workOrders',
  'iqcInspected', 'iqcRejected', 'ipInspected', 'ipRejected', 'ipRework', 'finalInspected', 'finalRejected', 'returnsUnits', 'calibrations', 'calPass',
  'dispatches', 'onTime', 'inFull', 'otif', 'dispatchUnits', 'freight', 'dispatchLeadSum', 'linesOrdered', 'linesFilled',
]
const ADDITIVE = [...REAL, ...PLANT, ...MODELLED, 'days']
const SNAPSHOT = ['rm', 'wip', 'fg', 'receivables', 'payables', 'openPOs', 'pendingPOValue', 'pendingDispatch', 'cash', 'openCapa', 'openWO']

/** Purchase-driven modelled fields split with purchases; the rest follow sales. */
const BY_PURCHASE = new Set(['poCount', 'poOnTime', 'leadDaysSum', 'savings', 'iqcInspected', 'iqcRejected'])
const BY_DAYS = new Set(['plannedHrs', 'runHrs', 'downtimeHrs', 'perfNum', 'pmPlanned', 'pmDone'])

const DAYS_IN = (y, m0) => new Date(y, m0 + 1, 0).getDate()
const TYPICAL_BREAKDOWNS = 10.5 // plant-wide per month, from the months the register was kept

function realOf(deptId, i) {
  if (i < 0) return Object.fromEntries(REAL.map((k) => [k, 0]))
  const s = salesOf(deptId, i)
  const p = purchaseOf(deptId, i)
  let schedule = 0
  let schedActual = 0
  let schedPending = 0
  // Only Appliances schedules carry invoiced quantities in the ERP.
  if (deptId === 'appliances') {
    for (const l of scheduleLines(deptId, i)) {
      schedule += l.schedule
      schedActual += l.actual
      schedPending += l.pending
    }
  }
  return {
    revenue: s.revenue, salesRegular: s.regular, salesLc: s.lc, salesOthers: s.others, gst: s.gst,
    schedule, schedActual, schedPending,
    procurement: p.material, purchIntra: p.intra, purchInter: p.inter, purchImport: p.imports, purchCapital: p.capital,
    purchJobWork: p.jobWork, purchConsumables: p.consumables, purchaseTotal: p.total,
  }
}

const cache = new Map()

function genMonth(fy, deptId, m) {
  const key = `${fy.id}|${deptId}|${m}`
  if (cache.has(key)) return cache.get(key)
  const d = DEPT_BY_ID[deptId]
  const i = erpIndex(fy, m)
  const real = realOf(deptId, i)
  const r = seeded(key)
  const j = r.jitter
  const days = DAYS_IN(monthYear(fy, m), (m + 3) % 12)
  const revenue = real.revenue

  // Plant breakdowns are shared between divisions in proportion to sales.
  const plant = i >= 0 ? plantOf(i) : null
  const plantRevenue = i >= 0 ? DEPTS.reduce((s, x) => s + salesOf(x.id, i).revenue, 0) : 0
  const share = plantRevenue ? revenue / plantRevenue : 0
  const failures = Math.max(revenue ? 0.4 : 0, (plant?.breakdowns?.raised ?? TYPICAL_BREAKDOWNS * j(0.25)) * share)

  const unitsSold = revenue / (d.asp * j(0.025))
  const orders = revenue / (d.invoice * j(0.07))

  const materialCost = revenue * d.mat * j(0.02)
  const labourCost = real.purchJobWork + revenue * 0.052 * j(0.04)
  const mfgOverhead = revenue * 0.066 * j(0.05)
  const cogs = materialCost + labourCost + mfgOverhead
  const empCost = revenue * 0.046 * j(0.03)
  const adminCost = revenue * 0.024 * j(0.05)
  const energyCost = revenue * 0.021 * j(0.08)
  const logisticsCost = revenue * 0.017 * j(0.06)
  const rndCost = revenue * 0.011 * j(0.05)
  const sellingCost = revenue * 0.011 * j(0.06)
  const opex = empCost + adminCost + energyCost + logisticsCost + rndCost + sellingCost
  const ebitda = revenue - cogs - opex

  const procurement = real.procurement
  const poCount = procurement / (180000 * j(0.1))
  const poOnTime = poCount * r.range(0.86, 0.94)
  const leadDaysSum = poCount * d.lead * j(0.09)
  const savings = procurement * r.range(0.008, 0.016)

  const plannedUnits = unitsSold * r.range(1.02, 1.05)
  const actualUnits = plannedUnits * r.range(0.905, 0.975)
  const capacityUnits = plannedUnits / r.range(0.79, 0.88)
  const plannedHrs = d.lines * 22 * days * 0.92
  const availability = r.range(0.85, 0.92)
  const runHrs = plannedHrs * availability
  const downtimeHrs = plannedHrs - runHrs
  const perfNum = runHrs * r.range(0.875, 0.945)
  const cycleNum = actualUnits * d.cycle * j(0.05)
  const repairHrs = failures * r.range(2.1, 3.6)
  const pmPlanned = d.lines * 9
  const pmDone = pmPlanned * r.range(0.86, 0.99)
  const workOrders = failures + pmPlanned + r.range(2, 6)

  const iqcInspected = procurement / 1450
  const iqcRejected = iqcInspected * d.iqcRej * j(0.25)
  const ipInspected = actualUnits
  const ipRejected = actualUnits * d.ipRej * j(0.2)
  const ipRework = actualUnits * d.ipRej * 0.65 * j(0.25)
  const finalInspected = actualUnits * 0.988
  const finalRejected = finalInspected * d.finalRej * j(0.3)
  const goodUnits = actualUnits - ipRejected - finalRejected
  const returnsUnits = (unitsSold * d.ppm * j(0.22)) / 1e6
  const calibrations = actualUnits * 0.97
  const calPass = calibrations * r.range(0.955, 0.982)

  const dispatches = orders * r.range(0.96, 1.04)
  const onTime = dispatches * r.range(0.935, 0.975)
  const inFull = dispatches * r.range(0.95, 0.985)
  const otif = Math.min(onTime, inFull) * r.range(0.978, 0.995)
  const dispatchUnits = unitsSold
  const freight = logisticsCost * 0.72
  const dispatchLeadSum = dispatches * r.range(2.3, 3.4)
  const linesOrdered = orders * 3.4
  const linesFilled = linesOrdered * r.range(0.955, 0.988)

  const row = {
    ...real,
    unitsSold, orders,
    cogs, materialCost, labourCost, mfgOverhead,
    empCost, adminCost, energyCost, logisticsCost, rndCost, sellingCost, opex, ebitda,
    poCount, poOnTime, leadDaysSum, savings,
    plannedUnits, actualUnits, goodUnits, capacityUnits, plannedHrs, runHrs, downtimeHrs, perfNum, cycleNum,
    failures, repairHrs, pmPlanned, pmDone, workOrders,
    iqcInspected, iqcRejected, ipInspected, ipRejected, ipRework, finalInspected, finalRejected, returnsUnits, calibrations, calPass,
    dispatches, onTime, inFull, otif, dispatchUnits, freight, dispatchLeadSum, linesOrdered, linesFilled,
    days,
    // month-end positions
    rm: procurement * r.range(1.4, 1.7),
    wip: cogs * r.range(0.3, 0.4),
    fg: cogs * r.range(0.42, 0.56),
    receivables: revenue * r.range(2.05, 2.3),
    payables: procurement * r.range(1.36, 1.58),
    openPOs: poCount * r.range(0.4, 0.52),
    pendingPOValue: procurement * r.range(0.46, 0.6),
    pendingDispatch: orders * r.range(0.14, 0.22),
    cash: revenue * r.range(0.5, 0.68),
    openCapa: d.lines * r.range(0.8, 1.5),
    openWO: d.lines * r.range(2, 3.8),
  }
  for (const k of [...PLANT, ...PLANT_SNAPSHOT]) row[k] = 0
  cache.set(key, row)
  return row
}

function plantRow(p) {
  return {
    bdRaised: p.breakdowns?.raised ?? 0,
    bdClosed: p.breakdowns?.closed ?? 0,
    bdOpen: p.breakdowns?.open ?? 0,
    bdRecorded: p.breakdowns ? 1 : 0,
    supComplaints: p.supplier?.total ?? 0,
    supClosed: p.supplier?.closed ?? 0,
    supOpen: p.supplier?.open ?? 0,
    supRecorded: p.supplier ? 1 : 0,
    custComplaints: p.customer?.total ?? 0,
    custRecorded: p.customer ? 1 : 0,
  }
}

/** Plant-wide register values for one month (identical whatever the division filter). */
const plantFields = (i) => plantRow(i >= 0 ? plantOf(i) : {})

const zero = () => Object.fromEntries([...ADDITIVE, ...SNAPSHOT, ...PLANT_SNAPSHOT].map((k) => [k, 0]))

/** Sum rows of the same month across divisions (positions add up too). */
function sumAcross(rows) {
  const out = zero()
  for (const r of rows) for (const k in out) out[k] += r[k]
  out.days = rows[0]?.days ?? 0 // calendar days are shared, not additive across divisions
  return out
}

/** Aggregate a time sequence: flows sum, positions take the last row. */
export function aggregate(rows) {
  const out = zero()
  for (const r of rows) for (const k of ADDITIVE) out[k] += r[k]
  const last = rows[rows.length - 1]
  if (last) for (const k of SNAPSHOT) out[k] = last[k]
  const lastBd = [...rows].reverse().find((r) => r.bdRecorded)
  const lastSup = [...rows].reverse().find((r) => r.supRecorded)
  out.bdOpen = lastBd?.bdOpen ?? 0
  out.supOpen = lastSup?.supOpen ?? 0
  out.avgInventory = rows.reduce((s, r) => s + r.rm + r.wip + r.fg, 0) / Math.max(1, rows.length)
  return out
}

const safe = (a, b) => (b ? a / b : 0)
const ratioOrNull = (a, b) => (b ? a / b : null)

/** Ratios and KPIs that every module reads. */
export function derive(r) {
  const availability = safe(r.runHrs, r.plannedHrs)
  const performance = safe(r.perfNum, r.runHrs)
  const quality = safe(r.goodUnits, r.actualUnits)
  const inventory = r.rm + r.wip + r.fg
  const avgInv = r.avgInventory || inventory
  const dailyRevenue = safe(r.revenue, r.days)
  const dailyCogs = safe(r.cogs, r.days)
  return {
    ...r,
    invoiceValue: r.revenue + r.gst,
    grossProfit: r.revenue - r.cogs,
    gmPct: safe(r.revenue - r.cogs, r.revenue),
    ebitdaPct: safe(r.ebitda, r.revenue),
    expenses: r.cogs + r.opex,
    netProfit: r.ebitda * 0.62,
    adherence: ratioOrNull(r.schedActual, r.schedule),
    purchaseToSales: safe(r.procurement, r.revenue),
    supplierOtd: safe(r.poOnTime, r.poCount),
    leadTime: safe(r.leadDaysSum, r.poCount),
    attainment: safe(r.actualUnits, r.plannedUnits),
    availability,
    performance,
    quality,
    oee: availability * performance * quality,
    utilisation: safe(r.actualUnits, r.capacityUnits),
    fpy: 1 - safe(r.ipRejected + r.ipRework + r.finalRejected, r.actualUnits),
    rejection: safe(r.ipRejected + r.finalRejected, r.actualUnits),
    iqcRate: safe(r.iqcRejected, r.iqcInspected),
    ipRate: safe(r.ipRejected, r.ipInspected),
    finalRate: safe(r.finalRejected, r.finalInspected),
    ppm: safe(r.returnsUnits, r.unitsSold) * 1e6,
    inspections: r.iqcInspected + r.ipInspected + r.finalInspected,
    calPassRate: safe(r.calPass, r.calibrations),
    cycleTime: safe(r.cycleNum, r.actualUnits),
    mtbf: safe(r.runHrs, r.failures),
    mttr: safe(r.repairHrs, r.failures),
    pmCompliance: safe(r.pmDone, r.pmPlanned),
    otifPct: safe(r.otif, r.dispatches),
    onTimePct: safe(r.onTime, r.dispatches),
    inFullPct: safe(r.inFull, r.dispatches),
    fillRate: safe(r.linesFilled, r.linesOrdered),
    dispatchLead: safe(r.dispatchLeadSum, r.dispatches),
    freightPct: safe(r.freight, r.revenue),
    inventory,
    turns: safe(r.cogs * safe(365, r.days), avgInv),
    coverDays: safe(inventory, dailyCogs),
    dso: safe(r.receivables, dailyRevenue),
    overdue: r.receivables * 0.31,
    // plant registers: null when the register wasn't kept in the period
    breakdowns: r.bdRecorded ? r.bdRaised : null,
    bdClosedN: r.bdRecorded ? r.bdClosed : null,
    bdOpenN: r.bdRecorded ? r.bdOpen : null,
    bdClosure: r.bdRecorded ? ratioOrNull(r.bdClosed, r.bdRaised) : null,
    supplierComplaints: r.supRecorded ? r.supComplaints : null,
    supplierOpen: r.supRecorded ? r.supOpen : null,
    customerComplaints: r.custRecorded ? r.custComplaints : null,
  }
}

const deptIds = (dept) => (dept === 'all' ? DEPTS.map((d) => d.id) : [dept])

function monthRows(fy, dept, months) {
  return months.map((m) => ({ ...sumAcross(deptIds(dept).map((id) => genMonth(fy, id, m))), ...plantFields(erpIndex(fy, m)) }))
}

/** Split one month into its four reporting weeks using the ERP's weekly figures. */
function splitWeeks(row, fy, dept, m) {
  const i = erpIndex(fy, m)
  const spans = i >= 0 ? weeksOf(i) : [[1, 7], [8, 14], [15, 21], [22, row.days]]
  const ids = deptIds(dept)
  const plantW = i >= 0 ? plantWeeksOf(i) : []
  const weeks = spans.map(([a, b], w) => {
    const real = Object.fromEntries(REAL.map((k) => [k, 0]))
    if (i >= 0) {
      for (const id of ids) {
        const s = salesWeeksOf(id, i)[w]
        const p = purchaseWeeksOf(id, i)[w]
        real.revenue += s.revenue
        real.salesRegular += s.regular
        real.salesLc += s.lc
        real.salesOthers += s.others
        real.gst += s.gst
        real.procurement += p.material
        real.purchIntra += p.intra
        real.purchInter += p.inter
        real.purchImport += p.imports
        real.purchCapital += p.capital
        real.purchJobWork += p.jobWork
        real.purchConsumables += p.consumables
        real.purchaseTotal += p.total
      }
    }
    // customer schedules are monthly in the ERP, so weeks carry none
    return { real, plant: plantRow(plantW[w] || {}), days: b - a + 1, span: [a, b] }
  })
  const totalDays = weeks.reduce((s, w) => s + w.days, 0) || 1
  return weeks.map((w, idx) => {
    const out = { ...w.real, ...w.plant, days: w.days, span: w.span }
    const salesShare = row.revenue ? w.real.revenue / row.revenue : w.days / totalDays
    const purchShare = row.procurement ? w.real.procurement / row.procurement : w.days / totalDays
    const dayShare = w.days / totalDays
    for (const k of MODELLED) {
      const share = BY_PURCHASE.has(k) ? purchShare : BY_DAYS.has(k) ? dayShare : salesShare
      out[k] = row[k] * share
    }
    out.ebitda = out.revenue - out.cogs - out.opex
    for (const k of SNAPSHOT) out[k] = row[k] * (0.96 + idx * 0.013)
    return out
  })
}

const weekLabel = (fy, m, span, w) => ({ label: `Wk ${w + 1}`, long: `${span[0]}–${span[1]} ${MONTHS[m]} ${monthYear(fy, m)}` })

/**
 * Build the dataset for the current filters.
 * Returns time series (monthly, or weekly for one-month views), totals,
 * last-year comparison and a per-division split.
 */
export function buildCore({ fy: fyIdArg, period, dept }) {
  const fy = FY_BY_ID[fyIdArg]
  const pfy = prevFyOf(fy)
  const months = periodMonths(fyIdArg, period)
  const rows = monthRows(fy, dept, months)
  const prevRows = monthRows(pfy, dept, months)

  const weekly = months.length === 1
  const series = weekly
    ? splitWeeks(rows[0], fy, dept, months[0]).map((r, w) => ({ ...derive(r), ...weekLabel(fy, months[0], r.span, w) }))
    : rows.map((r, i) => ({ ...derive(r), label: MONTHS[months[i]], long: monthLong(fy, months[i]) }))
  const prevSeries = weekly
    ? splitWeeks(prevRows[0], pfy, dept, months[0]).map((r, w) => ({ ...derive(r), ...weekLabel(pfy, months[0], r.span, w) }))
    : prevRows.map((r, i) => ({ ...derive(r), label: MONTHS[months[i]] }))

  const byDept = DEPTS.map((d) => {
    const cur = derive(aggregate(monthRows(fy, d.id, months)))
    const prev = derive(aggregate(monthRows(pfy, d.id, months)))
    return { ...cur, id: d.id, name: d.name, short: d.short, prev, active: dept === 'all' || dept === d.id }
  })

  // Full-year trailing view used by a few context charts
  const fyMonths = Array.from({ length: fy.closed }, (_, i) => i)
  const fySeries = monthRows(fy, dept, fyMonths).map((r, i) => ({ ...derive(r), label: MONTHS[i], long: monthLong(fy, i) }))

  const total = derive(aggregate(rows))
  const prev = derive(aggregate(prevRows))

  return {
    key: `${fyIdArg}|${period}|${dept}`,
    fy,
    prevFy: pfy,
    period,
    dept,
    deptName: dept === 'all' ? 'All divisions' : DEPT_BY_ID[dept].name,
    months,
    erpMonths: months.map((m) => erpIndex(fy, m)),
    prevErpMonths: months.map((m) => erpIndex(pfy, m)),
    weekly,
    days: total.days,
    periodText: periodLabel(fyIdArg, period),
    series,
    prevSeries,
    fySeries,
    total,
    prev,
    byDept,
    mtd: fy.current ? monthToDate(dept) : null,
  }
}

/** The open month (books not yet closed), straight from the ERP. */
function monthToDate(dept) {
  if (PARTIAL < 0) return null
  const ids = deptIds(dept)
  const [y, mo] = ERP.months[PARTIAL].split('-').map(Number)
  let revenue = 0
  for (const id of ids) revenue += salesOf(id, PARTIAL).revenue
  let schedule = 0
  let actual = 0
  if (ids.includes('appliances')) {
    for (const l of scheduleLines('appliances', PARTIAL)) {
      schedule += l.schedule
      actual += l.actual
    }
  }
  return {
    index: PARTIAL,
    label: `${MONTHS_LONG[fyPos(mo)]} ${y}`,
    through: AS_OF.getDate(),
    daysInMonth: DAYS_IN(y, mo - 1),
    revenue,
    schedule,
    schedActual: actual,
  }
}

/** Per-division facts for one month (used by period drill-downs). */
export function deptMonthRows(fyIdArg, m) {
  const fy = FY_BY_ID[fyIdArg]
  return DEPTS.map((d) => ({ ...derive({ ...genMonth(fy, d.id, m), ...plantFields(erpIndex(fy, m)) }), id: d.id, name: d.name, short: d.short }))
}
