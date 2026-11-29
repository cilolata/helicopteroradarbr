import React, { useEffect, useState } from "react";
import { Map } from "./components/Map/Map";
import { Sidebar } from "./components/Sidebar/Sidebar";
import { AircraftCard } from "./components/Map/AircraftPopup";
import { ErrorBanner } from "./components/common/ErrorBanner";
import { NoticePanel } from "./components/common/NoticePanel";
import { HamburgerButton } from "./components/common/HamburgerButton";
import {
  AircraftProvider,
  useAircraftContext,
} from "./contexts/AircraftContext";
import {
  TrackingProvider,
  useTrackingContext,
} from "./contexts/TrackingContext";
import { HelipadProvider, useHelipadContext } from "./contexts/HelipadContext";
import { useTrackPath } from "./hooks/useTrackPath";

export default function App() {
  return (
    <AircraftProvider>
      <TrackingProvider>
        <HelipadProvider>
          <AppLayout />
        </HelipadProvider>
      </TrackingProvider>
    </AircraftProvider>
  );
}

function AppLayout() {
  const { aircrafts, error } = useAircraftContext();
  const { trackedIcao, toggle, clear } = useTrackingContext();
  const { helipads, visibleIndices, toggleHelipad } = useHelipadContext();
  const trackPath = useTrackPath(aircrafts, trackedIcao);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showNotices, setShowNotices] = useState(true);

  const trackedAircraft =
    aircrafts.find((a) => a.icao_hex === trackedIcao) ?? null;

  useEffect(() => {
    if (!trackedIcao) return;
    if (!aircrafts.some((a) => a.icao_hex === trackedIcao)) clear();
  }, [aircrafts, trackedIcao, clear]);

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

      <HamburgerButton
        open={sidebarOpen}
        onClick={() => setSidebarOpen((o) => !o)}
      />

      {sidebarOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/40 z-20"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div
        className={`
        fixed md:absolute
        left-0 right-0 bottom-0
        md:left-auto md:top-3 md:right-3 md:bottom-36 md:w-72
        h-[72vh] md:h-auto
        z-30 overflow-hidden
        rounded-t-2xl md:rounded-2xl
        transition-transform duration-300 ease-in-out
        ${sidebarOpen ? "translate-y-0" : "translate-y-full"}
        md:translate-y-0
      `}
      >
        <Sidebar />
      </div>

      {showNotices && <NoticePanel onClose={() => setShowNotices(false)} />}

      {trackedAircraft && (
        <div className={sidebarOpen ? "hidden md:block" : undefined}>
          <AircraftCard ac={trackedAircraft} onClose={clear} />
        </div>
      )}
    </div>
  );
}
