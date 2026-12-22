import React, { useState } from 'react'
import { useHelipadsQuery } from '../../queries/useHelipadsQuery'
import { useHelipadUiStore } from '../../stores/helipadUiStore'
import { useRoutesUiStore } from '../../stores/routesUiStore'
import { useNoiseUiStore } from '../../stores/noiseUiStore'
import { NOISE_LEVELS } from '../../utils/noiseFootprint'
import { HelipadTab } from '../Sidebar/HelipadTab'

export function HelipadPanel() {
  const [open, setOpen] = useState(false)

  const { data: helipads = [] } = useHelipadsQuery()
  const visibleCount = useHelipadUiStore((s) => s.visibleIndices.size)
  const { showRoutes, toggle: toggleRoutes } = useRoutesUiStore()
  const { showNoise,  toggle: toggleNoise  } = useNoiseUiStore()

  const hasVisible = visibleCount > 0
  const loaded     = helipads.length > 0

  return (
    // Mobile: left-16 (64 px) leaves room for the hamburger button at left-3
    // Desktop md+: left-3, hamburger is hidden
    <div className="absolute top-3 left-16 md:left-3 z-20 flex flex-col items-start gap-2">

      {/* Buttons row */}
      <div className="flex items-center gap-2">

      {/* Helipontos toggle */}
      <button
        onClick={() => setOpen((o) => !o)}
        title={open ? 'Fechar helipontos' : 'Helipontos cadastrados na cidade de SP'}
        className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold
                    backdrop-blur-sm shadow-lg border transition-all
                    ${open || hasVisible
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/25'
                      : 'bg-gray-900/90 border-white/10 text-white hover:bg-gray-800/90'
                    }`}
      >
        <span>Helipontos</span>
        {loaded && (
          <span className={`tabular-nums text-xs font-normal ${
            open || hasVisible ? 'text-emerald-400' : 'text-gray-400'
          }`}>
            {hasVisible ? `${visibleCount}/${helipads.length}` : helipads.length}
          </span>
        )}
      </button>

      {/* Rotas DECEA toggle */}
      <button
        onClick={toggleRoutes}
        title={showRoutes ? 'Ocultar rotas DECEA' : 'Exibir rotas DECEA'}
        className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold
                    backdrop-blur-sm shadow-lg border transition-all
                    ${showRoutes
                      ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300 hover:bg-cyan-500/25'
                      : 'bg-gray-900/90 border-white/10 text-white hover:bg-gray-800/90'
                    }`}
      >
        Rotas DECEA
      </button>

      {/* Footprint de ruído toggle */}
      <button
        onClick={toggleNoise}
        title={showNoise ? 'Ocultar footprint de ruído' : 'Exibir footprint de ruído dos helicópteros'}
        className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold
                    backdrop-blur-sm shadow-lg border transition-all
                    ${showNoise
                      ? 'bg-red-500/20 border-red-500/50 text-red-300 hover:bg-red-500/25'
                      : 'bg-gray-900/90 border-white/10 text-white hover:bg-gray-800/90'
                    }`}
      >
        Ruído
      </button>

      </div>{/* end buttons row */}

      {/* Noise legend — visible only when noise is on */}
      {showNoise && (
        <div className="flex flex-col gap-1 px-2.5 py-2 rounded-xl
                        bg-gray-900/80 backdrop-blur-sm border border-white/10 shadow-lg text-xs">
          {NOISE_LEVELS.map((l) => (
            <div key={l.db} className="flex items-center gap-2">
              <span
                className="w-3 h-3 rounded-full shrink-0 opacity-80"
                style={{ backgroundColor: l.color }}
              />
              <span className="text-gray-300">{l.label}</span>
            </div>
          ))}
          <span className="text-gray-500 mt-0.5">modelo simplificado (93 dB @ 50 m)</span>
        </div>
      )}

      {/* Route legend — visible only when routes are on */}
      {showRoutes && (
        <div className="flex flex-col gap-1 px-2.5 py-2 rounded-xl
                        bg-gray-900/80 backdrop-blur-sm border border-white/10 shadow-lg text-xs">
          <div className="flex items-center gap-2">
            <span className="w-5 h-[2.5px] rounded-full bg-red-700 shrink-0" />
            <span className="text-gray-300">Obrigatória</span>
          </div>
          <div className="flex items-center gap-2">
            <svg width="20" height="3" className="shrink-0">
              <line x1="0" y1="1.5" x2="20" y2="1.5"
                stroke="#1d4ed8" strokeWidth="2" strokeDasharray="5 2" />
            </svg>
            <span className="text-gray-300">Recomendada</span>
          </div>
        </div>
      )}

      {/* Panel — opens downward from button */}
      {open && (
        <div
          className="w-72 max-w-[calc(100vw-5rem)] max-h-[70vh]
                     bg-gray-950/92 backdrop-blur-md rounded-2xl
                     border border-white/[0.07] shadow-2xl
                     flex flex-col overflow-hidden text-white"
        >
          <div className="flex items-center justify-between px-4 pt-3 pb-2.5 shrink-0
                          border-b border-white/[0.05]">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-white">Helipontos</span>
              {loaded && (
                <span className="text-xs text-gray-400 font-normal">
                  {hasVisible ? `${visibleCount} visíveis de ${helipads.length}` : `${helipads.length} cadastrados`}
                </span>
              )}
            </div>
            <button
              onClick={() => setOpen(false)}
              title="Fechar"
              className="text-gray-500 hover:text-white transition-colors text-base leading-none ml-2"
            >
              ✕
            </button>
          </div>

          <ul className="overflow-y-auto flex-1 divide-y divide-white/[0.04]">
            <HelipadTab />
          </ul>

          <div className="px-4 py-2 text-xs text-gray-500 border-t border-white/[0.04]
                          text-center shrink-0">
            Fonte: Prefeitura SP · CTLU/EIV
          </div>
        </div>
      )}
    </div>
  )
}
