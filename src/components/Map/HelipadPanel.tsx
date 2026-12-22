import React, { useState } from 'react'
import { useHelipadsQuery } from '../../queries/useHelipadsQuery'
import { useHelipadUiStore } from '../../stores/helipadUiStore'
import { useNoiseUiStore } from '../../stores/noiseUiStore'
import { HelipadTab } from '../Sidebar/HelipadTab'

const BTN_BASE = `flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold
                  backdrop-blur-sm shadow-sm border transition-all`
const BTN_OFF  = `bg-white/90 border-gray-300 text-gray-700 hover:bg-white hover:border-gray-400`

export function HelipadPanel() {
  const [open, setOpen] = useState(false)

  const { data: helipads = [] } = useHelipadsQuery()
  const visibleCount = useHelipadUiStore((s) => s.visibleIndices.size)
  const { showNoise, toggle: toggleNoise } = useNoiseUiStore()

  const hasVisible = visibleCount > 0
  const loaded     = helipads.length > 0

  return (
    <div className="absolute top-3 left-16 md:left-3 z-20 flex flex-col items-start gap-2">

      {/* Buttons row */}
      <div className="flex items-center gap-2">

        {/* Helipontos toggle */}
        <button
          onClick={() => setOpen((o) => !o)}
          title={open ? 'Fechar helipontos' : 'Helipontos cadastrados na cidade de SP'}
          className={`${BTN_BASE} ${
            open || hasVisible
              ? 'bg-emerald-50 border-emerald-400 text-emerald-700 hover:bg-emerald-100'
              : BTN_OFF
          }`}
        >
          <span>Helipontos</span>
          {loaded && (
            <span className={`tabular-nums text-xs font-normal ${
              open || hasVisible ? 'text-emerald-600' : 'text-gray-400'
            }`}>
              {hasVisible ? `${visibleCount}/${helipads.length}` : helipads.length}
            </span>
          )}
        </button>

        {/* Footprint de ruído toggle */}
        <button
          onClick={toggleNoise}
          title={showNoise ? 'Ocultar onda de ruído' : 'Exibir onda de ruído ≥ 70 dB'}
          className={`${BTN_BASE} ${
            showNoise
              ? 'bg-orange-50 border-orange-500 text-orange-700 hover:bg-orange-100'
              : BTN_OFF
          }`}
        >
          Ruído
        </button>

      </div>

      {/* Noise legend */}
      {showNoise && (
        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl
                        bg-white/90 backdrop-blur-sm border border-gray-200 shadow-sm text-xs">
          <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: '#ea580c' }} />
          <span className="text-gray-600">≥ 70 dB · propagação estimada</span>
        </div>
      )}

      {/* Route legend — always visible since routes are always on */}
      <div className="flex flex-col gap-1 px-2.5 py-2 rounded-xl
                      bg-white/90 backdrop-blur-sm border border-gray-200 shadow-sm text-xs">
        <div className="flex items-center gap-2">
          <span className="w-5 h-[2.5px] rounded-full bg-red-700 shrink-0" />
          <span className="text-gray-600">Obrigatória</span>
        </div>
        <div className="flex items-center gap-2">
          <svg width="20" height="3" className="shrink-0">
            <line x1="0" y1="1.5" x2="20" y2="1.5"
              stroke="#1d4ed8" strokeWidth="2" strokeDasharray="5 2" />
          </svg>
          <span className="text-gray-600">Recomendada</span>
        </div>
      </div>

      {/* Helipad panel */}
      {open && (
        <div
          className="w-72 max-w-[calc(100vw-5rem)] max-h-[70vh]
                     bg-white/95 backdrop-blur-md rounded-2xl
                     border border-gray-200 shadow-xl
                     flex flex-col overflow-hidden text-gray-900"
        >
          <div className="flex items-center justify-between px-4 pt-3 pb-2.5 shrink-0
                          border-b border-gray-100">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-gray-900">Helipontos</span>
              {loaded && (
                <span className="text-xs text-gray-400 font-normal">
                  {hasVisible ? `${visibleCount} visíveis de ${helipads.length}` : `${helipads.length} cadastrados`}
                </span>
              )}
            </div>
            <button
              onClick={() => setOpen(false)}
              title="Fechar"
              className="text-gray-400 hover:text-gray-700 transition-colors text-base leading-none ml-2"
            >
              ✕
            </button>
          </div>

          <ul className="overflow-y-auto flex-1 divide-y divide-gray-100">
            <HelipadTab />
          </ul>

          <div className="px-4 py-2 text-xs text-gray-400 border-t border-gray-100
                          text-center shrink-0">
            Fonte: Prefeitura SP · CTLU/EIV
          </div>
        </div>
      )}
    </div>
  )
}
