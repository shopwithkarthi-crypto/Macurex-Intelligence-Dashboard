import { cn } from '../../lib/cn'

/** Marks a figure that is modelled from ERP data rather than read from it. */
export function EstTag({ className, long = false }) {
  return (
    <span
      className={cn('inline-flex h-[16px] shrink-0 items-center rounded-[3px] border border-dashed border-line-strong px-1 text-[10px] font-medium leading-none text-ink-3', className)}
      title="Modelled from ERP sales and purchases. The ERP does not record this figure."
    >
      {long ? 'Modelled' : 'Est.'}
    </span>
  )
}
