import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { buildCore, DEFAULT_FILTERS, isValidPeriod } from '../data/core'
import { buildAlerts } from '../data/insights'
import { MODULES } from '../modules/registry'

const AppContext = createContext(null)

const readHash = () => {
  const id = window.location.hash.replace(/^#\/?/, '')
  return MODULES.some((m) => m.id === id) ? id : 'overview'
}

export function AppProvider({ children }) {
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [moduleId, setModuleId] = useState(readHash)
  const [drill, setDrill] = useState(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [presenting, setPresenting] = useState(false)
  const [readAlerts, setReadAlerts] = useState(() => new Set())

  // hash <-> module
  useEffect(() => {
    const onHash = () => setModuleId(readHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const goTo = useCallback((id) => {
    if (!MODULES.some((m) => m.id === id)) return
    setDrill(null)
    setModuleId(id)
    if (window.location.hash !== `#/${id}`) window.history.replaceState(null, '', `#/${id}`)
  }, [])

  const setFilter = useCallback((key, value) => {
    setFilters((f) => {
      const next = { ...f, [key]: value }
      if (key === 'fy' && !isValidPeriod(next.fy, next.period)) next.period = 'ytd'
      return next
    })
  }, [])

  const resetFilters = useCallback(() => setFilters(DEFAULT_FILTERS), [])

  const core = useMemo(() => buildCore(filters), [filters])
  const alerts = useMemo(() => buildAlerts(core), [core])
  const unread = alerts.filter((a) => !readAlerts.has(a.id)).length

  const markAllRead = useCallback(() => setReadAlerts(new Set(alerts.map((a) => a.id))), [alerts])
  const markRead = useCallback((id) => setReadAlerts((s) => new Set(s).add(id)), [])

  // presentation mode: full screen + module tour
  const startPresenting = useCallback(async () => {
    setDrill(null)
    setPaletteOpen(false)
    setPresenting(true)
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen()
      }
    } catch {
      /* full screen refused: presentation still works in the window */
    }
  }, [])

  const stopPresenting = useCallback(async () => {
    setPresenting(false)
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
    } catch {
      /* ignore */
    }
  }, [])

  useEffect(() => {
    const onFs = () => {
      if (!document.fullscreenElement) setPresenting(false)
    }
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  const value = useMemo(
    () => ({
      filters, setFilter, resetFilters, core,
      moduleId, goTo,
      drill, openDrill: setDrill, closeDrill: () => setDrill(null),
      paletteOpen, setPaletteOpen,
      presenting, startPresenting, stopPresenting,
      alerts, unread, markAllRead, markRead, readAlerts,
    }),
    [filters, setFilter, resetFilters, core, moduleId, goTo, drill, paletteOpen, presenting, startPresenting, stopPresenting, alerts, unread, markAllRead, markRead, readAlerts],
  )
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export const useApp = () => useContext(AppContext)
