import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { cn } from '../../lib/cn'

const OPTIONS = [
  { id: 'light', label: 'Light theme', icon: Sun },
  { id: 'dark', label: 'Dark theme', icon: Moon },
  { id: 'system', label: 'Match system theme', icon: Monitor },
]

export function ThemeSwitch() {
  const { mode, setMode } = useTheme()
  return (
    <div role="radiogroup" aria-label="Colour theme" className="flex items-center rounded-[6px] bg-white/[0.06] p-0.5">
      {OPTIONS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={mode === id}
          aria-label={label}
          title={label}
          onClick={() => setMode(id)}
          className={cn(
            'flex size-6 items-center justify-center rounded-[4px] transition-colors',
            mode === id ? 'bg-white/[0.14] text-mast-ink' : 'text-mast-ink-2 hover:text-mast-ink',
          )}
        >
          <Icon size={13.5} strokeWidth={2} />
        </button>
      ))}
    </div>
  )
}
