import { useEffect } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { ThemeProvider } from './context/ThemeContext'
import { AppProvider, useApp } from './context/AppContext'
import { MODULES } from './modules/registry'
import { Masthead } from './components/layout/Masthead'
import { ContextBar } from './components/layout/ContextBar'
import { CommandPalette } from './components/layout/CommandPalette'
import { PresenterBar } from './components/layout/PresenterBar'
import { DrillDrawer } from './components/widgets/DrillDrawer'
import { ErrorBoundary } from './components/ui/ErrorBoundary'
import Overview from './modules/Overview'
import Sales from './modules/Sales'
import Purchase from './modules/Purchase'
import Inventory from './modules/Inventory'
import Production from './modules/Production'
import Quality from './modules/Quality'
import Maintenance from './modules/Maintenance'
import Finance from './modules/Finance'
import Dispatch from './modules/Dispatch'

const VIEWS = { overview: Overview, sales: Sales, purchase: Purchase, inventory: Inventory, production: Production, quality: Quality, maintenance: Maintenance, finance: Finance, dispatch: Dispatch }

const isTyping = (el) => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)

function Shell() {
  const { moduleId, goTo, setPaletteOpen, drill, presenting, core } = useApp()

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((o) => !o)
        return
      }
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey || drill) return
      if (document.querySelector('[role="dialog"]')) return
      if (e.key === '/') {
        e.preventDefault()
        setPaletteOpen(true)
      } else if (/^[1-9]$/.test(e.key)) {
        goTo(MODULES[Number(e.key) - 1].id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [goTo, setPaletteOpen, drill])

  useEffect(() => {
    const m = MODULES.find((x) => x.id === moduleId)
    document.title = `${m.title} · Macurex Intelligence`
  }, [moduleId])

  const View = VIEWS[moduleId]
  return (
    <div className="flex min-h-dvh flex-col xl:h-dvh xl:overflow-hidden" data-presenting={presenting || undefined}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2">
        Skip to dashboard
      </a>
      <Masthead />
      <ContextBar />
      <main id="main" className="min-h-0 flex-1 px-3 pb-3 sm:px-4 xl:overflow-y-auto">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={moduleId}
            className="h-full"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -2 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            <ErrorBoundary resetKey={`${moduleId}|${core.key}`}>
              <View />
            </ErrorBoundary>
          </motion.div>
        </AnimatePresence>
      </main>
      <DrillDrawer />
      <CommandPalette />
      <PresenterBar />
    </div>
  )
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <AppProvider>
          <Shell />
        </AppProvider>
      </ThemeProvider>
    </MotionConfig>
  )
}
