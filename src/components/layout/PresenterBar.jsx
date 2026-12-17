import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { MODULES } from '../../modules/registry'
import { cn } from '../../lib/cn'

const DWELL = 14 // seconds per module while touring

/** Floating controls for presentation mode: module tour, keyboard navigation. */
export function PresenterBar() {
  const { presenting, stopPresenting, moduleId, goTo, drill, paletteOpen } = useApp()
  const [playing, setPlaying] = useState(true)
  const [idle, setIdle] = useState(false)
  const reduce = useReducedMotion()
  const idx = MODULES.findIndex((m) => m.id === moduleId)
  const step = (d) => goTo(MODULES[(idx + d + MODULES.length) % MODULES.length].id)
  const paused = !playing || !!drill || paletteOpen

  useEffect(() => {
    if (!presenting) return
    setPlaying(true)
  }, [presenting])

  // Controls fade away while the presenter is talking; any movement brings them back
  useEffect(() => {
    if (!presenting) return
    let t
    const wake = () => {
      setIdle(false)
      clearTimeout(t)
      t = setTimeout(() => setIdle(true), 2600)
    }
    wake()
    window.addEventListener('mousemove', wake)
    window.addEventListener('keydown', wake)
    window.addEventListener('touchstart', wake)
    return () => {
      clearTimeout(t)
      window.removeEventListener('mousemove', wake)
      window.removeEventListener('keydown', wake)
      window.removeEventListener('touchstart', wake)
    }
  }, [presenting])

  useEffect(() => {
    if (!presenting || paused) return
    const t = setTimeout(() => step(1), DWELL * 1000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presenting, paused, moduleId])

  useEffect(() => {
    if (!presenting) return
    const onKey = (e) => {
      if (drill || paletteOpen || e.target.closest?.('input, [role="listbox"]')) return
      if (e.key === 'ArrowRight' || e.key === 'PageDown') step(1)
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') step(-1)
      else if (e.key === ' ') {
        e.preventDefault()
        setPlaying((p) => !p)
      } else if (e.key === 'Escape' && !document.fullscreenElement) stopPresenting()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presenting, idx, drill, paletteOpen])

  if (!presenting) return null
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: idle ? 0 : 1, y: idle ? 8 : 0 }}
      transition={{ duration: 0.25 }}
      style={{ pointerEvents: idle ? 'none' : 'auto' }}
      className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-[8px] border border-white/10 bg-[#0a1f44]/92 p-1 text-[#e8eef8] shadow-pop backdrop-blur-md"
      role="toolbar"
      aria-label="Presentation controls"
    >
      <CtlButton label="Previous module" onClick={() => step(-1)}>
        <ChevronLeft size={16} />
      </CtlButton>
      <CtlButton label={playing ? 'Pause tour' : 'Resume tour'} onClick={() => setPlaying((p) => !p)}>
        {playing ? <Pause size={14} /> : <Play size={14} />}
      </CtlButton>
      <div className="flex items-center gap-1 px-1.5">
        {MODULES.map((m, i) => (
          <button key={m.id} type="button" onClick={() => goTo(m.id)} title={m.title} aria-label={m.title} className="group flex h-6 items-center">
            <span className={cn('relative block h-[4px] overflow-hidden rounded-full bg-white/20 transition-[width]', i === idx ? 'w-8' : 'w-3 group-hover:bg-white/40')}>
              {i === idx && (
                <motion.span
                  key={`${m.id}-${paused}`}
                  className="absolute inset-y-0 left-0 rounded-full bg-[#5b9bff]"
                  initial={{ width: paused || reduce ? '100%' : '0%' }}
                  animate={{ width: '100%' }}
                  transition={{ duration: paused || reduce ? 0 : DWELL, ease: 'linear' }}
                />
              )}
              {i < idx && <span className="absolute inset-0 rounded-full bg-white/45" />}
            </span>
          </button>
        ))}
      </div>
      <span className="hidden min-w-[88px] px-1 text-[12px] font-medium sm:inline">{MODULES[idx].label}</span>
      <CtlButton label="Next module" onClick={() => step(1)}>
        <ChevronRight size={16} />
      </CtlButton>
      <span className="mx-0.5 h-5 w-px bg-white/15" />
      <CtlButton label="Exit presentation" onClick={stopPresenting}>
        <X size={15} />
        <span className="hidden pr-1 text-[12px] sm:inline">Exit</span>
      </CtlButton>
    </motion.div>
  )
}

function CtlButton({ label, children, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className="flex h-8 min-w-8 items-center justify-center gap-1 rounded-[6px] px-1.5 text-[#c9d6ec] transition-colors hover:bg-white/10 hover:text-white">
      {children}
    </button>
  )
}
