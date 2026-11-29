import React, { useState } from 'react'
import { Marker } from 'react-map-gl/maplibre'
import { Helipad } from '../../interfaces/helipad'
import { helipadsWithinRadius, fmtDist } from '../../utils/helipadUtils'

interface Props {
  hp:             Helipad
  allHelipads:    Helipad[]
  onHide:         () => void
  onToggleLine:   (line: [[number,number],[number,number]]) => void
  activeLineKeys: Set<string>
}


function cycleLabel(diurno: number | null, vesp: number | null): string {
  const d = diurno ?? 0
  const v = vesp ?? 0
  if (d === 0 && v === 0) return '0 ciclos'
  if (v === 0) return `${d} diurno${d !== 1 ? 's' : ''}`
  return `${d}d + ${v}n`
}

export function HelipadMarker({ hp, allHelipads, onHide, onToggleLine, activeLineKeys }: Props) {
  const [showInfo, setShowInfo] = useState(false)

  const ctlu    = hp.ctlu
  const eiv     = hp.eiv
  const nearest = helipadsWithinRadius(hp, allHelipads, 200)

  function toKey(lat1: number, lon1: number, lat2: number, lon2: number) {
    return `${lat1},${lon1},${lat2},${lon2}`
  }

  function makeToggle(n: { lat: number; lon: number }) {
    return (e: React.MouseEvent) => {
      e.stopPropagation()
      e.nativeEvent.stopPropagation()
      e.nativeEvent.stopImmediatePropagation()
      onToggleLine([[hp.lat, hp.lon], [n.lat, n.lon]])
    }
  }

  function lineActive(n: { lat: number; lon: number }) {
    return activeLineKeys.has(toKey(hp.lat, hp.lon, n.lat, n.lon))
  }

  // Marker color: green = CTLU, cyan = EIV only, gray = neither
  const markerColor =
    ctlu.status === 'Deferido'
      ? 'bg-white border-emerald-500 text-emerald-700 shadow-emerald-500/40'
      : eiv.status === 'Deferido'
        ? 'bg-white border-sky-500 text-sky-700 shadow-sky-500/40'
        : 'bg-white border-slate-400 text-slate-600 shadow-slate-400/30'

  return (
    <Marker latitude={hp.lat} longitude={hp.lon} anchor="center" style={{ zIndex: showInfo ? 1000 : 1 }}>
      <div className="relative">
        <button
          onClick={(e) => { e.stopPropagation(); setShowInfo(s => !s) }}
          title="Ver informações deste heliponto"
          className={`w-5 h-5 rounded-full border-2 text-sm font-black
                      flex items-center justify-center hover:brightness-95 shadow-lg cursor-pointer
                      ${markerColor}`}
        >
          H
        </button>

        {showInfo && (
          <div className="absolute bottom-7 left-1/2 -translate-x-1/2 z-[9999] w-64
                          bg-gray-900/95 backdrop-blur-sm border border-white/10
                          rounded-xl shadow-2xl p-3 text-sm pointer-events-auto">

            {/* Header */}
            <div className="flex justify-between items-start gap-2 mb-2">
              <span className="font-semibold text-white leading-tight text-sm">{hp.name}</span>
              <button
                onClick={(e) => { e.stopPropagation(); setShowInfo(false) }}
                title="Fechar"
                className="text-gray-500 hover:text-white shrink-0 leading-none text-base"
              >✕</button>
            </div>

            {hp.address && (
              <p className="text-gray-400 leading-snug mb-2 text-sm">{hp.address}</p>
            )}

            {/* ── CTLU ── */}
            <div className="border border-white/8 rounded-lg p-2 mb-1.5 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold">CTLU</span>
                {ctlu.status === 'Deferido' ? (
                  <span className="text-green-400 text-[11px] font-semibold">{ctlu.referencia}</span>
                ) : (
                  <span className="text-gray-400 text-[11px]">Não encontrado</span>
                )}
              </div>

              {ctlu.status === 'Deferido' ? (
                <div className="flex items-center justify-between">
                  <div className="flex items-baseline gap-1">
                    <strong className="text-green-400 text-base">
                      {(ctlu.ciclo_diurno ?? 0) + (ctlu.ciclo_vespertino ?? 0)}
                    </strong>
                    <span className="text-gray-500 text-[11px]">
                      {cycleLabel(ctlu.ciclo_diurno, ctlu.ciclo_vespertino)}
                    </span>
                  </div>
                  {ctlu.link && (
                    <a
                      href={ctlu.link}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-400 hover:text-blue-300 text-[11px] underline"
                    >Pronunciamento ↗</a>
                  )}
                </div>
              ) : (
                <p className="text-gray-400 text-[11px] leading-snug">
                  Sem pronunciamento — Decreto 58.094/2018
                </p>
              )}
            </div>

            {/* ── EIV/RIV ── */}
            <div className="border border-white/8 rounded-lg p-2 mb-1.5 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold">EIV/RIV CADES</span>
                {eiv.status === 'Deferido' && (
                  <span className="text-cyan-400 text-[11px] font-semibold">Deferido</span>
                )}
                {eiv.status === 'Indeferido' && (
                  <span className="text-orange-400 text-[11px] font-semibold">Indeferido</span>
                )}
                {eiv.status === 'Não encontrada' && (
                  <span className="text-gray-400 text-[11px]">Não encontrada</span>
                )}
              </div>

              {eiv.status === 'Deferido' && (
                <div className="flex items-center justify-between">
                  <div className="flex items-baseline gap-1">
                    <strong className="text-cyan-400 text-base">
                      {(eiv.ciclo_diurno ?? 0) + (eiv.ciclo_vespertino ?? 0)}
                    </strong>
                    <span className="text-gray-500 text-[11px]">
                      {cycleLabel(eiv.ciclo_diurno, eiv.ciclo_vespertino)}
                    </span>
                  </div>
                  {eiv.link && (
                    <a
                      href={eiv.link}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-400 hover:text-blue-300 text-[11px] underline"
                    >DO ↗</a>
                  )}
                </div>
              )}

              {eiv.status === 'Indeferido' && eiv.link && (
                <a
                  href={eiv.link}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="text-blue-400 hover:text-blue-300 text-[11px] underline"
                >Publicação DO ↗</a>
              )}

              {eiv.status !== 'Não encontrada' && eiv.processo && (
                <p className="text-gray-400 text-[11px] font-mono leading-snug truncate" title={eiv.processo}>
                  {eiv.processo}
                </p>
              )}
            </div>

            {/* Indeferimento */}
            {hp.indeferimento?.link && (
              <div className="border border-red-500/20 rounded-lg p-2 mb-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-wider text-red-400/80 font-semibold">Indeferimento</span>
                  <a
                    href={hp.indeferimento.link}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="text-blue-400 hover:text-blue-300 text-[11px] underline"
                  >Documento ↗</a>
                </div>
                {hp.indeferimento.processo && (
                  <p className="text-gray-400 text-[11px] font-mono leading-snug truncate mt-1" title={hp.indeferimento.processo}>
                    {hp.indeferimento.processo}
                  </p>
                )}
              </div>
            )}

            {/* ANAC portaria */}
            {hp.portaria_anac && (
              <div className="flex items-center gap-1.5 mb-1">
                <span className="text-gray-500 text-[11px] uppercase tracking-wider">ANAC:</span>
                {hp.portaria_anac_url ? (
                  <a
                    href={hp.portaria_anac_url}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="text-blue-400 hover:text-blue-300 text-[11px] underline"
                  >{hp.portaria_anac} ↗</a>
                ) : (
                  <span className="text-gray-500 text-[11px]">{hp.portaria_anac}</span>
                )}
              </div>
            )}

            {/* OACI / CIAD */}
            {(hp.oaci || hp.ciad) && (
              <div className="flex gap-3 text-[11px] text-gray-400 font-mono">
                {hp.oaci && <span>OACI: {hp.oaci}</span>}
                {hp.ciad && <span>CIAD: {hp.ciad}</span>}
              </div>
            )}

            {/* Helipontos mais próximos */}
            {nearest.length > 0 && (
              <div className="mt-2 pt-2 border-t border-white/8 space-y-1">
                <span className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold block mb-1">
                  Helipontos em raio de 200 m
                </span>
                {nearest.map((n, idx) => {
                  const active = lineActive(n)
                  return (
                    <button
                      key={idx}
                      onClick={makeToggle(n)}
                      title={active ? 'Remover traçado' : 'Traçar linha até este heliponto'}
                      className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1 transition-colors ${
                        active
                          ? 'bg-yellow-400/15 border border-yellow-400/40'
                          : 'bg-white/5 border border-white/8 hover:bg-white/10'
                      }`}
                    >
                      <span className="text-white text-[11px] leading-snug truncate text-left" title={n.name}>
                        {n.name}
                      </span>
                      <span className="text-yellow-400 text-[11px] font-semibold shrink-0">
                        {fmtDist(n.dist)}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </Marker>
  )
}
