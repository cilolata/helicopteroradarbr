import React, { useState } from 'react'
import { FaEye, FaEyeSlash } from 'react-icons/fa'
import { Helipad } from '../../interfaces/helipad'

interface SortedHelipad extends Helipad {
  _origIdx: number
}

function sortWeight(hp: Helipad): number {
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

interface Props {
  helipads:          Helipad[]
  visibleIndices:    Set<number>
  onToggleHelipad:   (idx: number) => void
  onToggleAll:       () => void
}

export function HelipadTab({ helipads, visibleIndices, onToggleHelipad, onToggleAll }: Props) {
  const [search, setSearch]           = useState('')
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null)

  const sorted: SortedHelipad[] = helipads
    .map((hp, origIdx) => ({ ...hp, _origIdx: origIdx }))
    .sort((a, b) => {
      const diff = sortWeight(b) - sortWeight(a)
      return diff !== 0 ? diff : bestCycles(b) - bestCycles(a)
    })

  const filtered = search.trim() === ''
    ? sorted
    : sorted.filter(hp =>
        hp.name.toLowerCase().includes(search.toLowerCase()) ||
        hp.address.toLowerCase().includes(search.toLowerCase())
      )

  return (
    <>
      {/* Search + toggle all */}
      {helipads.length > 0 && (
        <div className="px-3 py-2 bg-black/20 border-b border-white/[0.05] shrink-0 flex gap-2">
          <input
            type="text"
            placeholder="Buscar heliponto..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="flex-1 bg-white/5 text-white text-sm rounded-lg px-2 py-1.5
                       border border-white/10 focus:outline-none focus:border-emerald-500/60
                       placeholder-gray-600"
          />
          <button
            onClick={onToggleAll}
            title={visibleIndices.size === helipads.length ? 'Ocultar todos' : 'Mostrar todos'}
            className={`shrink-0 flex items-center justify-center w-8 h-7 rounded-lg border transition-colors ${
              visibleIndices.size === helipads.length
                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400 hover:bg-emerald-500/30'
                : 'bg-white/5 border-white/10 text-gray-500 hover:border-gray-500 hover:text-gray-300'
            }`}
          >
            {visibleIndices.size === helipads.length ? <FaEye size={11} /> : <FaEyeSlash size={11} />}
          </button>
        </div>
      )}

      {/* List */}
      {helipads.length === 0 && (
        <li className="px-4 py-10 text-center text-base text-gray-400">
          Carregando helipontos...
        </li>
      )}
      {filtered.length === 0 && helipads.length > 0 && (
        <li className="px-4 py-10 text-center text-base text-gray-400">Nenhum resultado.</li>
      )}
      {filtered.map(hp => {
        const isVisible  = visibleIndices.has(hp._origIdx)
        const isExpanded = expandedIdx === hp._origIdx
        const cycles     = bestCycles(hp)

        return (
          <li key={`pad-${hp._origIdx}`} className={`transition-colors ${isVisible ? 'bg-green-900/15' : ''}`}>
            <div className="flex items-center gap-2 px-4 py-2.5">
              <button
                onClick={() => onToggleHelipad(hp._origIdx)}
                title={isVisible ? 'Ocultar ícone no mapa' : 'Mostrar ícone no mapa'}
                className={`shrink-0 w-4 h-4 rounded-full border flex items-center justify-center
                            text-[11px] font-black leading-none transition-colors ${
                  isVisible
                    ? 'bg-emerald-500 border-emerald-300 text-white'
                    : 'bg-transparent border-gray-600 text-gray-500 hover:border-gray-400'
                }`}
              >H</button>

              <button
                onClick={() => onToggleHelipad(hp._origIdx)}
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

              <div className="shrink-0 flex items-center gap-1.5">
                {hp.ctlu.status === 'Deferido' ? (
                  <div className="text-right">
                    <span className="text-sm font-bold tabular-nums text-emerald-400">{cycles}</span>
                    <span className="text-[10px] text-emerald-600 ml-0.5">ciclos/dia</span>
                  </div>
                ) : hp.eiv.status === 'Deferido' ? (
                  <div className="text-right">
                    <span className="text-sm font-bold tabular-nums text-sky-400">{cycles}</span>
                    <span className="text-[10px] text-sky-600 ml-0.5">ciclos/dia</span>
                  </div>
                ) : (
                  <span className="text-sm font-bold tabular-nums text-gray-500">—</span>
                )}
                <button
                  onClick={e => { e.stopPropagation(); setExpandedIdx(isExpanded ? null : hp._origIdx) }}
                  title={isExpanded ? 'Recolher detalhes' : 'Ver CTLU, EIV/RIV e ANAC'}
                  className="text-white/60 hover:text-white transition-colors"
                >
                  <svg className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                    fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              </div>
            </div>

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

                {/* ANAC */}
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
  )
}
