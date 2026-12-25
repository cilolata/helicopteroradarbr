import { createContext, type ReactNode, useContext, useState } from 'react'
import { useHelipadsQuery } from '../../queries/useHelipadsQuery'
import { useHelipadUiStore } from '../../stores/helipadUiStore'
import { HelipadTab } from '../Sidebar/HelipadTab'

const BTN_BASE = `flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold
                  backdrop-blur-sm shadow-sm border transition-all`
const BTN_OFF = `bg-gray-100 text-gray-700 hover:bg-gray-200`

interface HelipadPanelCtx {
  open: boolean
  setOpen: (o: boolean) => void
  helipadCount: number
  visibleCount: number
  hasVisible: boolean
  loaded: boolean
}

const HelipadPanelContext = createContext<HelipadPanelCtx | null>(null)

function useHelipadPanel(): HelipadPanelCtx {
  const ctx = useContext(HelipadPanelContext)
  if (!ctx) throw new Error('HelipadPanel sub-components must be rendered inside <HelipadPanel.Root>')
  return ctx
}

function Root({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const { data: helipads = [] } = useHelipadsQuery()
  const visibleCount = useHelipadUiStore((s) => s.visibleIndices.size)
  const hasVisible = visibleCount > 0
  const loaded = helipads.length > 0

  return (
    <HelipadPanelContext.Provider
      value={{ open, setOpen, helipadCount: helipads.length, visibleCount, hasVisible, loaded }}
    >
      <div className="absolute top-3 left-16 md:left-3 z-20 flex flex-col items-start gap-2">{children}</div>
    </HelipadPanelContext.Provider>
  )
}

function Trigger() {
  const { open, setOpen, hasVisible, loaded, helipadCount, visibleCount } = useHelipadPanel()

  return (
    <button
      type="button"
      onClick={() => setOpen(!open)}
      title={open ? 'Fechar helipontos' : 'Helipontos cadastrados na cidade de SP'}
      className={`${BTN_BASE} ${BTN_OFF}`}
      style={
        open || hasVisible
          ? { background: '#b4e6ef', borderColor: '#92d9e5', color: '#3d53cf' }
          : { borderColor: '#E0E0E0' }
      }
    >
      <span>Helipontos</span>
      {loaded && (
        <span
          className="tabular-nums text-xs font-normal"
          style={open || hasVisible ? { color: '#3d53cf' } : { color: '#9ca3af' }}
        >
          {hasVisible ? `${visibleCount}/${helipadCount}` : helipadCount}
        </span>
      )}
    </button>
  )
}

function RouteLegend() {
  return (
    <div
      className="flex flex-col gap-1 px-2.5 py-2 rounded-xl
                    bg-gray-100 backdrop-blur-sm border border-[#E0E0E0] shadow-sm text-xs"
    >
      <div className="flex items-center gap-2">
        <span className="w-5 h-[2.5px] rounded-full shrink-0" style={{ background: '#D20A2E' }} />
        <span className="text-gray-600">Rota obrigatória</span>
      </div>
      <div className="flex items-center gap-2">
        <svg width="20" height="3" className="shrink-0">
          <line x1="0" y1="1.5" x2="20" y2="1.5" stroke="#0000CD" strokeWidth="2" strokeDasharray="5 2" />
        </svg>
        <span className="text-gray-600">Rota recomendada</span>
      </div>
      <p className="mt-0.5 text-[10px] text-gray-400">Fonte: DECEA</p>
    </div>
  )
}

function Panel() {
  const { open, setOpen, hasVisible, loaded, helipadCount, visibleCount } = useHelipadPanel()

  if (!open) return null

  return (
    <div
      className="w-72 max-w-[calc(100vw-5rem)] max-h-[70vh]
                   bg-gray-100 backdrop-blur-md rounded-2xl
                   border border-[#E0E0E0] shadow-xl
                   flex flex-col overflow-hidden text-gray-900"
    >
      <div
        className="flex items-center justify-between px-4 pt-3 pb-2.5 shrink-0
                      border-b border-gray-100"
      >
        <div className="flex items-center gap-2">
          <span className="font-bold text-sm text-gray-900">Helipontos</span>
          {loaded && (
            <span className="text-xs text-gray-400 font-normal">
              {hasVisible ? `${visibleCount} visíveis de ${helipadCount}` : `${helipadCount} cadastrados`}
            </span>
          )}
        </div>
        <button
          type="button"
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

      <div
        className="px-4 py-2 text-xs text-gray-400 border-t border-gray-100
                      text-center shrink-0"
      >
        Fonte: GeoSampa · Prefeitura SP
      </div>
    </div>
  )
}

export const HelipadPanel = { Root, Trigger, RouteLegend, Panel }
