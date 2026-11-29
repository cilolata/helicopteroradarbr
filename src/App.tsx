import React, { useEffect, useState } from 'react'
import { Map } from './components/Map/Map'
import { Sidebar } from './components/Sidebar/Sidebar'
import { AircraftCard } from './components/Map/AircraftPopup'
import { ErrorBanner } from './components/common/ErrorBanner'
import { NoticePanel } from './components/common/NoticePanel'
import { AircraftProvider } from './contexts/AircraftContext'
import { TrackingProvider } from './contexts/TrackingContext'
import { HelipadProvider } from './contexts/HelipadContext'
import { useAircraftContext } from './contexts/AircraftContext'
import { useTrackingContext } from './contexts/TrackingContext'
import { useHelipadContext } from './contexts/HelipadContext'
import { useTrackPath } from './hooks/useTrackPath'

export default function App() {
  return (
    <AircraftProvider>
      <TrackingProvider>
        <HelipadProvider>
          <AppLayout />
        </HelipadProvider>
      </TrackingProvider>
    </AircraftProvider>
  )
}

function AppLayout() {
  const { aircrafts, error } = useAircraftContext()
  const { trackedIcao, toggle, clear } = useTrackingContext()
  const { helipads, visibleIndices, toggleHelipad } = useHelipadContext()
  const trackPath = useTrackPath(aircrafts, trackedIcao)

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [showNotices, setShowNotices] = useState(true)

  const trackedAircraft = aircrafts.find(a => a.icao_hex === trackedIcao) ?? null

  useEffect(() => {
    if (!trackedIcao) return
    if (!aircrafts.some(a => a.icao_hex === trackedIcao)) clear()
  }, [aircrafts, trackedIcao])

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-gray-950">
      {error && <ErrorBanner message={error} />}

      <Map
        aircrafts={aircrafts}
        helipads={helipads}
        visibleHelipadIndices={visibleIndices}
        trackedIcao={trackedIcao}
        trackPath={trackPath}
        onSelect={toggle}
        onDeselect={clear}
        onToggleHelipad={toggleHelipad}
      />

      {/* Mobile hamburger */}
      <button
        onClick={() => setSidebarOpen(o => !o)}
        className="md:hidden absolute top-3 left-3 z-30
                   bg-gray-900/90 backdrop-blur-sm text-white p-2.5
                   rounded-xl shadow-lg border border-white/10"
        aria-label="Menu"
        title={sidebarOpen ? 'Fechar painel lateral' : 'Abrir painel lateral'}
      >
        {sidebarOpen
          ? <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          : <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" /></svg>
        }
      </button>

      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/40 z-20"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar panel — bottom sheet on mobile, floating panel on desktop */}
      <div className={`
        fixed md:absolute
        left-0 right-0 bottom-0
        md:left-auto md:top-3 md:right-3 md:bottom-36 md:w-72
        h-[72vh] md:h-auto
        z-30 overflow-hidden
        rounded-t-2xl md:rounded-2xl
        transition-transform duration-300 ease-in-out
        ${sidebarOpen ? 'translate-y-0' : 'translate-y-full'}
        md:translate-y-0
      `}>
        <Sidebar />
      </div>

      {showNotices && <NoticePanel onClose={() => setShowNotices(false)} />}

      {/* Aircraft detail card — hidden on mobile when sidebar is open */}
      {trackedAircraft && (
        <div className={sidebarOpen ? 'hidden md:block' : undefined}>
          <AircraftCard ac={trackedAircraft} onClose={clear} />
        </div>
      )}
    </div>
  )
}
