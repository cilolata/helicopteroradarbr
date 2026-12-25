import { useState } from 'react'
import { FaEye, FaEyeSlash } from 'react-icons/fa'
import type { Helipad } from '../../interfaces/helipad'
import { useHelipadsQuery } from '../../queries/useHelipadsQuery'
import { useHelipadUiStore } from '../../stores/helipadUiStore'
import { cycleLabel } from '../../utils/helipadUtils'
import { ExternalLink } from '../common/ExternalLink'
import { PermitSection } from '../helipad/PermitSection'

interface SortedHelipad extends Helipad {
  _origIdx: number
}

function sortWeight(hp: Helipad): number {
  if (hp.ctlu.status === 'Deferido') return 2
  if (hp.eiv.status === 'Deferido') return 1
  return 0
}

function bestCycles(hp: Helipad): number {
  if (hp.ctlu.status === 'Deferido') return (hp.ctlu.ciclo_diurno ?? 0) + (hp.ctlu.ciclo_vespertino ?? 0)
  if (hp.eiv.status === 'Deferido') return (hp.eiv.ciclo_diurno ?? 0) + (hp.eiv.ciclo_vespertino ?? 0)
  return 0
}

export function HelipadTab() {
  const { data: helipads = [] } = useHelipadsQuery()
  const { visibleIndices, toggle, toggleAll } = useHelipadUiStore()

  const [search, setSearch] = useState('')
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null)

  const sorted: SortedHelipad[] = helipads
    .map((hp, origIdx) => ({ ...hp, _origIdx: origIdx }))
    .sort((a, b) => {
      const diff = sortWeight(b) - sortWeight(a)
      return diff !== 0 ? diff : bestCycles(b) - bestCycles(a)
    })

  const filtered =
    search.trim() === ''
      ? sorted
      : sorted.filter(
          (hp) =>
            hp.name.toLowerCase().includes(search.toLowerCase()) ||
            hp.address.toLowerCase().includes(search.toLowerCase()),
        )

  return (
    <>
      {/* Search + toggle all */}
      {helipads.length > 0 && (
        <div className="px-3 py-2 bg-gray-200/60 border-b border-[#E0E0E0] shrink-0 flex gap-2">
          <input
            type="text"
            placeholder="Buscar heliponto..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 bg-white text-gray-900 text-sm rounded-lg px-2 py-1.5
                       border border-gray-300 focus:outline-none focus:border-[#6479fd]
                       placeholder-gray-400"
          />
          <button
            type="button"
            onClick={() => toggleAll(helipads.length)}
            title={visibleIndices.size === helipads.length ? 'Ocultar todos' : 'Mostrar todos'}
            className="shrink-0 flex items-center justify-center w-8 h-7 rounded-lg border transition-colors"
            style={
              visibleIndices.size === helipads.length
                ? { background: 'rgba(61,83,207,0.1)', borderColor: '#3d53cf', color: '#3d53cf' }
                : { background: 'white', borderColor: '#E0E0E0', color: '#9ca3af' }
            }
          >
            {visibleIndices.size === helipads.length ? <FaEye size={11} /> : <FaEyeSlash size={11} />}
          </button>
        </div>
      )}

      {/* List */}
      {helipads.length === 0 && (
        <li className="px-4 py-10 text-center text-base text-gray-400">Carregando helipontos...</li>
      )}
      {filtered.length === 0 && helipads.length > 0 && (
        <li className="px-4 py-10 text-center text-base text-gray-400">Nenhum resultado.</li>
      )}

      {filtered.map((hp, index) => {
        const isVisible = visibleIndices.has(hp._origIdx)
        const isExpanded = expandedIdx === hp._origIdx
        const cycles = bestCycles(hp)

        return (
          <li
            key={`pad-${hp._origIdx}-${index}`}
            className="transition-colors border-b border-[#E0E0E0]"
            style={isVisible ? { background: 'rgba(100,121,253,0.07)' } : {}}
          >
            <div className="flex items-center gap-2 px-4 py-2.5">
              <button
                type="button"
                onClick={() => toggle(hp._origIdx)}
                title={isVisible ? 'Ocultar ícone no mapa' : 'Mostrar ícone no mapa'}
                className="shrink-0 w-4 h-4 rounded-full border flex items-center justify-center
                           text-[11px] font-black leading-none transition-colors"
                style={
                  isVisible
                    ? { background: '#3d53cf', borderColor: '#6479fd', color: 'white' }
                    : { background: 'transparent', borderColor: '#d1d5db', color: '#9ca3af' }
                }
              >
                H
              </button>

              <button
                type="button"
                onClick={() => toggle(hp._origIdx)}
                title={isVisible ? 'Ocultar ícone no mapa' : 'Mostrar ícone no mapa'}
                className="min-w-0 flex-1 text-left"
              >
                <p
                  className={`text-sm font-medium truncate leading-tight ${
                    isVisible ? 'text-gray-900' : 'text-gray-500'
                  }`}
                >
                  {hp.name.replace(/^Heliponto\s+/i, '')}
                </p>
                {hp.address && !isExpanded && (
                  <p className="text-xs text-gray-400 truncate leading-tight mt-0.5">{hp.address}</p>
                )}
              </button>

              <div className="shrink-0 flex items-center gap-1.5">
                {hp.ctlu.status === 'Deferido' ? (
                  <div className="text-right">
                    <span className="text-sm font-bold tabular-nums" style={{ color: '#3d53cf' }}>
                      {cycles}
                    </span>
                    <span className="text-[10px] ml-0.5 text-gray-400">ciclos/dia</span>
                  </div>
                ) : hp.eiv.status === 'Deferido' ? (
                  <div className="text-right">
                    <span className="text-sm font-bold tabular-nums" style={{ color: '#6479fd' }}>
                      {cycles}
                    </span>
                    <span className="text-[10px] ml-0.5 text-gray-400">ciclos/dia</span>
                  </div>
                ) : (
                  <span className="text-sm font-bold tabular-nums text-gray-300">—</span>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setExpandedIdx(isExpanded ? null : hp._origIdx)
                  }}
                  title={isExpanded ? 'Recolher detalhes' : 'Ver CTLU, EIV/RIV e ANAC'}
                  className="text-gray-400 hover:text-gray-700 transition-colors"
                >
                  <svg
                    className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              </div>
            </div>

            {isExpanded && (
              <div className="px-4 pb-3 pt-2 space-y-1.5 border-t border-gray-200 bg-gray-200/40">
                {hp.address && <p className="text-sm text-gray-500 leading-snug mb-2">{hp.address}</p>}

                <PermitSection
                  label="CTLU"
                  badge={
                    hp.ctlu.status === 'Deferido' ? (
                      <span className="text-[11px] font-semibold" style={{ color: '#3d53cf' }}>
                        {hp.ctlu.referencia}
                      </span>
                    ) : (
                      <span className="text-gray-400 text-[11px]">Não encontrado</span>
                    )
                  }
                >
                  {hp.ctlu.status === 'Deferido' ? (
                    <div className="flex items-center justify-between">
                      <div className="flex items-baseline gap-1">
                        <span className="text-base font-bold" style={{ color: '#3d53cf' }}>
                          {(hp.ctlu.ciclo_diurno ?? 0) + (hp.ctlu.ciclo_vespertino ?? 0)}
                        </span>
                        <span className="text-[11px] text-gray-500">
                          {cycleLabel(hp.ctlu.ciclo_diurno, hp.ctlu.ciclo_vespertino)}
                        </span>
                      </div>
                      {hp.ctlu.link && <ExternalLink href={hp.ctlu.link}>Pronunciamento ↗</ExternalLink>}
                    </div>
                  ) : (
                    <p className="text-[11px] text-gray-400 leading-snug">Sem pronunciamento — Decreto 58.094/2018</p>
                  )}
                </PermitSection>

                <PermitSection
                  label="EIV/RIV CADES"
                  badge={
                    <span
                      className="text-[11px]"
                      style={{
                        color:
                          hp.eiv.status === 'Deferido'
                            ? '#6479fd'
                            : hp.eiv.status === 'Indeferido'
                              ? '#9236b1'
                              : '#9ca3af',
                        fontWeight: hp.eiv.status !== 'Não encontrada' ? 600 : 400,
                      }}
                    >
                      {hp.eiv.status}
                    </span>
                  }
                >
                  {hp.eiv.status === 'Deferido' && (
                    <div className="flex items-center justify-between">
                      <div className="flex items-baseline gap-1">
                        <span className="text-base font-bold" style={{ color: '#6479fd' }}>
                          {(hp.eiv.ciclo_diurno ?? 0) + (hp.eiv.ciclo_vespertino ?? 0)}
                        </span>
                        <span className="text-[11px] text-gray-500">
                          {cycleLabel(hp.eiv.ciclo_diurno, hp.eiv.ciclo_vespertino)}
                        </span>
                      </div>
                      {hp.eiv.link && <ExternalLink href={hp.eiv.link}>DO ↗</ExternalLink>}
                    </div>
                  )}
                  {hp.eiv.status === 'Indeferido' && hp.eiv.link && (
                    <ExternalLink href={hp.eiv.link}>Publicação DO ↗</ExternalLink>
                  )}
                  {hp.eiv.status !== 'Não encontrada' && hp.eiv.processo && (
                    <p className="text-[11px] text-gray-400 font-mono truncate" title={hp.eiv.processo}>
                      {hp.eiv.processo}
                    </p>
                  )}
                </PermitSection>

                {hp.portaria_anac && (
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <span className="text-[11px] text-gray-400 uppercase tracking-wider">ANAC:</span>
                    {hp.portaria_anac_url ? (
                      <ExternalLink href={hp.portaria_anac_url}>{hp.portaria_anac} ↗</ExternalLink>
                    ) : (
                      <span className="text-[11px] text-gray-400">{hp.portaria_anac}</span>
                    )}
                  </div>
                )}

                {hp.indeferimento?.link && (
                  <div
                    className="rounded-lg p-2 flex items-center justify-between"
                    style={{ border: '1px solid rgba(210,10,46,0.25)' }}
                  >
                    <span className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: '#D20A2E' }}>
                      Indeferimento
                    </span>
                    <ExternalLink href={hp.indeferimento.link}>Documento ↗</ExternalLink>
                  </div>
                )}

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
