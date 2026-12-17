// Indian number formatting: currency in Lakhs (L) and Crores (Cr),
// counts with en-IN digit grouping (12,34,567).

const CR = 1e7
const LAKH = 1e5

const trim = (n, d) => {
  const s = n.toFixed(d)
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s
}

/** ₹12.48 Cr, ₹86.4 L, ₹42,500 */
export function inr(v, { digits, compact = false } = {}) {
  if (v == null || Number.isNaN(v)) return '–'
  const a = Math.abs(v)
  const s = v < 0 ? '−' : ''
  if (a >= CR) {
    const n = a / CR
    return `${s}₹${n.toFixed(digits ?? (n >= 100 ? 1 : 2))} Cr`
  }
  if (a >= LAKH) {
    const n = a / LAKH
    return `${s}₹${n.toFixed(digits ?? (n >= 100 ? 0 : 1))} L`
  }
  if (compact && a >= 1000) return `${s}₹${trim(a / 1000, 1)}K`
  return `${s}₹${Math.round(a).toLocaleString('en-IN')}`
}

/** Short axis ticks: ₹12 Cr, ₹40 L */
export function inrAxis(v) {
  const a = Math.abs(v)
  if (a === 0) return '0'
  if (a >= CR) return `₹${trim(v / CR, 1)} Cr`
  if (a >= LAKH) return `₹${trim(v / LAKH, 1)} L`
  if (a >= 1000) return `₹${trim(v / 1000, 1)}K`
  return `₹${Math.round(v)}`
}

/** 12,34,567 */
export function num(v, digits = 0) {
  if (v == null || Number.isNaN(v)) return '–'
  return Number(v).toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

/** Compact counts for axes: 12K, 1.4 L */
export function numAxis(v) {
  const a = Math.abs(v)
  if (a >= 1e6) return `${trim(v / LAKH, 1)} L`
  if (a >= 10000) return `${trim(v / 1000, 0)}K`
  if (a >= 1000) return `${trim(v / 1000, 1)}K`
  return `${Math.round(v)}`
}

/** fraction -> "12.4%" */
export function pct(v, digits = 1) {
  if (v == null || Number.isNaN(v)) return '–'
  return `${(v * 100).toFixed(digits)}%`
}

export const pctAxis = (v) => `${trim(v * 100, 1)}%`

export function days(v, digits = 1) {
  return `${Number(v).toFixed(digits)} d`
}

export function hours(v, digits = 1) {
  return `${Number(v).toFixed(digits)} h`
}

/** Pick a formatter by kind */
export const fmt = {
  inr: (v) => inr(v),
  num: (v) => num(v),
  pct: (v) => pct(v),
  pct0: (v) => pct(v, 0),
  pct2: (v) => pct(v, 2),
  days: (v) => days(v),
  hours: (v) => hours(v),
  hours0: (v) => `${num(v)} h`,
  dec1: (v) => Number(v).toFixed(1),
  dec2: (v) => Number(v).toFixed(2),
  ppm: (v) => `${num(v)} ppm`,
  min: (v) => `${Number(v).toFixed(1)} min`,
  x: (v) => `${Number(v).toFixed(1)}×`,
}

export const axisFmt = {
  inr: inrAxis,
  num: numAxis,
  pct: pctAxis,
  pct0: pctAxis,
  pct2: (v) => `${trim(v * 100, 2)}%`,
  days: (v) => `${trim(v, 1)} d`,
  hours: (v) => `${trim(v, 0)} h`,
  hours0: (v) => `${numAxis(v)} h`,
  min: (v) => `${trim(v, 1)} m`,
  x: (v) => `${trim(v, 1)}×`,
  dec1: (v) => trim(v, 1),
  ppm: (v) => numAxis(v),
}

export function formatDate(d, opts = { day: 'numeric', month: 'short' }) {
  return d.toLocaleDateString('en-IN', opts)
}
