import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { IconButton } from './IconButton'

/** Centered dialog used for expanded charts. */
export function Modal({ open, onClose, title, subtitle, children, actions, width = 'min(1240px, 95vw)' }) {
  const closeRef = useRef(null)
  const lastFocus = useRef(null)

  useEffect(() => {
    if (!open) return
    lastFocus.current = document.activeElement
    const t = setTimeout(() => closeRef.current?.focus(), 30)
    const onKey = (e) => e.key === 'Escape' && (e.stopPropagation(), onClose())
    window.addEventListener('keydown', onKey, true)
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', onKey, true)
      lastFocus.current?.focus?.()
    }
  }, [open, onClose])

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3">
          <motion.div
            className="absolute inset-0 bg-[#020817]/45 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="relative flex max-h-[92dvh] flex-col overflow-hidden rounded-[8px] border border-line bg-surface shadow-pop"
            style={{ width }}
            initial={{ opacity: 0, scale: 0.985, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.985, y: 6 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            <header className="flex shrink-0 items-center gap-3 border-b border-line px-4 py-2.5">
              <div className="min-w-0">
                <h2 className="truncate text-[14px] font-semibold text-ink">{title}</h2>
                {subtitle && <p className="truncate text-[12px] text-ink-3">{subtitle}</p>}
              </div>
              <div className="ml-auto flex items-center gap-1">
                {actions}
                <IconButton ref={closeRef} label="Close" onClick={onClose}>
                  <X size={16} />
                </IconButton>
              </div>
            </header>
            <div className="min-h-0 flex-1 overflow-auto">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
