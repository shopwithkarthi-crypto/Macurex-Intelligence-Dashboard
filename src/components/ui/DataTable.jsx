import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { cn } from '../../lib/cn'

/**
 * Compact, sortable table.
 * columns: [{ key, label, align, format(value,row), render(row), sortValue(row), width, className }]
 */
export function DataTable({ columns, rows, onRowClick, rowKey = 'id', className, maxRows, highlight, dense = true, defaultSort }) {
  const [sort, setSort] = useState(defaultSort || null)
  const sorted = useMemo(() => {
    if (!sort) return rows
    const col = columns.find((c) => c.key === sort.key)
    const get = col?.sortValue || ((r) => r[sort.key])
    return [...rows].sort((a, b) => {
      const va = get(a)
      const vb = get(b)
      const cmp = typeof va === 'string' ? va.localeCompare(vb) : (va ?? 0) - (vb ?? 0)
      return sort.dir === 'asc' ? cmp : -cmp
    })
  }, [rows, sort, columns])
  const shown = maxRows ? sorted.slice(0, maxRows) : sorted

  const toggle = (key) =>
    setSort((s) => (!s || s.key !== key ? { key, dir: 'desc' } : s.dir === 'desc' ? { key, dir: 'asc' } : null))

  return (
    <div className={cn('h-full overflow-auto', className)}>
      <table className="w-full border-separate border-spacing-0 text-[12px]">
        <thead className="sticky top-0 z-[1]">
          <tr>
            {columns.map((c) => {
              const active = sort?.key === c.key
              return (
                <th
                  key={c.key}
                  scope="col"
                  style={c.width ? { width: c.width } : undefined}
                  className={cn(
                    'whitespace-nowrap border-b border-line bg-surface px-2 py-1.5 font-medium text-ink-3 first:pl-0 last:pr-0',
                    c.align === 'right' ? 'text-right' : 'text-left',
                  )}
                  aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  {c.sortable === false ? (
                    c.label
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggle(c.key)}
                      className={cn('inline-flex items-center gap-0.5 rounded-sm hover:text-ink', active && 'text-ink', c.align === 'right' && 'flex-row-reverse')}
                    >
                      {c.label}
                      {active && (sort.dir === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />)}
                    </button>
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {shown.map((r, i) => {
            const clickable = !!onRowClick
            return (
              <tr
                key={r[rowKey] ?? i}
                onClick={clickable ? () => onRowClick(r) : undefined}
                onKeyDown={clickable ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onRowClick(r)) : undefined}
                tabIndex={clickable ? 0 : undefined}
                className={cn(
                  'group/row',
                  clickable && 'cursor-pointer hover:bg-surface-2 focus-visible:bg-surface-2',
                  highlight?.(r) && 'bg-accent-soft',
                )}
              >
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={cn(
                      'whitespace-nowrap border-b border-line/70 px-2 text-ink first:pl-0 last:pr-0',
                      dense ? 'py-[5px]' : 'py-2',
                      c.align === 'right' && 'text-right tnum',
                      c.className,
                    )}
                  >
                    {c.render ? c.render(r) : c.format ? c.format(r[c.key], r) : r[c.key]}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
