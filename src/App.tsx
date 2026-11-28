import React, { useEffect, useState } from 'react'
import { Map } from './components/Map/Map'
import { HelicopterList } from './components/Sidebar/HelicopterList'
import { AircraftCard } from './components/Map/AircraftPopup'
import { useAircrafts } from './hooks/useAircrafts'
import { useTracking } from './hooks/useTracking'
import { useTrackPath } from './hooks/useTrackPath'
import { useHelipads } from './hooks/useHelipads'

export default function App() {
  const { aircrafts, error } = useAircrafts()
  const { trackedIcao, toggle, clear } = useTracking()
  const trackPath = useTrackPath(aircrafts, trackedIcao)
  const helipads  = useHelipads(aircrafts)

  const [sidebarOpen, setSidebarOpen]               = useState(false)
  const [visibleHelipadIndices, setVisibleHelipadIndices] = useState<Set<number>>(new Set())

  // Auto-show all helipads when they first load
  useEffect(() => {
    if (helipads.length === 0) return
    setVisibleHelipadIndices(new Set(helipads.map((_, i) => i)))
  }, [helipads.length])

  const trackedAircraft = aircrafts.find(a => a.icao_hex === trackedIcao) ?? null

  function toggleHelipad(idx: number) {
    setVisibleHelipadIndices(prev => {
      const next = new Set(prev)
      if (next.has(idx)) next.delete(idx); else next.add(idx)
      return next
    })
  }

  useEffect(() => {
    if (!trackedIcao) return
    if (!aircrafts.some(a => a.icao_hex === trackedIcao)) clear()
  }, [aircrafts, trackedIcao])

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-gray-950">
      {/* Error banner */}
      {error && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-50
                        bg-red-700/90 text-white text-sm px-4 py-2 rounded-lg shadow-lg">
          {error}
        </div>
      )}

      {/* Map — full screen */}
      <Map
        aircrafts={aircrafts}
        helipads={helipads}
        visibleHelipadIndices={visibleHelipadIndices}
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

      {/* Floating panel */}
      <div className={`
        absolute top-3 right-3 bottom-3 w-72 z-30
        transition-transform duration-300 ease-in-out
        md:translate-x-0
        ${sidebarOpen ? 'translate-x-0' : 'translate-x-[calc(100%+12px)] md:translate-x-0'}
      `}>
        <HelicopterList
          aircrafts={aircrafts}
          helipads={helipads}
          trackedIcao={trackedIcao}
          visibleHelipadIndices={visibleHelipadIndices}
          onSelect={toggle}
          onToggleHelipad={toggleHelipad}
        />
      </div>

      {/* Aircraft detail card — bottom left */}
      {trackedAircraft && (
        <AircraftCard ac={trackedAircraft} onClose={clear} />
      )}
    </div>
  )
}
