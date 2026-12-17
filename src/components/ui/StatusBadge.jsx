import { CircleCheck, TriangleAlert, OctagonAlert, Info, Clock } from 'lucide-react'
import { cn } from '../../lib/cn'

const MAP = {
  good: { icon: CircleCheck, cls: 'text-good bg-good-soft' },
  warn: { icon: TriangleAlert, cls: 'text-warn bg-warn-soft' },
  crit: { icon: OctagonAlert, cls: 'text-crit bg-crit-soft' },
  info: { icon: Info, cls: 'text-accent-ink bg-accent-soft' },
  idle: { icon: Clock, cls: 'text-ink-2 bg-surface-3' },
}

export function StatusIcon({ tone = 'info', className, size = 13 }) {
  const { icon: Icon, cls } = MAP[tone] || MAP.info
  return <Icon size={size} strokeWidth={2.2} className={cn(cls.split(' ')[0], className)} aria-hidden />
}

export function StatusBadge({ tone = 'info', children, className }) {
  const { icon: Icon, cls } = MAP[tone] || MAP.info
  return (
    <span className={cn('inline-flex h-[20px] items-center gap-1 whitespace-nowrap rounded-[4px] px-1.5 text-[11px] font-medium', cls, className)}>
      <Icon size={12} strokeWidth={2.2} aria-hidden />
      {children}
    </span>
  )
}
