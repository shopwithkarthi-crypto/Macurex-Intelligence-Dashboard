#!/usr/bin/env node
// Builds src/data/erp/snapshot.json from the EFIT ERP API that backs the
// legacy Macurex sales dashboard. The dashboard itself never calls the API:
// it ships this snapshot, so refresh it before a demo.
//
//   ERP_API_BASE=http://<host>:<port>/api/macurex npm run erp:sync
//   ERP_API_BASE=... node scripts/erp-snapshot.mjs --from 2023-04 --as-of 2026-12-17
//   node scripts/erp-snapshot.mjs --raw .erp-cache/raw.json      (rebuild from the last pull)
//
// Each pull is cached in .erp-cache/raw.json (git-ignored).

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, 'src/data/erp/snapshot.json')
const CACHE = path.join(ROOT, '.erp-cache/raw.json')

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]?.startsWith('--') ? true : (all[i + 1] ?? true)])
    return acc
  }, []),
)

const GROUPS = { appliances: 'APPLIANCES', bosch: 'BOSCH' }
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const pad = (n) => String(n).padStart(2, '0')
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

// ------------------------------------------------------------------ periods

function buildPeriods(from, asOf) {
  const [fy, fm] = from.split('-').map(Number)
  const end = new Date(asOf)
  const months = []
  for (let y = fy, m = fm - 1; new Date(y, m, 1) <= end; m === 11 ? ((m = 0), y++) : m++) {
    const last = new Date(y, m + 1, 0)
    const stop = last < end ? last : end
    const weeks = [
      [1, 7],
      [8, 14],
      [15, 21],
      [22, last.getDate()],
    ]
      .map(([a, b]) => [new Date(y, m, a), new Date(y, m, Math.min(b, stop.getDate()))])
      .filter(([a]) => a <= stop)
    months.push({ key: `${y}-${pad(m + 1)}`, y, m, start: new Date(y, m, 1), stop, weeks, partial: stop < last })
  }
  return months
}

// ------------------------------------------------------------------ fetch

async function pull(base, months) {
  const range = (a, b) => `formDate=${encodeURIComponent(`${ymd(a)} 00:00:00`)}&toDate=${encodeURIComponent(`${ymd(b)} 23:59:59`)}`
  const tasks = []
  for (const mo of months) {
    const spans = [[mo.key, mo.start, mo.stop], ...mo.weeks.map(([a, b], i) => [`${mo.key}#${i + 1}`, a, b])]
    for (const [key, a, b] of spans) {
      for (const g of Object.values(GROUPS)) {
        tasks.push([`sales|${key}|${g}`, `getSalesDetails?${range(a, b)}&under=${g}`, 'salesDetailsVO'])
        tasks.push([`purchase|${key}|${g}`, `getPurchaseDashboardDetails?${range(a, b)}&under=${g}`, 'purchaseDetailsVO'])
      }
      tasks.push([`maint|${key}`, `getMaintenanceDetails?${range(a, b)}`, 'maintenanceDetailsVO'])
      tasks.push([`supplier|${key}`, `getSupplierDetails?${range(a, b)}`, 'supplierDetailsVO'])
      tasks.push([`customer|${key}`, `getCustomerDetails?${range(a, b)}`, 'customerDetailsVO'])
    }
    for (const g of Object.values(GROUPS)) {
      tasks.push([`svs|${mo.key}|${g}`, `getSalesVsSchedule?monthYear=${encodeURIComponent(`${MON[mo.m]}--${mo.y}`)}&under=${g}`, 'salesVsScheduledDetailsVO'])
    }
  }
  const data = {}
  const errors = []
  let next = 0
  let done = 0
  const worker = async () => {
    while (next < tasks.length) {
      const [key, query, field] = tasks[next++]
      for (let attempt = 1; ; attempt++) {
        try {
          const res = await fetch(`${base.replace(/\/$/, '')}/${query}`)
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          const json = await res.json()
          data[key] = json?.paramObjectsMap?.[field] ?? null
          break
        } catch (e) {
          if (attempt >= 3) {
            errors.push(`${key}: ${e.message}`)
            break
          }
          await new Promise((r) => setTimeout(r, 500 * attempt))
        }
      }
      if (++done % 100 === 0) process.stdout.write(`  ${done}/${tasks.length}\n`)
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker))
  return { data, errors, count: tasks.length }
}

// ------------------------------------------------------------------ classification

const FAMILIES = [
  { id: 'tooling', name: 'Tooling, testing & services', re: /\bTOOLS?\b|TOOLING|\bDIE\b|FIXTURE|TESTING|VALIDATION|CERTIFICATION|\bDVP\b|DEVELOPMENT|REFURBISHMENT|\bPRESS\b|SERVICE|CHARGES|\bCOST\b/i },
  { id: 'parts', name: 'Components & sub-parts', re: /CABLE TIE|FIXING TIE|TAPE|HEAT SHRINK|PROTECTIVE CAP|RUBBER|GASKET|SCREW/i },
  { id: 'starter', name: 'Starter solenoid switches', re: /SOLENOID SWITCH|\bORC\b|OVER ?RUNN|CLUTCH|DRIVER DISC|ALTER(N)?ANATOR|ALTERNATOR|RECTIFIER|ARMATURE(?! CORE)|BOBBIN WINDING|WINDING SUPPORT/i },
  { id: 'valves', name: 'Solenoid valves', re: /SOLENOID VALVE|VALVE SOLENOID|ARMATURE CORE|MODULATOR VALVE/i },
  { id: 'coils', name: 'ABS & valve coils', re: /\bCOIL\b|\bSMV\b|RAVP|PRE_MOULD/i },
  { id: 'level', name: 'Fuel & level senders', re: /FUEL|SENDER|LEVEL|TANK UNIT|GAUGE/i },
  { id: 'cables', name: 'Cables & harnesses', re: /CABLE|HARNESS|PHASE/i },
  { id: 'sensors', name: 'Sensors, switches & indicators', re: /SENSOR|TRANSDUCER|INDICAT|SWITCH|THERMO|BIMETAL|RESTRICTION|SPEEDO/i },
  { id: 'electronics', name: 'Electronics & controls', re: /FLASHER|BUZZER|HORN|\bECU\b|CONTROL|DIODE|TIMER|PCB|\bGDU\b|\bGCU\b|GLOW|ANTENNA|HEATER|CHARGER|SELECTOR|MODULE|MOTOR|PUMP/i },
  { id: 'parts', name: 'Components & sub-parts', re: /./ },
]
const familyOf = (desc) => FAMILIES.find((f) => f.re.test(desc)).id

// [pattern, group, industry]
const CUSTOMER_GROUPS = [
  [/\bZF\b|WABCO/i, 'ZF CV Systems', 'Commercial vehicles'],
  [/KNORR/i, 'Knorr-Bremse', 'Commercial vehicles'],
  [/BRAKES INDIA/i, 'Brakes India', 'Commercial vehicles'],
  [/EATON/i, 'Eaton', 'Commercial vehicles'],
  [/JOHN DEER|DEERE/i, 'John Deere', 'Tractors & off-highway'],
  [/ESCORTS|KUBOTA/i, 'Escorts Kubota', 'Tractors & off-highway'],
  [/WIRTGEN/i, 'Wirtgen', 'Tractors & off-highway'],
  [/GODREJ/i, 'Godrej & Boyce', 'Home appliances'],
  [/UGC SUPPLY/i, 'UGC Supply Chain', 'Home appliances'],
  [/WHIRLPOOL/i, 'Whirlpool of India', 'Home appliances'],
  [/RISHAB/i, 'Rishab Refrigeration', 'Home appliances'],
  [/SEG AUTOMOTIVE/i, 'SEG Automotive', 'Starters & powertrain'],
  [/BOSCH/i, 'Bosch', 'Starters & powertrain'],
  [/HITACHI|ASTEMO/i, 'Hitachi Astemo', 'Starters & powertrain'],
  [/ECKERLE/i, 'Eckerle Automotive', 'Starters & powertrain'],
  [/DONALDSON/i, 'Donaldson', 'Filtration'],
  [/MAHLE/i, 'Mahle Anand', 'Filtration'],
  [/LUMAN/i, 'Luman Automotive', 'Filtration'],
  [/MOTHERSON|MSSL/i, 'Motherson', 'Wiring & electronics'],
  [/APTIV/i, 'Aptiv', 'Wiring & electronics'],
  [/SYRMA/i, 'Syrma SGS', 'Wiring & electronics'],
  [/BHARAT MECHATRONICS/i, 'Bharat Mechatronics', 'Wiring & electronics'],
  [/ADVANCE CABLE/i, 'Advance Cable Technologies', 'Wiring & electronics'],
  [/I ?WORKZ/i, 'iWorkz Automotive', 'Wiring & electronics'],
  [/LIQUID PROPULSION|VIKRAM SARABHAI/i, 'ISRO centres', 'Space research'],
  [/SHAW DEVELOPMENT/i, 'Shaw Development', 'Tractors & off-highway'],
  [/AVTEC/i, 'Avtec', 'Commercial vehicles'],
  [/PCA\s+AUTOMOBILES/i, 'PCA Automobiles', 'Commercial vehicles'],
  [/ATA IMPEX/i, 'ATA Impex', 'Others'],
  [/SJP INDUSTRY/i, 'SJP Industry', 'Others'],
  [/UBIQUE/i, 'Ubique Systems', 'Others'],
  [/TOR\.?AI/i, 'Tor.ai', 'Others'],
  [/MCSPARR/i, 'McSparr Test Systems', 'Others'],
  [/ELECTROMAGS/i, 'Electromags', 'Others'],
  [/SHASHWATI/i, 'Shashwati Plastics', 'Others'],
  [/GANGADHARA/i, 'Gangadhara Enterprises', 'Others'],
  [/THERMOSEN/i, 'Thermosen Technologies', 'Others'],
  [/SRI BALAJI/i, 'Sri Balaji Assy & Plastic', 'Others'],
  [/SIMPSON/i, 'Simpson & Co', 'Others'],
  [/SASH AUTOTE/i, 'Sash Autotech', 'Others'],
]
const EXPORT_RE = /POLAND|HANNOVER|GMBH|EUROPE BV|QINGDAO|FRIEDRICHSHAFEN|US-AG|\bLLC\b|LTDA|\bINC\b|JAPAN|TRADING CO|SPAIN|S\.A\.U/i

const titleCase = (s) =>
  s
    .toLowerCase()
    .replace(/\b([a-z])/g, (c) => c.toUpperCase())
    .replace(/\b(Pvt|Ltd|Llc|Gmbh|Bv|Inc|Ltda)\b/g, (w) => ({ Pvt: 'Pvt', Ltd: 'Ltd', Llc: 'LLC', Gmbh: 'GmbH', Bv: 'BV', Inc: 'Inc', Ltda: 'Ltda' })[w])

const cleanName = (s) =>
  s
    .replace(/[.,]+\s*$/, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s*[.,]+$/, '')
    .trim()

function classifyCustomer(name, code) {
  const hit = CUSTOMER_GROUPS.find(([re]) => re.test(name))
  const group = hit
    ? hit[1]
    : titleCase(
        cleanName(name)
          .replace(/\((?:[^)]*)\)/g, '')
          .replace(/\b(PVT|PRIVATE)\.?\s*(LTD|LIMITED)\.?|\bLIMITED\b|\bLTD\b\.?/gi, '')
          .replace(/\s{2,}/g, ' ')
          .trim(),
      )
  return {
    code: code.trim(),
    name: cleanName(name),
    group,
    industry: hit ? hit[2] : 'Others',
    export: EXPORT_RE.test(name) || /JAPAN/i.test(code),
  }
}

// ------------------------------------------------------------------ build

const n = (v) => Math.round(Number(v) || 0)

function salesRow(rows) {
  const out = [0, 0, 0, 0, 0, 0] // regular, lc, others, cgst, sgst, igst
  for (const r of rows || []) {
    const i = { REGULAR: 0, LC: 1, OTHERS: 2 }[r.type]
    if (i == null) continue
    out[i] += n(r.value)
    out[3] += n(r.cgst)
    out[4] += n(r.sgst)
    out[5] += n(r.igst)
  }
  return out
}

function purchaseRow(rows) {
  const out = [0, 0, 0, 0, 0, 0] // intra-state, inter-state, import, capital, job work, consumables
  const slot = { SGST: 0, IGST: 1, IMPORTVAL: 2, CAPTIAL: 3, CAPITAL: 3, LABOUR: 4, CONSUMABLES: 5 }
  for (const r of rows || []) {
    const i = slot[r.type]
    if (i != null) out[i] += n(r.value)
  }
  return out
}

const maintRow = (rows) => {
  const r = rows?.[0]
  return r ? [n(r.noOfBreakDown), n(r.close), n(r.open)] : null
}
const complaintRow = (rows) => {
  const r = rows?.[0]
  return r ? [n(r.total), n(r.closed), n(r.open)] : null
}

function build(raw, months, asOf) {
  const d = raw.data
  const keys = months.map((m) => m.key)
  const weekKeys = (m) => m.weeks.map((_, i) => `${m.key}#${i + 1}`)

  const sales = {}
  const salesWeeks = {}
  const purchase = {}
  const purchaseWeeks = {}
  for (const [id, g] of Object.entries(GROUPS)) {
    sales[id] = keys.map((k) => salesRow(d[`sales|${k}|${g}`]))
    salesWeeks[id] = months.map((m) => weekKeys(m).map((k) => salesRow(d[`sales|${k}|${g}`])))
    purchase[id] = keys.map((k) => purchaseRow(d[`purchase|${k}|${g}`]))
    purchaseWeeks[id] = months.map((m) => weekKeys(m).map((k) => purchaseRow(d[`purchase|${k}|${g}`])))
  }

  // Breakdowns: a month with nothing logged at all means the register wasn't kept.
  const breakdowns = keys.map((k) => {
    const r = maintRow(d[`maint|${k}`])
    return r && r.some((v) => v > 0) ? r : null
  })
  const breakdownWeeks = months.map((m, i) => (breakdowns[i] ? weekKeys(m).map((k) => maintRow(d[`maint|${k}`]) ?? [0, 0, 0]) : null))

  // Complaints: the register starts with the first complaint; zero months after that are real.
  const complaints = (kind) => {
    const rows = keys.map((k) => complaintRow(d[`${kind}|${k}`]))
    const first = rows.findIndex((r) => r && r[0] > 0)
    const monthly = rows.map((r, i) => (first < 0 || i < first ? null : (r ?? [0, 0, 0])))
    const weekly = months.map((m, i) => (monthly[i] ? weekKeys(m).map((k) => complaintRow(d[`${kind}|${k}`]) ?? [0, 0, 0]) : null))
    return { monthly, weekly }
  }
  const supplierComplaints = complaints('supplier')
  const customerComplaints = complaints('customer')

  // Schedules: customer × item per month.
  const customers = []
  const custIndex = new Map()
  const items = []
  const itemIndex = new Map()
  const schedule = {}
  for (const [id, g] of Object.entries(GROUPS)) {
    schedule[id] = keys.map((k) => {
      const byKey = new Map()
      for (const r of d[`svs|${k}|${g}`] || []) {
        const code = String(r.partyId || r.partyName).trim()
        if (!custIndex.has(code)) {
          custIndex.set(code, customers.length)
          customers.push(classifyCustomer(String(r.partyName || code), code))
        }
        const desc = String(r.itemDesc || r.itemId).replace(/\s+/g, ' ').trim()
        const ikey = `${id}|${desc.toUpperCase()}`
        if (!itemIndex.has(ikey)) {
          itemIndex.set(ikey, items.length)
          items.push({ name: desc, family: familyOf(desc), div: id })
        }
        const c = custIndex.get(code)
        const i = itemIndex.get(ikey)
        const rk = `${c}|${i}`
        const row = byKey.get(rk) || [c, i, 0, 0]
        row[2] += n(r.scheduleSales)
        row[3] += n(r.actualSales)
        byKey.set(rk, row)
      }
      return [...byKey.values()].filter((r) => r[2] > 0 || r[3] > 0)
    })
  }

  const partial = months[months.length - 1]
  return {
    meta: {
      source: 'EFIT ERP',
      asOf,
      first: keys[0],
      last: keys[keys.length - 1],
      partial: partial.partial ? partial.key : null,
      generated: new Date().toISOString(),
    },
    months: keys,
    weeks: months.map((m) => m.weeks.map(([a, b]) => [a.getDate(), b.getDate()])),
    families: FAMILIES.filter((f, i, all) => all.findIndex((x) => x.id === f.id) === i).map(({ id, name }) => ({ id, name })),
    sales,
    salesWeeks,
    purchase,
    purchaseWeeks,
    breakdowns,
    breakdownWeeks,
    supplierComplaints: supplierComplaints.monthly,
    supplierComplaintWeeks: supplierComplaints.weekly,
    customerComplaints: customerComplaints.monthly,
    customerComplaintWeeks: customerComplaints.weekly,
    customers,
    items,
    schedule,
  }
}

// ------------------------------------------------------------------ main

async function main() {
  const asOf = typeof args['as-of'] === 'string' ? args['as-of'] : ymd(new Date())
  const from = typeof args.from === 'string' ? args.from : '2023-04'
  let raw
  if (typeof args.raw === 'string') {
    raw = JSON.parse(fs.readFileSync(path.resolve(args.raw), 'utf8'))
  } else {
    const base = process.env.ERP_API_BASE
    if (!base) {
      console.error('Set ERP_API_BASE to the ERP API root, for example http://<host>:<port>/api/macurex, or pass --raw <file>.')
      process.exit(1)
    }
    const months = buildPeriods(from, asOf)
    console.log(`Pulling ${months[0].key} to ${months[months.length - 1].key} (as of ${asOf})…`)
    raw = await pull(base, months)
    raw.from = from
    raw.asOf = asOf
    fs.mkdirSync(path.dirname(CACHE), { recursive: true })
    fs.writeFileSync(CACHE, JSON.stringify(raw))
    if (raw.errors.length) {
      console.error(`${raw.errors.length} requests failed, snapshot not written:\n  ${raw.errors.slice(0, 10).join('\n  ')}`)
      process.exit(1)
    }
  }
  const months = buildPeriods(raw.from || from, raw.asOf || asOf)
  const snap = build(raw, months, raw.asOf || asOf)
  fs.mkdirSync(path.dirname(OUT), { recursive: true })
  fs.writeFileSync(OUT, JSON.stringify(snap))
  const kb = (fs.statSync(OUT).size / 1024).toFixed(0)
  console.log(`Wrote ${path.relative(ROOT, OUT)} (${kb} KB): ${snap.months.length} months, ${snap.customers.length} customer accounts, ${snap.items.length} items.`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
