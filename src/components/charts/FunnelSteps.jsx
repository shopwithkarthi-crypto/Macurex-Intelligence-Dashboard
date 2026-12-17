import { motion, useReducedMotion } from 'framer-motion'
import { fmt, pct } from '../../lib/format'

const RAMP = ['var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--s6)', 'var(--s6)']

/** Ordered stage counts with step conversion. */
export function FunnelSteps({ steps, format = 'num', onSelect, showConversion = true }) {
  const reduce = useReducedMotion()
  const f = fmt[format]
  const max = steps[0]?.value || 1
  return (
    <ol className="flex h-full flex-col justify-evenly">
      {steps.map((s, i) => {
        const conv = i > 0 ? s.value / steps[i - 1].value : null
        const Comp = onSelect ? 'button' : 'div'
        return (
          <li key={s.name}>
            <Comp type={onSelect ? 'button' : undefined} onClick={onSelect ? () => onSelect(s) : undefined} className="group block w-full text-left">
              <div className="mb-0.5 flex items-baseline gap-2 text-[12px]">
                <span className="text-ink-2 group-hover:text-ink">{s.name}</span>
                {showConversion && conv != null && <span className="text-[11px] text-ink-3">{pct(conv, 0)} of previous</span>}
                <span className="ml-auto font-medium text-ink tnum">{f(s.value)}</span>
              </div>
              <div className="h-[9px] rounded-[2px] bg-surface-3/70">
                <motion.div
                  className="h-full rounded-r-[3px] rounded-l-[1px]"
                  style={{ background: RAMP[i] }}
                  initial={reduce ? false : { width: 0 }}
                  animate={{ width: `${(s.value / max) * 100}%` }}
                  transition={{ duration: 0.6, delay: reduce ? 0 : i * 0.05, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            </Comp>
          </li>
        )
      })}
    </ol>
  )
}
