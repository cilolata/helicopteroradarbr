import { createContext, type ReactNode, useContext, useState } from 'react'
import { FaChevronDown, FaChevronUp, FaHelicopter } from 'react-icons/fa'
import { FOOTERS, type Tab } from '../../constants/Sidebar'
import { useLiveAircrafts } from '../../queries/useLiveAircrafts'
import { HelipadTab } from './HelipadTab'
import { LiveTab } from './LiveTab'
import { NoiseTab } from './NoiseTab'

interface SidebarCtx {
  tab: Tab
  setTab: (t: Tab) => void
  collapsed: boolean
  setCollapsed: (c: boolean) => void
}

const SidebarContext = createContext<SidebarCtx | null>(null)

function useSidebar(): SidebarCtx {
  const ctx = useContext(SidebarContext)
  if (!ctx) throw new Error('Sidebar sub-components must be rendered inside <Sidebar.Root>')
  return ctx
}

function Root({ children }: { children: ReactNode }) {
  const [tab, setTab] = useState<Tab>('live')
  const [collapsed, setCollapsed] = useState(false)

  return (
    <SidebarContext.Provider value={{ tab, setTab, collapsed, setCollapsed }}>
      <aside
        className="h-full md:h-auto md:max-h-[calc(100vh-5rem)]
                   bg-gray-100 backdrop-blur-md rounded-2xl
                   border border-[#E0E0E0] shadow-xl flex flex-col overflow-hidden text-gray-900"
      >
        <div className="md:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <div className="w-9 h-1 rounded-full bg-gray-300" />
        </div>
        {children}
      </aside>
    </SidebarContext.Provider>
  )
}

function Header() {
  const { collapsed, setCollapsed } = useSidebar()

  return (
    <header className="px-4 pt-2 md:pt-4 pb-0 shrink-0">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: '#b4e6ef' }}>
          <FaHelicopter size={12} style={{ color: '#3d53cf' }} />
        </div>
        <span className="font-bold text-base tracking-wide text-gray-900">Radar SP</span>
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          title={collapsed ? 'Expandir painel' : 'Minimizar painel'}
          className="ml-auto hidden md:flex w-7 h-7 items-center justify-center rounded-lg
                     text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-all"
        >
          {collapsed ? <FaChevronDown size={11} /> : <FaChevronUp size={11} />}
        </button>
      </div>
    </header>
  )
}

function Tabs() {
  const { tab, setTab, collapsed } = useSidebar()
  const { data: aircrafts = [] } = useLiveAircrafts()

  const tabDefs: { id: Tab; label: string; title: string }[] = [
    {
      id: 'live',
      label: `Ao Vivo${aircrafts.length > 0 ? ` · ${aircrafts.length}` : ''}`,
      title: 'Helicópteros voando agora no município de SP (atualiza a cada 5s)',
    },
    {
      id: 'noise',
      label: 'Ruído',
      title: 'Distritos mais afetados por ruído de helicópteros no dia',
    },
    {
      id: 'helipontos',
      label: 'Helipontos',
      title: 'Helipontos cadastrados na cidade de SP com licenças CTLU e EIV/RIV',
    },
  ]

  return (
    <div
      className={`overflow-hidden transition-[max-height] duration-300 ease-in-out shrink-0
                  ${collapsed ? 'max-h-0' : 'max-h-12'}`}
    >
      <div className="flex gap-1 px-4 pb-3">
        {tabDefs.map((t) => (
          <button
            type="button"
            key={t.id}
            onClick={() => setTab(t.id)}
            title={t.title}
            className={`flex-1 py-1.5 text-sm font-semibold rounded-lg transition-all ${
              tab === t.id ? 'text-white' : 'text-gray-500 hover:text-gray-800'
            }`}
            style={tab === t.id ? { background: '#3d53cf' } : { background: 'transparent' }}
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function Content() {
  const { tab, collapsed } = useSidebar()

  return (
    <div
      className={`overflow-hidden transition-[max-height] duration-300 ease-in-out flex-1 flex flex-col
                  ${collapsed ? 'max-h-0' : 'max-h-[2000px]'}`}
    >
      <ul className="overflow-y-auto flex-1 divide-y divide-gray-100 md:max-h-[calc(100vh-14rem)]">
        {tab === 'live' && <LiveTab />}
        {tab === 'noise' && <NoiseTab />}
        {tab === 'helipontos' && (
          <>
            <div className="px-3 py-2 border-b border-gray-100 bg-gray-50 flex gap-4 items-center shrink-0">
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-[2.5px] rounded-full shrink-0" style={{ background: '#D20A2E' }} />
                <span className="text-[11px] text-gray-500">Rota obrigatória</span>
              </div>
              <div className="flex items-center gap-1.5">
                <svg width="16" height="3" className="shrink-0">
                  <line x1="0" y1="1.5" x2="16" y2="1.5" stroke="#0000CD" strokeWidth="2" strokeDasharray="5 2" />
                </svg>
                <span className="text-[11px] text-gray-500">Rota recomendada</span>
              </div>
              <span className="text-[10px] text-gray-400 ml-auto">DECEA</span>
            </div>
            <HelipadTab />
          </>
        )}
      </ul>
    </div>
  )
}

function Footer() {
  const { tab, collapsed } = useSidebar()

  return (
    <div
      className={`overflow-hidden transition-[max-height] duration-300 ease-in-out shrink-0
                  ${collapsed ? 'max-h-0' : 'max-h-50'}`}
    >
      <footer className="px-4 pt-2 pb-2.5 border-t border-gray-100 text-center space-y-0.5">
        <p className="text-xs text-gray-500">{FOOTERS[tab]}</p>
        {tab !== 'helipontos' && (
          <p className="text-[10px] text-gray-400 leading-relaxed">
            Captação via ADS-B aberto — helicópteros sem transponder ADS-B ou rastreados por MLAT podem não aparecer.
          </p>
        )}
      </footer>
    </div>
  )
}

export const Sidebar = { Root, Header, Tabs, Content, Footer }
