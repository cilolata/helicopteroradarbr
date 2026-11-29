import React, { useState } from "react";
import { FaHelicopter } from "react-icons/fa";
import { useAircraftContext } from "../../contexts/AircraftContext";
import { useTrackingContext } from "../../contexts/TrackingContext";
import { useHelipadContext } from "../../contexts/HelipadContext";
import { LiveTab } from "./LiveTab";
import { HistoryTab } from "./HistoryTab";
import { HelipadTab } from "./HelipadTab";

type Tab = "live" | "today" | "helipads";

const FOOTERS: Record<Tab, string> = {
  live: "Atualizado a cada 5s · ADS-B · município de SP",
  today: "Histórico por data · município de SP",
  helipads: "Fonte: Prefeitura SP · CTLU/EIV",
};

export function Sidebar() {
  const [tab, setTab] = useState<Tab>("live");

  const { aircrafts } = useAircraftContext();
  const { trackedIcao, toggle } = useTrackingContext();
  const { helipads, visibleIndices, toggleHelipad, toggleAllHelipads } =
    useHelipadContext();

  const tabDefs: { id: Tab; label: string; title: string }[] = [
    {
      id: "live",
      label: `Ao Vivo${aircrafts.length > 0 ? ` · ${aircrafts.length}` : ""}`,
      title:
        "Helicópteros voando agora no município de SP (atualiza a cada 5s)",
    },
    {
      id: "today",
      label: "Histórico",
      title: "Histórico de voos por data — clique para mudar o dia",
    },
    {
      id: "helipads",
      label: `Helipontos${helipads.length > 0 ? ` · ${helipads.length}` : ""}`,
      title: "Helipontos cadastrados na cidade de SP",
    },
  ];

  return (
    <aside
      className="h-full bg-gray-950/90 backdrop-blur-md rounded-2xl
                      border border-white/[0.07] shadow-2xl flex flex-col overflow-hidden text-white"
    >
      {/* Drag handle — mobile only */}
      <div className="md:hidden flex justify-center pt-2.5 pb-1 shrink-0">
        <div className="w-9 h-1 rounded-full bg-white/20" />
      </div>

      {/* Header */}
      <header className="px-4 pt-2 md:pt-4 pb-0 shrink-0">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-7 h-7 rounded-lg bg-yellow-400/20 flex items-center justify-center shrink-0">
            <FaHelicopter size={12} className="text-yellow-400" />
          </div>
          <span className="font-bold text-base tracking-wide text-white">
            Radar
          </span>
          <span className="ml-auto text-sm text-gray-400 tabular-nums">
            ADS-B · SP
          </span>
        </div>

        <div className="flex gap-1 pb-3">
          {tabDefs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              title={t.title}
              className={`flex-1 py-1.5 text-sm font-semibold rounded-lg transition-all ${
                tab === t.id
                  ? "bg-white/10 text-white"
                  : "text-gray-500 hover:text-gray-300 hover:bg-white/5"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {/* Tab content */}
      <ul className="overflow-y-auto flex-1 divide-y divide-white/4">
        {tab === "live" && (
          <LiveTab
            aircrafts={aircrafts}
            trackedIcao={trackedIcao}
            onSelect={toggle}
          />
        )}
        {tab === "today" && <HistoryTab />}
        {tab === "helipads" && (
          <HelipadTab
            helipads={helipads}
            visibleIndices={visibleIndices}
            onToggleHelipad={toggleHelipad}
            onToggleAll={toggleAllHelipads}
          />
        )}
      </ul>

      <footer className="px-4 py-2 text-sm text-gray-400 border-t border-white/4 text-center shrink-0">
        {FOOTERS[tab]}
      </footer>
    </aside>
  );
}
