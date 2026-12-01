import React, { useState } from "react";
import { FaHelicopter, FaChevronDown, FaChevronUp } from "react-icons/fa";
import { useLiveAircrafts } from "../../queries/useLiveAircrafts";
import { LiveTab } from "./LiveTab";
import { HistoryTab } from "./HistoryTab";
import { Tab, FOOTERS } from "../../constants/Sidebar";

export function Sidebar() {
  const [tab, setTab] = useState<Tab>("live");
  const [collapsed, setCollapsed] = useState(false);
  const { data: aircrafts = [] } = useLiveAircrafts();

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
  ];

  return (
    <aside
      className="h-full md:h-auto md:max-h-[calc(100vh-5rem)]
                 bg-gray-950/90 backdrop-blur-md rounded-2xl
                 border border-white/[0.07] shadow-2xl flex flex-col overflow-hidden text-white"
    >
      {/* Drag handle — mobile only */}
      <div className="md:hidden flex justify-center pt-2.5 pb-1 shrink-0">
        <div className="w-9 h-1 rounded-full bg-white/20" />
      </div>

      {/* Header — always visible */}
      <header className="px-4 pt-2 md:pt-4 pb-0 shrink-0">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-7 h-7 rounded-lg bg-yellow-400/20 flex items-center justify-center shrink-0">
            <FaHelicopter size={12} className="text-yellow-400" />
          </div>
          <span className="font-bold text-base tracking-wide text-white">
            Radar SP
          </span>
          <button
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? "Expandir painel" : "Minimizar painel"}
            className="ml-auto hidden md:flex w-7 h-7 items-center justify-center rounded-lg
                       text-gray-400 hover:text-white hover:bg-white/10 transition-all"
          >
            {collapsed ? (
              <FaChevronDown size={11} />
            ) : (
              <FaChevronUp size={11} />
            )}
          </button>
        </div>

        {/* Tabs — collapse with content */}
        <div
          className={`overflow-hidden transition-[max-height] duration-300 ease-in-out
                      ${collapsed ? "max-h-0" : "max-h-[48px]"}`}
        >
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
        </div>
      </header>

      {/* Content + footer — collapses bottom to top */}
      <div
        className={`overflow-hidden transition-[max-height] duration-300 ease-in-out flex flex-col flex-1
                    ${collapsed ? "max-h-0" : "max-h-[2000px]"}`}
      >
        <ul className="overflow-y-auto flex-1 divide-y divide-white/[0.04] md:max-h-[calc(100vh-14rem)]">
          {tab === "live" && <LiveTab />}
          {tab === "today" && <HistoryTab />}
        </ul>

        <footer className="px-4 pt-2 pb-2.5 border-t border-white/[0.04] text-center shrink-0 space-y-0.5">
          <p className="text-xs text-gray-400">{FOOTERS[tab]}</p>
          <p className="text-[10px] text-gray-600">
            Fonte: ANAC · Prefeitura SP
          </p>
        </footer>
      </div>
    </aside>
  );
}
