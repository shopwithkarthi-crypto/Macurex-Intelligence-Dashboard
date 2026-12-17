import { motion } from 'framer-motion'
import { Presentation, Search } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { MODULES } from '../../modules/registry'
import { cn } from '../../lib/cn'
import { IconButton } from '../ui/IconButton'
import { AlertsPopover } from './AlertsPopover'
import { BrandMark } from './BrandMark'
import { ThemeSwitch } from './ThemeSwitch'

function NavTabs({ mobile = false }) {
  const { moduleId, goTo } = useApp()
  return (
    <nav aria-label="Modules" className={cn('no-scrollbar flex min-w-0 items-center overflow-x-auto', mobile ? 'gap-0.5 px-2 pb-1.5' : 'h-full gap-0.5')}>
      {MODULES.map((m, i) => {
        const active = m.id === moduleId
        const Icon = m.icon
        return (
          <button
            key={m.id}
            type="button"
            onClick={() => goTo(m.id)}
            aria-current={active ? 'page' : undefined}
            title={`${m.title} (${i + 1})`}
            className={cn(
              'relative flex h-8 shrink-0 items-center gap-1.5 rounded-[5px] px-2.5 text-[12.5px] font-medium transition-colors',
              active ? 'text-mast-ink' : 'text-mast-ink-2 hover:bg-white/[0.05] hover:text-mast-ink',
            )}
          >
            {active && (
              <motion.span
                layoutId={mobile ? 'nav-pill-m' : 'nav-pill'}
                className="absolute inset-0 rounded-[5px] bg-white/[0.1]"
                transition={{ type: 'spring', stiffness: 520, damping: 40 }}
              />
            )}
            <Icon size={14.5} strokeWidth={2} className="relative" />
            <span className={cn('relative', !mobile && !active && 'hidden xl:inline')}>{m.label}</span>
            {active && !mobile && (
              <motion.span layoutId="nav-underline" className="absolute inset-x-2 -bottom-[8px] h-[2px] rounded-full bg-[#3b82f6]" transition={{ type: 'spring', stiffness: 520, damping: 40 }} />
            )}
          </button>
        )
      })}
    </nav>
  )
}

export function Masthead() {
  const { setPaletteOpen, startPresenting, presenting } = useApp()
  return (
    <header className="relative z-30 bg-mast text-mast-ink">
      <div className="flex h-12 items-center gap-3 px-3 sm:px-4">
        <a href="#/overview" className="flex shrink-0 items-center gap-2 rounded-[5px] pr-1" aria-label="Macurex Intelligence home">
          <BrandMark size={24} />
          <span className="flex items-baseline gap-1.5 leading-none">
            <span className="text-[14px] font-semibold tracking-[-0.01em]">Macurex</span>
            <span className="hidden text-[13px] text-mast-ink-2 sm:inline">Intelligence</span>
          </span>
        </a>
        <span className="hidden h-5 w-px bg-mast-line md:block" aria-hidden />
        <div className="hidden h-full min-w-0 flex-1 md:block">
          <NavTabs />
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="hidden h-7 items-center gap-2 rounded-[5px] bg-white/[0.06] pl-2 pr-1.5 text-[12px] text-mast-ink-2 transition-colors hover:bg-white/[0.1] hover:text-mast-ink lg:flex"
            aria-label="Search and jump to"
          >
            <Search size={13} />
            <span>Jump to</span>
            <kbd className="rounded-[3px] bg-white/[0.08] px-1 font-sans text-[10.5px] text-mast-ink-2">Ctrl K</kbd>
          </button>
          <IconButton tone="mast" label="Search and jump to" className="lg:hidden" onClick={() => setPaletteOpen(true)}>
            <Search size={15} />
          </IconButton>
          <AlertsPopover />
          <button
            type="button"
            onClick={startPresenting}
            disabled={presenting}
            className="flex h-7 items-center gap-1.5 rounded-[5px] px-2 text-[12px] font-medium text-mast-ink-2 transition-colors hover:bg-white/[0.08] hover:text-mast-ink disabled:opacity-50"
            title="Full-screen presentation mode"
          >
            <Presentation size={15} />
            <span className="hidden 2xl:inline">Present</span>
          </button>
          <span className="mx-1 hidden h-5 w-px bg-mast-line sm:block" aria-hidden />
          <ThemeSwitch />
        </div>
      </div>
      <div className="md:hidden">
        <NavTabs mobile />
      </div>
    </header>
  )
}
