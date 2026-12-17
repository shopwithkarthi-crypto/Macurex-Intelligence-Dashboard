# Macurex Intelligence

Manufacturing intelligence dashboard for **Macurex Sensors Pvt. Ltd.**, built on the company's own sales and purchase data from the EFIT ERP.

> **Confidential.** The bundled snapshot holds real customer names, items and invoiced values. Anyone who can open the deployed site can read all of it, including in the JavaScript bundle. Deploy it only behind access control (see [Deploy](#deploy-to-vercel)).

## Where the numbers come from

Every screen says which kind of figure it shows. The chip next to the filters reads **ERP**, **ERP and modelled** or **Modelled from ERP**, and individual KPIs and panels carry an **Est.** or **Modelled** tag.

| From the ERP (real) | Modelled from the ERP figures |
|---|---|
| Sales by division (Appliances, Bosch): regular, LC and other invoices, GST | Gross margin, expenses, EBITDA, receivables, payables |
| Customer schedules against invoiced value (Appliances), by customer and item | Production output, OEE, line utilisation, workflow stage counts |
| Purchases by type: in-state, other-state, imports, job work, consumables, capital | Inventory (RM, WIP, FG), stock cover, shortages |
| Breakdown register (raised, closed, open) | Machine health, downtime reasons, MTTR, maintenance schedule |
| Customer and supplier complaints | Rejection rates, defect causes, calibration schedule |
| Customer, item and product family masters | Supplier scorecard (illustrative suppliers), PO status, freight, OTIF |

Modelled figures scale from real monthly sales and purchases, so they move with the business, but the ERP does not record them.

Known gaps in the ERP data:

- **Bosch schedules** are not matched to invoices (the invoiced value against them is recorded as zero or close to it), so schedule adherence is measured for Appliances only. Bosch sales by customer and item are estimated by spreading the real Bosch sales over each month's schedule mix. These rows carry an **Est.** tag.
- **Breakdowns** were entered from Apr 2023 to May 2024 and from Feb 2026. Months without entries show as "Not recorded", not as zero.
- **Supplier complaints** start in Mar 2026. Customer complaint closures are not recorded.

## Refresh the data

The snapshot lives in `src/data/erp/snapshot.json` and is bundled at build time. The app never calls the ERP from the browser. To refresh it, run this from a machine that can reach the ERP API:

```bash
ERP_API_BASE=<ERP API base URL> npm run erp:sync              # Apr 2023 to today
ERP_API_BASE=<ERP API base URL> npm run erp:sync -- --from 2023-04 --as-of 2026-12-17
```

The script caches raw responses in `.erp-cache/` (git-ignored). To rebuild the snapshot from that cache without calling the ERP again, run `node scripts/erp-snapshot.mjs --raw .erp-cache/raw.json`. The customer grouping and product family rules are at the top of `scripts/erp-snapshot.mjs`.

Keep the API URL and any credentials out of the repository: pass them as environment variables only.

## Stack

React 19 + Vite, Tailwind CSS 4, Recharts 3, Framer Motion, Lucide icons. Frontend only.

## Run

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production build in dist/
npm run preview   # serve the build locally
```

Node.js 20.19+ or 22.12+ is required (Vite 8).

## Deploy to Vercel

The project is zero-config on Vercel (`vercel.json` pins the Vite preset, `dist` output and long-lived caching for hashed assets). Because the bundle contains real company data, **turn on Deployment Protection** (Project Settings → Deployment Protection, Vercel Authentication or password protection) for both preview and production before sharing a link.

```bash
npm i -g vercel@latest
vercel          # preview deployment
vercel --prod   # production
```

Routing uses the URL hash (`/#/sales`), so deep links work without rewrites.

## What's inside

| Module | Highlights |
|---|---|
| Executive overview | Sales, schedule adherence, purchases and breakdowns; the manufacturing workflow; sales against last year; division tiles; generated insights |
| Sales | Sales by division against last year, Appliances schedule against invoiced, industries, product families, top customers, unfulfilled schedules |
| Purchase | Purchases by type, purchases as a share of sales, supplier scorecard, open purchase orders |
| Inventory | RM / WIP / FG value, stock ageing, days of cover, shortages and reorders |
| Production | Planned against actual, OEE breakdown and trend, line utilisation, daily output heatmap |
| Quality | Customer and supplier complaints, rejection rate by stage, defect causes, calibration schedule |
| Maintenance | Breakdown register, downtime by reason, machine health grid, maintenance schedule |
| Finance | Revenue, expenses and EBITDA, expense breakdown, margin bridge, receivables ageing, overdue customers |
| Dispatch | Dispatched value by division, schedule fulfilment by customer, unfulfilled schedule lines, fulfilment pipeline, transport modes |

### Interactions

- **Global filters**: period (year to date, halves, quarters, single months), financial year and division. Every chart, KPI, alert and insight recalculates. A single month shows the ERP's four reporting weeks.
- **Drill-downs**: click any KPI card, workflow stage, chart period, product family, customer, supplier, machine or material to open the analytics drawer.
- **Panels**: each tile can switch to a table view, download CSV (marked confidential, with its source), or expand to a full-size view with its data.
- **Alerts**: the bell lists alerts computed from the data, ERP-based ones first; each links to its module.
- **Jump to** (`Ctrl K` or `/`): modules, filters, theme and presentation commands. Keys `1`–`9` switch modules.
- **Themes**: light, dark, or match the system.
- **Presentation mode**: full screen with an automatic module tour. `←` `→` to move, `Space` to pause, `Esc` to exit.

## Project structure

```
scripts/
  erp-snapshot.mjs   pulls the ERP API into src/data/erp/snapshot.json
src/
  data/
    erp/             the ERP snapshot (confidential)
    erp.js           read-only accessors over the snapshot
    core.js          one fact row per financial year, division and month: ERP fields plus modelled ones
    builders.js      per-module KPIs and chart data
    drills.js        drill-down content
    insights.js      alerts and insights
  context/           theme and app state (filters, routing, drawer, presentation)
  components/        layout, UI, charts and widgets
  modules/           one file per dashboard module
```

Currency is shown in Lakhs (L) and Crores (Cr), before GST unless stated. Chart colours use a fixed categorical order checked for colour-blind separation and contrast in both themes; status colours always come with an icon and a label.
