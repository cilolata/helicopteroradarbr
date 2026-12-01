import { useState } from "react";
import { FaHelicopter } from "react-icons/fa";
import { useHistoryAircrafts } from "../../queries/useHistoryAircrafts";
import { exportToPdf } from "../../utils/exportPdf";
import { ExportRow } from "../../interfaces/export";
import { API_BASE } from "../../config";

function todayStr() {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Sao_Paulo",
  });
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

export function HistoryTab() {
  const [date, setDate] = useState(todayStr);
  const [exporting, setExporting] = useState(false);
  const { data: dateList = [], isValidating: loading } = useHistoryAircrafts(date, "SP");

  async function handleExportPdf() {
    setExporting(true);
    try {
      const res = await fetch(
        `${API_BASE}/aircrafts/export?date=${date}&city=SP`,
      );
      const rows = (await res.json()) as ExportRow[];
      exportToPdf(rows, date, "SP");
    } catch {
      /* silently ignore */
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      {/* SP-scope notice */}
      <div className="px-4 py-2 flex items-center gap-1.5 border-b border-white/[0.04] bg-black/10">
        <span className="text-gray-600 text-xs shrink-0">ℹ</span>
        <p className="text-xs text-gray-500 leading-snug">
          Registros do município de São Paulo
        </p>
      </div>

      {/* Date controls */}
      <div className="px-3 py-2 bg-black/20 border-b border-white/[0.05] flex flex-col gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={date}
            max={todayStr()}
            onChange={(e) => setDate(e.target.value)}
            className="flex-1 bg-white/5 text-white text-sm rounded-lg px-2 py-1.5
                       border border-white/10 focus:outline-none focus:border-yellow-500/60 cursor-pointer"
          />
          <span className="text-sm text-gray-500 shrink-0 tabular-nums">
            {loading ? "…" : `${dateList.length} voos`}
          </span>
        </div>
        <button
          onClick={handleExportPdf}
          disabled={exporting}
          title="Exportar lista de voos do dia selecionado em PDF"
          className="w-full text-center text-sm bg-yellow-500/10 hover:bg-yellow-500/20
                     text-yellow-400 border border-yellow-500/20 rounded-lg px-2 py-1.5
                     transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {exporting ? "Gerando PDF…" : "⬇ Exportar PDF"}
        </button>
      </div>

      {/* List */}
      {!loading && dateList.length === 0 && (
        <li className="px-4 py-10 text-center text-base text-gray-400">
          Nenhum registro nesta data.
        </li>
      )}
      {dateList.map((ac, index) => (
        <li
          key={`hist-${ac.icao_hex}-${ac.first_seen}-${index}`}
          className="flex items-center gap-3 px-4 py-3"
        >
          <div
            className="w-8 h-8 rounded-full bg-yellow-500/10 ring-1 ring-yellow-500/20
                          flex items-center justify-center shrink-0"
          >
            <FaHelicopter size={12} className="text-yellow-500" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-base truncate leading-tight">
              {ac.last_callsign ?? ac.icao_hex}
              {ac.last_callsign && (
                <span className="ml-1.5 text-sm text-gray-400 font-normal">
                  {ac.icao_hex}
                </span>
              )}
            </p>
            <p className="text-sm text-gray-500 leading-tight mt-0.5">
              {fmtTime(ac.first_seen)} → {fmtTime(ac.last_seen)}
            </p>
          </div>
        </li>
      ))}
    </>
  );
}
