import { useState } from 'react'
import { ChartColumn, Download, Maximize2, Table2 } from 'lucide-react'
import { cn } from '../../lib/cn'
import { downloadCsv } from '../../lib/csv'
import { IconButton } from './IconButton'
import { DataTable } from './DataTable'
import { Modal } from './Modal'
import { useApp } from '../../context/AppContext'
import { AS_OF } from '../../data/erp'
import { EstTag } from './EstTag'

const ERP_AS_OF = AS_OF.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

/**
 * Bento tile. Charts fill the body; `flow` tiles (lists, grids) scroll inside it.
 * table = { columns, rows } enables the table view, CSV download and the data
 * section of the expanded view.
 */
export function Panel({ title, subtitle, className, actions, table, children, legend, flow = false, minH = 'min-h-[300px]', id, est = false }) {
  const [view, setView] = useState('chart')
  const [expanded, setExpanded] = useState(false)
  const { core } = useApp()
  const render = (exp) => (typeof children === 'function' ? children({ expanded: exp }) : children)
  const csv = () =>
    downloadCsv(`macurex-${title}-${core.periodText}`, table.columns, table.rows, est ? `modelled from the EFIT ERP snapshot of ${ERP_AS_OF}` : `EFIT ERP snapshot of ${ERP_AS_OF}`)

  return (
    <section id={id} className={cn('flex min-w-0 flex-col rounded-[6px] border border-line bg-surface shadow-card xl:min-h-0', minH, className)} aria-label={title}>
      <header className="flex h-9 shrink-0 items-center gap-2 pl-3 pr-1.5">
        <h2 className="shrink-0 truncate text-[13px] font-semibold tracking-[-0.005em] text-ink">{title}</h2>
        {est && <EstTag long />}
        {subtitle &&<span className="hidden min-w-0 truncate text-[12px] text-ink-3 sm:inline">{subtitle}</span>}
        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          {actions}
          {table && (
            <IconButton label={view === 'table' ? 'Show chart' : 'Show as table'} active={view === 'table'} onClick={() => setView((v) => (v === 'table' ? 'chart' : 'table'))}>
              {view === 'table' ? <ChartColumn size={14} /> : <Table2 size={14} />}
            </IconButton>
          )}
          {table && (
            <IconButton label="Download CSV" onClick={csv}>
              <Download size={14} />
            </IconButton>
          )}
          <IconButton label="Expand" onClick={() => setExpanded(true)}>
            <Maximize2 size={13.5} />
          </IconButton>
        </div>
      </header>
      {legend && view !== 'table' && <div className="-mt-1 shrink-0 px-3 pb-1.5">{legend}</div>}
      {view === 'table' && table ? (
        <div className="min-h-0 flex-1 px-3 pb-2">
          <DataTable columns={table.columns} rows={table.rows} rowKey={table.rowKey} />
        </div>
      ) : flow ? (
        <div className="min-h-0 flex-1 overflow-auto px-3 pb-2.5">{render(false)}</div>
      ) : (
        <div className="relative min-h-0 flex-1">
          <div className="absolute inset-0 px-2 pb-2">{render(false)}</div>
        </div>
      )}

      <Modal
        open={expanded}
        onClose={() => setExpanded(false)}
        title={title}
        subtitle={`${subtitle ? `${subtitle}. ` : ''}${core.deptName}, ${core.periodText}. ${est ? 'Modelled from ERP sales and purchases.' : `ERP data as of ${ERP_AS_OF}.`}`}
        actions={
          table && (
            <IconButton label="Download CSV" onClick={csv}>
              <Download size={15} />
              <span className="pr-1">CSV</span>
            </IconButton>
          )
        }
      >
        <div className="flex flex-col gap-3 p-4">
          {legend && <div>{legend}</div>}
          <div className={cn('relative', flow ? '' : 'h-[min(56vh,520px)]')}>{flow ? render(true) : <div className="absolute inset-0">{render(true)}</div>}</div>
          {table && (
            <div className="border-t border-line pt-3">
              <h3 className="mb-1 text-[12px] font-semibold text-ink-2">Data</h3>
              <DataTable columns={table.columns} rows={table.rows} rowKey={table.rowKey} dense={false} />
            </div>
          )}
        </div>
      </Modal>
    </section>
  )
}
