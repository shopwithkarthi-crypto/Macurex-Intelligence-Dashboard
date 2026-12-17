import { Building2, CalendarRange, Database, FlaskConical, Landmark, RotateCcw } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { DEFAULT_FILTERS, FYS, periodOptions } from '../../data/core'
import { DEPTS } from '../../data/catalog'
import { AS_OF, ERP, LAST_CLOSED } from '../../data/erp'
import { MODULE_BY_ID } from '../../modules/registry'
import { Dropdown } from '../ui/Dropdown'

const DEPT_OPTIONS = [{ id: 'all', label: 'All divisions' }, ...DEPTS.map((d) => ({ id: d.id, label: d.name, hint: d.erp }))]
const FY_OPTIONS = FYS.map((f) => ({ id: f.id, label: f.label, hint: f.current ? 'Current' : undefined }))

const dateText = (d) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const [cy, cm] = ERP.months[LAST_CLOSED].split('-').map(Number)
const CLOSED_TO = new Date(cy, cm, 0)
const PULLED = `EFIT ERP snapshot taken ${dateText(AS_OF)}; months closed to ${dateText(CLOSED_TO)}.`

const SOURCE = {
  erp: { icon: Database, text: `ERP, to ${CLOSED_TO.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`, title: `Figures read from the ${PULLED}` },
  mixed: { icon: Database, text: 'ERP and modelled', title: `ERP figures from the ${PULLED} Figures tagged Est. or Modelled are estimated from ERP sales and purchases.` },
  model: { icon: FlaskConical, text: 'Modelled from ERP', title: `The ERP holds no shop-floor records. These figures are modelled from ERP sales and purchases (${PULLED})` },
}

export function ContextBar() {
  const { moduleId, filters, setFilter, resetFilters, core, presenting } = useApp()
  const mod = MODULE_BY_ID[moduleId]
  const changed = Object.keys(DEFAULT_FILTERS).some((k) => filters[k] !== DEFAULT_FILTERS[k])
  const src = SOURCE[mod.source] || SOURCE.mixed
  const SrcIcon = src.icon
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4 xl:h-11 xl:flex-nowrap xl:py-0">
      <div className="flex min-w-0 items-baseline gap-3">
        <h1 className="shrink-0 text-[15px] font-semibold tracking-[-0.01em] text-ink">{mod.title}</h1>
        <p className="hidden min-w-0 truncate text-[12px] text-ink-3 lg:block">
          {mod.blurb}. {core.deptName}, {core.periodText}.
        </p>
      </div>
      <div className="flex w-full flex-wrap items-center gap-1.5 sm:ml-auto sm:w-auto sm:flex-nowrap">
        <span
          className="inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-[5px] border border-dashed border-line-strong px-2 text-[11.5px] font-medium text-ink-2"
          title={src.title}
        >
          <SrcIcon size={12.5} className="text-teal" aria-hidden />
          {src.text}
        </span>
        {changed && !presenting && (
          <button type="button" onClick={resetFilters} className="inline-flex h-7 items-center gap-1 rounded-[5px] px-1.5 text-[12px] text-ink-3 hover:bg-surface-3 hover:text-ink" title="Reset filters">
            <RotateCcw size={12.5} />
            <span className="hidden sm:inline">Reset</span>
          </button>
        )}
        <Dropdown label="Period" icon={CalendarRange} value={filters.period} options={periodOptions(filters.fy)} onChange={(v) => setFilter('period', v)} align="right" />
        <Dropdown label="Financial year" icon={Landmark} value={filters.fy} options={FY_OPTIONS} onChange={(v) => setFilter('fy', v)} menuWidth={200} />
        <Dropdown label="Division" icon={Building2} value={filters.dept} options={DEPT_OPTIONS} onChange={(v) => setFilter('dept', v)} menuWidth={220} />
      </div>
    </div>
  )
}
