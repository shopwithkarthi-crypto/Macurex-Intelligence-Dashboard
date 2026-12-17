import { Swatch } from '../ui/Legend'

/** Shared tooltip: period label, one row per series, optional footer. */
export function ChartTooltip({ active, payload, label, format, formats = {}, footer, hideZero }) {
  if (!active || !payload?.length) return null
  const row = payload[0]?.payload || {}
  const items = payload.filter((p) => p.value != null && p.dataKey !== '__base' && !(hideZero && !p.value))
  return (
    <div className="pointer-events-none min-w-[168px] max-w-[280px] rounded-[6px] border border-line bg-surface px-2.5 py-2 text-[12px] shadow-pop">
      <div className="mb-1 font-semibold text-ink">{row.long || row.name || label}</div>
      {items.map((p) => {
        const f = formats[p.dataKey] || format
        return (
          <div key={p.dataKey} className="flex items-center gap-2 py-[1.5px]">
            <Swatch color={p.payload?.__color?.[p.dataKey] || p.color || p.stroke} type={p.type === 'line' && !p.fill ? 'line' : 'bar'} />
            <span className="text-ink-2">{p.name}</span>
            <span className="ml-auto pl-4 font-medium text-ink tnum">{f(p.value, row)}</span>
          </div>
        )
      })}
      {footer && <div className="mt-1.5 border-t border-line pt-1.5 text-ink-2">{footer(row)}</div>}
    </div>
  )
}
