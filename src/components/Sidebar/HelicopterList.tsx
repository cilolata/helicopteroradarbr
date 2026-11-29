import React, { useState } from 'react'
import { FaHelicopter, FaEye, FaEyeSlash } from 'react-icons/fa'
import { Aircraft } from '../../types/aircraft'
import { Helipad } from '../../types/helipad'
import { fmt } from '../../utils/format'
import { useDateAircrafts } from '../../hooks/useDateAircrafts'
import { exportToPdf } from '../../utils/exportPdf'
import { ExportRow } from '../../types/export'
import { API_BASE } from '../../config'

interface Props {
  aircrafts:             Aircraft[]
  helipads:              Helipad[]
  trackedIcao:           string | null
  visibleHelipadIndices: Set<number>
  onSelect:              (icao: string) => void
  onToggleHelipad:       (idx: number) => void
  onToggleAllHelipads:   () => void
}

type Tab = 'live' | 'today' | 'helipads'

function todayStr() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
}

export function HelicopterList({
  aircrafts, helipads, trackedIcao,
  visibleHelipadIndices, onSelect, onToggleHelipad, onToggleAllHelipads,
}: Props) {
  const [tab, setTab]               = useState<Tab>('live')
  const [date, setDate]             = useState(todayStr)
  const [helipadSearch, setSearch]  = useState('')
  const [exporting, setExporting]   = useState(false)
  const [expandedHelipad, setExpanded] = useState<number | null>(null)

  const livelist = aircrafts

  const { aircrafts: dateList, loading } = useDateAircrafts(date, 'SP')

  async function handleExportPdf() {
    setExporting(true)
    try {
      const res  = await fetch(`${API_BASE}/aircrafts/export?date=${date}&city=SP`)
      const rows = await res.json() as ExportRow[]
      exportToPdf(rows, date, 'SP')
    } catch { /* silently ignore */ } finally {
      setExporting(false)
    }
  }

  function fmtTime(iso: string) {
    return new Date(iso).toLocaleTimeString('pt-BR', {
      hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo',
    })
  }

  function sortWeight(hp: Helipad) {
    if (hp.ctlu.status === 'Deferido') return 2
    if (hp.eiv.status === 'Deferido')  return 1
    return 0
  }
  function bestCycles(hp: Helipad): number {
    if (hp.ctlu.status === 'Deferido')
      return (hp.ctlu.ciclo_diurno ?? 0) + (hp.ctlu.ciclo_vespertino ?? 0)
    if (hp.eiv.status === 'Deferido')
      return (hp.eiv.ciclo_diurno ?? 0) + (hp.eiv.ciclo_vespertino ?? 0)
    return 0
  }

  const allHelipads = helipads
    .map((hp, origIdx) => ({ ...hp, _origIdx: origIdx }))
    .sort((a, b) => {
      const wa = sortWeight(a), wb = sortWeight(b)
      if (wb !== wa) return wb - wa
      return bestCycles(b) - bestCycles(a)
    })

  const filteredHelipads = helipadSearch.trim() === ''
    ? allHelipads
    : allHelipads.filter(hp =>
        hp.name.toLowerCase().includes(helipadSearch.toLowerCase()) ||
        hp.address.toLowerCase().includes(helipadSearch.toLowerCase())
      )

  const tabs: { id: Tab; label: string; title: string }[] = [
    { id: 'live',    label: `Ao Vivo${livelist.length > 0 ? ` · ${livelist.length}` : ''}`,             title: 'Helicópteros voando agora no Brasil (atualiza a cada 30s)' },
    { id: 'today',   label: 'Histórico',                                                             title: 'Histórico de voos por data — clique para mudar o dia' },
    { id: 'helipads', label: `Helipontos${helipads.length > 0 ? ` · ${helipads.length}` : ''}`,    title: 'Helipontos cadastrados na cidade de SP' },
  ]

  return (
    <aside className="h-full bg-gray-950/90 backdrop-blur-md rounded-2xl
                      border border-white/[0.07] shadow-2xl flex flex-col overflow-hidden text-white">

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
          <span className="font-bold text-base tracking-wide text-white">Radar</span>
          <span className="ml-auto text-sm text-gray-400 tabular-nums">FR24 · 30s</span>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 pb-3">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              title={t.title}
              className={`flex-1 py-1.5 text-sm font-semibold rounded-lg transition-all ${
                tab === t.id
                  ? 'bg-white/10 text-white'
                  : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {/* Date controls — histórico */}
      {tab === 'today' && (
        <div className="px-3 py-2 bg-black/20 border-y border-white/[0.05] flex flex-col gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={date}
              max={todayStr()}
              onChange={e => setDate(e.target.value)}
              className="flex-1 bg-white/5 text-white text-sm rounded-lg px-2 py-1.5
                         border border-white/10 focus:outline-none focus:border-yellow-500/60 cursor-pointer"
            />
            <span className="text-sm text-gray-500 shrink-0 tabular-nums">
              {loading ? '…' : `${dateList.length} voos`}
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
            {exporting ? 'Gerando PDF…' : '⬇ Exportar PDF'}
          </button>
        </div>
      )}

      {/* Helipad search + toggle all */}
      {tab === 'helipads' && allHelipads.length > 0 && (
        <div className="px-3 py-2 bg-black/20 border-b border-white/[0.05] shrink-0 flex gap-2">
          <input
            type="text"
            placeholder="Buscar heliponto..."
            value={helipadSearch}
            onChange={e => setSearch(e.target.value)}
            className="flex-1 bg-white/5 text-white text-sm rounded-lg px-2 py-1.5
                       border border-white/10 focus:outline-none focus:border-emerald-500/60
                       placeholder-gray-600"
          />
          <button
            onClick={onToggleAllHelipads}
            title={visibleHelipadIndices.size === helipads.length ? 'Ocultar todos' : 'Mostrar todos'}
            className={`shrink-0 flex items-center justify-center w-8 h-7 rounded-lg border transition-colors ${
              visibleHelipadIndices.size === helipads.length
                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400 hover:bg-emerald-500/30'
                : 'bg-white/5 border-white/10 text-gray-500 hover:border-gray-500 hover:text-gray-300'
            }`}
          >
            {visibleHelipadIndices.size === helipads.length
              ? <FaEye size={11} />
              : <FaEyeSlash size={11} />
            }
          </button>
        </div>
      )}

      {/* List */}
      <ul className="overflow-y-auto flex-1 divide-y divide-white/[0.04]">

        {/* AO VIVO */}
        {tab === 'live' && (
          <>
            {livelist.length === 0 && (
              <li className="px-4 py-10 text-center text-base text-gray-400">
                Aguardando dados...
              </li>
            )}
            {livelist.map(ac => {
              const isTracked = trackedIcao === ac.icao_hex
              return (
                <li
                  key={ac.icao_hex}
                  onClick={() => onSelect(ac.icao_hex)}
                  className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors ${
                    isTracked ? 'bg-blue-500/10' : 'hover:bg-white/[0.03]'
                  }`}
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    isTracked
                      ? 'bg-blue-500/20 ring-1 ring-blue-500/50'
                      : 'bg-yellow-400/15 ring-1 ring-yellow-400/20'
                  }`}>
                    <FaHelicopter size={12} className={isTracked ? 'text-blue-400' : 'text-yellow-400'} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-base truncate leading-tight">
                      {ac.callsign ?? ac.icao_hex}
                    </p>
                    <p className="text-sm text-gray-500 truncate leading-tight mt-0.5">
                      {ac.owner ?? ac.icao_hex}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-mono text-sky-400 leading-tight">
                      {ac.altitude != null ? `${ac.altitude}ft` : '—'}
                    </p>
                    <p className="text-sm text-gray-500 leading-tight mt-0.5">
                      {ac.ground_speed != null ? `${ac.ground_speed}kt` : '—'}
                    </p>
                  </div>
                </li>
              )
            })}
          </>
        )}

        {/* HISTÓRICO */}
        {tab === 'today' && (
          <>
            {!loading && dateList.length === 0 && (
              <li className="px-4 py-10 text-center text-base text-gray-400">
                Nenhum registro nesta data.
              </li>
            )}
            {dateList.map(ac => (
              <li
                key={`hist-${ac.icao_hex}`}
                className="flex items-center gap-3 px-4 py-3"
              >
                <div className="w-8 h-8 rounded-full bg-yellow-500/10 ring-1 ring-yellow-500/20
                                flex items-center justify-center shrink-0">
                  <FaHelicopter size={12} className="text-yellow-500" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-base truncate leading-tight">
                    {ac.last_callsign ?? ac.icao_hex}
                    {ac.last_callsign && (
                      <span className="ml-1.5 text-sm text-gray-400 font-normal">{ac.icao_hex}</span>
                    )}
                  </p>
                  <p className="text-sm text-gray-500 leading-tight mt-0.5">
                    {fmtTime(ac.first_seen)} → {fmtTime(ac.last_seen)}
                  </p>
                </div>
              </li>
            ))}
          </>
        )}

        {/* HELIPONTOS */}
        {tab === 'helipads' && (
          <>
            {allHelipads.length === 0 && (
              <li className="px-4 py-10 text-center text-base text-gray-400">
                Carregando helipontos...
              </li>
            )}
            {filteredHelipads.length === 0 && allHelipads.length > 0 && (
              <li className="px-4 py-10 text-center text-base text-gray-400">Nenhum resultado.</li>
            )}
            {filteredHelipads.map((hp) => {
              const originalIdx = hp._origIdx
              const isVisible   = visibleHelipadIndices.has(originalIdx)
              const isExpanded  = expandedHelipad === originalIdx
              return (
                <li
                  key={`pad-${originalIdx}`}
                  className={`transition-colors ${isVisible ? 'bg-green-900/15' : ''}`}
                >
                  {/* Main row */}
                  <div className="flex items-center gap-2 px-4 py-2.5">
                    {/* Toggle visibility button */}
                    <button
                      onClick={() => onToggleHelipad(originalIdx)}
                      title={isVisible ? 'Ocultar ícone no mapa' : 'Mostrar ícone no mapa'}
                      className={`shrink-0 w-4 h-4 rounded-full border flex items-center justify-center
                                  text-[11px] font-black leading-none transition-colors ${
                        isVisible
                          ? 'bg-emerald-500 border-emerald-300 text-white'
                          : 'bg-transparent border-gray-600 text-gray-500 hover:border-gray-400'
                      }`}
                    >H</button>

                    {/* Name — click toggles map visibility */}
                    <button
                      onClick={() => onToggleHelipad(originalIdx)}
                      title={isVisible ? 'Ocultar ícone no mapa' : 'Mostrar ícone no mapa'}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className={`text-sm font-medium truncate leading-tight ${isVisible ? 'text-white' : 'text-gray-400'}`}>
                        {hp.name.replace(/^Heliponto\s+/i, '')}
                      </p>
                      {hp.address && !isExpanded && (
                        <p className="text-sm text-gray-400 truncate leading-tight mt-0.5">{hp.address}</p>
                      )}
                    </button>

                    {/* Right side: ciclos badge + expand arrow */}
                    <div className="shrink-0 flex items-center gap-1.5">
                      {hp.ctlu.status === 'Deferido' ? (
                        <span className="text-sm font-bold tabular-nums text-emerald-400">
                          {bestCycles(hp)}
                        </span>
                      ) : hp.eiv.status === 'Deferido' ? (
                        <span className="text-sm font-bold tabular-nums text-sky-400">
                          {bestCycles(hp)}
                        </span>
                      ) : (
                        <span className="text-sm font-bold tabular-nums text-gray-500">—</span>
                      )}
                      <button
                        onClick={(e) => { e.stopPropagation(); setExpanded(isExpanded ? null : originalIdx) }}
                        title={isExpanded ? 'Recolher detalhes' : 'Ver CTLU, EIV/RIV e ANAC'}
                        className="text-white/60 hover:text-white transition-colors"
                      >
                        <svg
                          className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                          fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {/* Expanded details */}
                  {isExpanded && (
                    <div className="px-4 pb-3 pt-2 space-y-1.5 border-t border-white/[0.04] bg-black/20">
                      {hp.address && (
                        <p className="text-sm text-gray-400 leading-snug mb-2">{hp.address}</p>
                      )}

                      {/* CTLU */}
                      <div className="rounded-lg border border-white/[0.07] p-2 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold">CTLU</span>
                          {hp.ctlu.status === 'Deferido' ? (
                            <span className="text-emerald-400 text-[11px] font-semibold">{hp.ctlu.referencia}</span>
                          ) : (
                            <span className="text-gray-400 text-[11px]">Não encontrado</span>
                          )}
                        </div>
                        {hp.ctlu.status === 'Deferido' ? (
                          <div className="flex items-center justify-between">
                            <div className="flex items-baseline gap-1">
                              <span className="text-base font-bold text-emerald-400">
                                {(hp.ctlu.ciclo_diurno ?? 0) + (hp.ctlu.ciclo_vespertino ?? 0)}
                              </span>
                              <span className="text-[11px] text-gray-500">
                                {(hp.ctlu.ciclo_vespertino ?? 0) > 0
                                  ? `${hp.ctlu.ciclo_diurno}d + ${hp.ctlu.ciclo_vespertino}n`
                                  : `diurno${(hp.ctlu.ciclo_diurno ?? 0) !== 1 ? 's' : ''}`}
                              </span>
                            </div>
                            {hp.ctlu.link && (
                              <a href={hp.ctlu.link} target="_blank" rel="noreferrer"
                                 className="text-[11px] text-blue-400 hover:text-blue-300 underline">
                                Pronunciamento ↗
                              </a>
                            )}
                          </div>
                        ) : (
                          <p className="text-[11px] text-gray-400 leading-snug">
                            Sem pronunciamento — Decreto 58.094/2018
                          </p>
                        )}
                      </div>

                      {/* EIV/RIV */}
                      <div className="rounded-lg border border-white/[0.07] p-2 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold">EIV/RIV CADES</span>
                          {hp.eiv.status === 'Deferido' && (
                            <span className="text-sky-400 text-[11px] font-semibold">Deferido</span>
                          )}
                          {hp.eiv.status === 'Indeferido' && (
                            <span className="text-orange-400 text-[11px] font-semibold">Indeferido</span>
                          )}
                          {hp.eiv.status === 'Não encontrada' && (
                            <span className="text-gray-400 text-[11px]">Não encontrada</span>
                          )}
                        </div>
                        {hp.eiv.status === 'Deferido' && (
                          <div className="flex items-center justify-between">
                            <div className="flex items-baseline gap-1">
                              <span className="text-base font-bold text-sky-400">
                                {(hp.eiv.ciclo_diurno ?? 0) + (hp.eiv.ciclo_vespertino ?? 0)}
                              </span>
                              <span className="text-[11px] text-gray-500">
                                {(hp.eiv.ciclo_vespertino ?? 0) > 0
                                  ? `${hp.eiv.ciclo_diurno}d + ${hp.eiv.ciclo_vespertino}n`
                                  : `diurno${(hp.eiv.ciclo_diurno ?? 0) !== 1 ? 's' : ''}`}
                              </span>
                            </div>
                            {hp.eiv.link && (
                              <a href={hp.eiv.link} target="_blank" rel="noreferrer"
                                 className="text-[11px] text-blue-400 hover:text-blue-300 underline">
                                DO ↗
                              </a>
                            )}
                          </div>
                        )}
                        {hp.eiv.status === 'Indeferido' && hp.eiv.link && (
                          <a href={hp.eiv.link} target="_blank" rel="noreferrer"
                             className="text-[11px] text-blue-400 hover:text-blue-300 underline">
                            Publicação DO ↗
                          </a>
                        )}
                        {hp.eiv.status !== 'Não encontrada' && hp.eiv.processo && (
                          <p className="text-[11px] text-gray-400 font-mono truncate" title={hp.eiv.processo}>
                            {hp.eiv.processo}
                          </p>
                        )}
                      </div>

                      {/* ANAC federal */}
                      {hp.portaria_anac && (
                        <div className="flex items-center gap-1.5 pt-0.5">
                          <span className="text-[11px] text-gray-400 uppercase tracking-wider">ANAC:</span>
                          {hp.portaria_anac_url ? (
                            <a href={hp.portaria_anac_url} target="_blank" rel="noreferrer"
                               className="text-[11px] text-blue-400 hover:text-blue-300 underline">
                              {hp.portaria_anac} ↗
                            </a>
                          ) : (
                            <span className="text-[11px] text-gray-400">{hp.portaria_anac}</span>
                          )}
                        </div>
                      )}

                      {/* Indeferimento */}
                      {hp.indeferimento?.link && (
                        <div className="rounded-lg border border-red-500/20 p-2 flex items-center justify-between">
                          <span className="text-[11px] uppercase tracking-wider text-red-400/80 font-semibold">Indeferimento</span>
                          <a href={hp.indeferimento.link} target="_blank" rel="noreferrer"
                             className="text-[11px] text-blue-400 hover:text-blue-300 underline">
                            Documento ↗
                          </a>
                        </div>
                      )}

                      {/* OACI / CIAD */}
                      {(hp.oaci || hp.ciad) && (
                        <div className="flex gap-3 text-[11px] text-gray-400 font-mono">
                          {hp.oaci && <span>OACI: {hp.oaci}</span>}
                          {hp.ciad && <span>CIAD: {hp.ciad}</span>}
                        </div>
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </>
        )}
      </ul>

      <footer className="px-4 py-2 text-sm text-gray-400 border-t border-white/[0.04] text-center shrink-0">
        Atualizado a cada 30s · ADS-B · Brasil
      </footer>
    </aside>
  )
}
