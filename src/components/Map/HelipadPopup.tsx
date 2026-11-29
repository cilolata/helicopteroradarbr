import React from 'react'
import { Helipad } from '../../interfaces/helipad'
import { NearestHelipad, cycleLabel, helipadLineKey, fmtDist } from '../../utils/helipadUtils'
import { ExternalLink } from '../common/ExternalLink'
import { PermitSection } from '../helipad/PermitSection'

interface Props {
  hp:             Helipad
  nearest:        NearestHelipad[]
  activeLineKeys: Set<string>
  onClose:        () => void
  onToggleLine:   (line: [[number, number], [number, number]]) => void
}

const EIV_BADGE: Record<string, string> = {
  'Deferido':       'text-cyan-400 font-semibold',
  'Indeferido':     'text-orange-400 font-semibold',
  'Não encontrada': 'text-gray-400',
}

export function HelipadPopup({ hp, nearest, activeLineKeys, onClose, onToggleLine }: Props) {
  const { ctlu, eiv } = hp

  function lineActive(n: NearestHelipad) {
    return activeLineKeys.has(helipadLineKey(hp.lat, hp.lon, n.lat, n.lon))
  }

  function handleToggleLine(e: React.MouseEvent, n: NearestHelipad) {
    e.stopPropagation()
    e.nativeEvent.stopPropagation()
    e.nativeEvent.stopImmediatePropagation()
    onToggleLine([[hp.lat, hp.lon], [n.lat, n.lon]])
  }

  return (
    <div className="absolute bottom-7 left-1/2 -translate-x-1/2 z-9999 w-64
                    bg-gray-900/95 backdrop-blur-sm border border-white/10
                    rounded-xl shadow-2xl p-3 text-sm pointer-events-auto">

      <div className="flex justify-between items-start gap-2 mb-2">
        <span className="font-semibold text-white leading-tight text-sm">{hp.name}</span>
        <button
          onClick={(e) => { e.stopPropagation(); onClose() }}
          title="Fechar"
          className="text-gray-500 hover:text-white shrink-0 leading-none text-base"
        >✕</button>
      </div>

      {hp.address && (
        <p className="text-gray-400 leading-snug mb-2 text-sm">{hp.address}</p>
      )}

      <div className="space-y-1.5">
        <PermitSection
          label="CTLU"
          badge={
            ctlu.status === 'Deferido'
              ? <span className="text-green-400 text-[11px] font-semibold">{ctlu.referencia}</span>
              : <span className="text-gray-400 text-[11px]">Não encontrado</span>
          }
        >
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
              {ctlu.link && <ExternalLink href={ctlu.link}>Pronunciamento ↗</ExternalLink>}
            </div>
          ) : (
            <p className="text-gray-400 text-[11px] leading-snug">
              Sem pronunciamento — Decreto 58.094/2018
            </p>
          )}
        </PermitSection>

        <PermitSection
          label="EIV/RIV CADES"
          badge={
            <span className={`text-[11px] ${EIV_BADGE[eiv.status] ?? 'text-gray-400'}`}>
              {eiv.status}
            </span>
          }
        >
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
              {eiv.link && <ExternalLink href={eiv.link}>DO ↗</ExternalLink>}
            </div>
          )}
          {eiv.status === 'Indeferido' && eiv.link && (
            <ExternalLink href={eiv.link}>Publicação DO ↗</ExternalLink>
          )}
          {eiv.status !== 'Não encontrada' && eiv.processo && (
            <p className="text-gray-400 text-[11px] font-mono leading-snug truncate" title={eiv.processo}>
              {eiv.processo}
            </p>
          )}
        </PermitSection>

        {hp.indeferimento?.link && (
          <div className="border border-red-500/20 rounded-lg p-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider text-red-400/80 font-semibold">
                Indeferimento
              </span>
              <ExternalLink href={hp.indeferimento.link}>Documento ↗</ExternalLink>
            </div>
            {hp.indeferimento.processo && (
              <p className="text-gray-400 text-[11px] font-mono leading-snug truncate mt-1"
                 title={hp.indeferimento.processo}>
                {hp.indeferimento.processo}
              </p>
            )}
          </div>
        )}

        {hp.portaria_anac && (
          <div className="flex items-center gap-1.5">
            <span className="text-gray-500 text-[11px] uppercase tracking-wider">ANAC:</span>
            {hp.portaria_anac_url
              ? <ExternalLink href={hp.portaria_anac_url}>{hp.portaria_anac} ↗</ExternalLink>
              : <span className="text-gray-500 text-[11px]">{hp.portaria_anac}</span>
            }
          </div>
        )}

        {(hp.oaci || hp.ciad) && (
          <div className="flex gap-3 text-[11px] text-gray-400 font-mono">
            {hp.oaci && <span>OACI: {hp.oaci}</span>}
            {hp.ciad && <span>CIAD: {hp.ciad}</span>}
          </div>
        )}
      </div>

      {nearest.length > 0 && (
        <div className="mt-2 pt-2 border-t border-white/8 space-y-1">
          <span className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold block mb-1">
            Helipontos em raio de 200 m
          </span>
          {nearest.map((n) => {
            const active = lineActive(n)
            return (
              <button
                key={`${n.lat},${n.lon}`}
                onClick={(e) => handleToggleLine(e, n)}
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
  )
}
