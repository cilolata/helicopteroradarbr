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
  const [showNotices, setShowNotices]               = useState(true)

  const trackedAircraft = aircrafts.find(a => a.icao_hex === trackedIcao) ?? null

  function toggleHelipad(idx: number) {
    setVisibleHelipadIndices(prev => {
      const next = new Set(prev)
      if (next.has(idx)) next.delete(idx); else next.add(idx)
      return next
    })
  }

  function toggleAllHelipads() {
    setVisibleHelipadIndices(prev =>
      prev.size === helipads.length
        ? new Set()
        : new Set(helipads.map((_, i) => i))
    )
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

      {/* Panel — bottom sheet on mobile, floating panel on desktop */}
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
        <HelicopterList
          aircrafts={aircrafts}
          helipads={helipads}
          trackedIcao={trackedIcao}
          visibleHelipadIndices={visibleHelipadIndices}
          onSelect={toggle}
          onToggleHelipad={toggleHelipad}
          onToggleAllHelipads={toggleAllHelipads}
        />
      </div>

      {/* Notices — desktop only, bottom right */}
      {showNotices && (
        <div className="hidden md:block absolute bottom-3 right-3 z-20 w-72 space-y-1.5">
          <div className="relative bg-gray-950/92 backdrop-blur-md rounded-xl
                          border border-white/[0.07] shadow-2xl p-3 pr-7 space-y-1.5">
            <button
              onClick={() => setShowNotices(false)}
              title="Fechar avisos"
              className="absolute top-2 right-2 text-gray-500 hover:text-white transition-colors text-base leading-none"
            >✕</button>
            <div className="flex gap-1.5 items-start">
              <span className="text-amber-400 text-sm shrink-0 mt-px">⚠</span>
              <p className="text-xs text-amber-300/80 leading-snug">
                Histórico de voos disponível apenas para o município de São Paulo.
              </p>
            </div>
            <div className="flex gap-1.5 items-start">
              <span className="text-gray-500 text-sm shrink-0 mt-px">ℹ</span>
              <p className="text-xs text-gray-400 leading-snug">
                Dados abertos:{' '}
                <span className="text-gray-300">ANAC</span> (registro de aeronaves) e{' '}
                <span className="text-gray-300">Prefeitura de SP</span> (helipontos).
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Aircraft detail card — hidden on mobile when panel is open */}
      {trackedAircraft && (
        <div className={sidebarOpen ? 'hidden md:block' : undefined}>
          <AircraftCard ac={trackedAircraft} onClose={clear} />
        </div>
      )}
    </div>
  )
}
