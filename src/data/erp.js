// Read-only access to the ERP snapshot (src/data/erp/snapshot.json), pulled
// from the EFIT ERP behind the legacy Macurex sales dashboard by
// scripts/erp-snapshot.mjs. Every "real" figure in the dashboard comes from here.

import snap from './erp/snapshot.json'

export const ERP = snap
export const AS_OF = new Date(`${snap.meta.asOf}T12:00:00`)

const pad = (n) => String(n).padStart(2, '0')
const index = new Map(snap.months.map((k, i) => [k, i]))

/** Snapshot index for a calendar month (month0 = 0 for January), or -1. */
export const monthIndex = (year, month0) => index.get(`${year}-${pad(month0 + 1)}`) ?? -1

/** Last fully closed month in the snapshot. */
export const LAST_CLOSED = snap.meta.partial ? snap.months.length - 2 : snap.months.length - 1
export const PARTIAL = snap.meta.partial ? snap.months.length - 1 : -1

const salesFrom = (r) =>
  r
    ? { regular: r[0], lc: r[1], others: r[2], revenue: r[0] + r[1] + r[2], gst: r[3] + r[4] + r[5] }
    : { regular: 0, lc: 0, others: 0, revenue: 0, gst: 0 }

const purchaseFrom = (r) => {
  const [intra, inter, imports, capital, jobWork, consumables] = r || [0, 0, 0, 0, 0, 0]
  return { intra, inter, imports, capital, jobWork, consumables, material: intra + inter + imports + consumables, total: intra + inter + imports + capital + jobWork + consumables }
}

export const salesOf = (div, i) => salesFrom(snap.sales[div][i])
export const salesWeeksOf = (div, i) => (snap.salesWeeks[div][i] || []).map(salesFrom)
export const purchaseOf = (div, i) => purchaseFrom(snap.purchase[div][i])
export const purchaseWeeksOf = (div, i) => (snap.purchaseWeeks[div][i] || []).map(purchaseFrom)

/** Plant-wide registers. `null` means the register was not kept that month. */
export function plantOf(i) {
  const bd = snap.breakdowns[i]
  const sc = snap.supplierComplaints[i]
  const cc = snap.customerComplaints[i]
  return {
    breakdowns: bd && { raised: bd[0], closed: bd[1], open: bd[2] },
    supplier: sc && { total: sc[0], closed: sc[1], open: sc[2] },
    customer: cc && { total: cc[0] },
  }
}

export function plantWeeksOf(i) {
  const n = snap.weeks[i]?.length ?? 0
  const bd = snap.breakdownWeeks[i]
  const sc = snap.supplierComplaintWeeks[i]
  const cc = snap.customerComplaintWeeks[i]
  return Array.from({ length: n }, (_, w) => ({
    breakdowns: bd && { raised: bd[w][0], closed: bd[w][1], open: bd[w][2] },
    supplier: sc && { total: sc[w][0], closed: sc[w][1], open: sc[w][2] },
    customer: cc && { total: cc[w][0] },
  }))
}

/** Day ranges of the four reporting weeks in a month: [[1,7],[8,14],[15,21],[22,31]]. */
export const weeksOf = (i) => snap.weeks[i] || []

export const FAMILIES = snap.families
export const FAMILY_BY_ID = Object.fromEntries(FAMILIES.map((f) => [f.id, f]))
export const CUSTOMER_ACCOUNTS = snap.customers
export const ITEMS = snap.items

/**
 * Customer schedule lines for one division and month:
 * { customer, item, schedule, actual, pending } with indices into the masters.
 */
export function scheduleLines(div, i) {
  return (snap.schedule[div][i] || []).map(([c, it, s, a]) => ({ c, it, schedule: s, actual: a, pending: Math.max(0, s - a) }))
}

const monthName = (i) => {
  const [y, m] = snap.months[i].split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })
}

/** Plain-language list of the months a plant register has entries for, e.g. "Apr 2023 to Apr 2024 and from Feb 2026". */
export function recordedSpans(key) {
  const rows = snap[key]
  const spans = []
  rows.forEach((r, i) => {
    if (r == null) return
    const last = spans[spans.length - 1]
    if (last && last[1] === i - 1) last[1] = i
    else spans.push([i, i])
  })
  const end = rows.length - 1
  const text = spans.map(([a, b]) => (b === end ? `from ${monthName(a)}` : a === b ? monthName(a) : `${monthName(a)} to ${monthName(b)}`))
  return text.length > 1 ? `${text.slice(0, -1).join(', ')} and ${text[text.length - 1]}` : text[0] || 'no months'
}
