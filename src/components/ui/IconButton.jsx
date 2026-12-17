import { forwardRef } from 'react'
import { cn } from '../../lib/cn'

export const IconButton = forwardRef(function IconButton({ label, children, className, active, tone = 'surface', ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-7 min-w-7 items-center justify-center gap-1.5 rounded-[5px] px-1.5 text-[12px] transition-colors duration-150',
        tone === 'surface' && 'text-ink-3 hover:bg-surface-3 hover:text-ink',
        tone === 'surface' && active && 'bg-surface-3 text-ink',
        tone === 'mast' && 'text-mast-ink-2 hover:bg-white/8 hover:text-mast-ink',
        tone === 'mast' && active && 'bg-white/10 text-mast-ink',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
})
