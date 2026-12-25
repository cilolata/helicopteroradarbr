import { useEffect, useState } from 'react'
import { ErrorBanner } from './components/common/ErrorBanner'
import { HamburgerButton } from './components/common/HamburgerButton'
import { HelipadPanel } from './components/Map/HelipadPanel'
import { Map } from './components/Map/Map'
import { Sidebar } from './components/Sidebar/Sidebar'
import { useLandings } from './hooks/useLandings'
import { useTrackPath } from './hooks/useTrackPath'
import { useHelipadsQuery } from './queries/useHelipadsQuery'
import { useLiveAircrafts } from './queries/useLiveAircrafts'
import { useHelipadUiStore } from './stores/helipadUiStore'
import { useTrackingStore } from './stores/trackingStore'

export default function App() {
  return <AppLayout />
}

function AppLayout() {
  const { data: aircrafts = [], error, mutate: refetchAircrafts } = useLiveAircrafts()
  const { data: helipads = [] } = useHelipadsQuery()

  const { trackedIcao, toggle: trackToggle, clear: trackClear } = useTrackingStore()
  const { visibleIndices, toggle: helipadToggle } = useHelipadUiStore()

  const trackPath = useTrackPath(aircrafts, trackedIcao)
  useLandings(helipads, aircrafts)

  const [sidebarOpen, setSidebarOpen] = useState(false)

  useEffect(() => {
    if (!trackedIcao) return
    if (!aircrafts.some((a) => a.icao_hex === trackedIcao)) trackClear()
  }, [aircrafts, trackedIcao, trackClear])

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-gray-950">
      {error && <ErrorBanner message="Sem conexão com o servidor" onRetry={refetchAircrafts} />}

      <Map
        aircrafts={aircrafts}
        helipads={helipads}
        visibleHelipadIndices={visibleIndices}
        trackedIcao={trackedIcao}
        trackPath={trackPath}
        onSelect={trackToggle}
        onDeselect={trackClear}
        onToggleHelipad={helipadToggle}
      />

      <div className="hidden md:block">
        <HelipadPanel.Root>
          <div className="flex items-start gap-2">
            <HelipadPanel.Trigger />
            <HelipadPanel.RouteLegend />
          </div>
          <HelipadPanel.Panel />
        </HelipadPanel.Root>
      </div>

      <HamburgerButton open={sidebarOpen} onClick={() => setSidebarOpen((o) => !o)} />

      {sidebarOpen && (
        <div className="md:hidden fixed inset-0 bg-black/40 z-20" onClick={() => setSidebarOpen(false)} />
      )}

      <div
        className={`
          fixed md:absolute
          left-0 right-0 bottom-0
          md:left-auto md:top-3 md:right-3 md:w-72
          h-[72vh] md:h-auto
          z-30 overflow-hidden
          rounded-t-2xl md:rounded-2xl
          transition-transform duration-300 ease-in-out
          ${sidebarOpen ? 'translate-y-0' : 'translate-y-full'}
          md:translate-y-0
        `}
      >
        <Sidebar.Root>
          <Sidebar.Header />
          <Sidebar.Tabs />
          <Sidebar.Content />
          <Sidebar.Footer />
        </Sidebar.Root>
      </div>
    </div>
  )
}
