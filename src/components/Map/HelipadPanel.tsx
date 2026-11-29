import React, { useState } from 'react'
import { useHelipadsQuery } from '../../queries/useHelipadsQuery'
import { useHelipadUiStore } from '../../stores/helipadUiStore'
import { HelipadTab } from '../Sidebar/HelipadTab'

export function HelipadPanel() {
  const [open, setOpen] = useState(false)

  const { data: helipads = [] } = useHelipadsQuery()
  const visibleCount = useHelipadUiStore((s) => s.visibleIndices.size)

  const hasVisible = visibleCount > 0
  const loaded     = helipads.length > 0

  return (
    // Mobile: left-16 (64 px) leaves room for the hamburger button at left-3
    // Desktop md+: left-3, hamburger is hidden
    <div className="absolute top-3 left-16 md:left-3 z-20 flex flex-col items-start gap-2">

      {/* Toggle button */}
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
