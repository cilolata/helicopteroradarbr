import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { LiveTab } from '../components/Sidebar/LiveTab'
import { Aircraft } from '../interfaces/aircraft'

vi.mock('../queries/useLiveAircrafts')
vi.mock('../queries/useHistoryAircrafts')
vi.mock('../stores/trackingStore')

import { useLiveAircrafts } from '../queries/useLiveAircrafts'
import { useHistoryAircrafts } from '../queries/useHistoryAircrafts'
import { useTrackingStore } from '../stores/trackingStore'

const makeAircraft = (overrides: Partial<Aircraft> = {}): Aircraft => ({
  icao_hex: 'E48832',
  callsign: 'PPAIS',
  altitude: 800,
  ground_speed: 60,
  track: 90,
  vert_rate: 0,
  lat: -23.55,
  lon: -46.63,
  on_ground: 0,
  captured_at: new Date().toISOString(),
  type: 'helicopter',
  city: 'SP',
  ...overrides,
})

beforeEach(() => {
  vi.mocked(useLiveAircrafts).mockReturnValue({ data: [], error: undefined } as any)
  vi.mocked(useHistoryAircrafts).mockReturnValue({ data: [], error: undefined } as any)
  vi.mocked(useTrackingStore).mockReturnValue({ trackedIcao: null, toggle: vi.fn(), clear: vi.fn() })
})

// ─── renderização básica ─────────────────────────────────────────────────────

describe('LiveTab — renderização', () => {
  it('exibe mensagem de espera quando lista está vazia', () => {
    render(<LiveTab />)
    expect(screen.getByText('Aguardando dados...')).toBeInTheDocument()
  })

  it('renderiza uma linha por aeronave na lista', () => {
    const list = [
      makeAircraft({ icao_hex: 'AAA111', callsign: 'PP-ABC' }),
      makeAircraft({ icao_hex: 'BBB222', callsign: 'PT-XYZ' }),
    ]
    vi.mocked(useLiveAircrafts).mockReturnValue({ data: list, error: undefined } as any)
    render(<LiveTab />)
    expect(screen.getByText('PP-ABC')).toBeInTheDocument()
    expect(screen.getByText('PT-XYZ')).toBeInTheDocument()
  })

  it('não renderiza conteúdo de helipontos', () => {
    vi.mocked(useLiveAircrafts).mockReturnValue({ data: [makeAircraft()], error: undefined } as any)
    render(<LiveTab />)
    expect(screen.queryByText(/ciclos\/dia/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/CTLU/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Heliponto/i)).not.toBeInTheDocument()
  })

  it('exibe icao_hex quando callsign é null', () => {
    const ac = makeAircraft({ icao_hex: 'E48832', callsign: null })
    vi.mocked(useLiveAircrafts).mockReturnValue({ data: [ac], error: undefined } as any)
    render(<LiveTab />)
    expect(screen.getAllByText('E48832').length).toBeGreaterThanOrEqual(1)
  })

  it('exibe icao_hex como subtítulo', () => {
    const ac = makeAircraft({ icao_hex: 'E48832', callsign: 'PPAIS' })
    vi.mocked(useLiveAircrafts).mockReturnValue({ data: [ac], error: undefined } as any)
    render(<LiveTab />)
    expect(screen.getByText('E48832')).toBeInTheDocument()
  })

  it('renderiza TODAS as aeronaves sem filtragem silenciosa', () => {
    const list = Array.from({ length: 8 }, (_, i) => makeAircraft({ icao_hex: `HEX00${i}`, callsign: `PP-X${i}` }))
    vi.mocked(useLiveAircrafts).mockReturnValue({ data: list, error: undefined } as any)
    render(<LiveTab />)
    list.forEach((ac) => {
      expect(screen.getByText(ac.callsign!)).toBeInTheDocument()
    })
    const rows = screen.getAllByRole('listitem')
    // +1 for the daily-count header row
    expect(rows).toHaveLength(list.length + 1)
  })
})

// ─── interatividade e tracking ───────────────────────────────────────────────

describe('LiveTab — clique e estado de tracking', () => {
  it('clique em aeronave chama toggle com o icao_hex correto', () => {
    const toggleFn = vi.fn()
    vi.mocked(useTrackingStore).mockReturnValue({
      trackedIcao: null,
      toggle: toggleFn,
      clear: vi.fn(),
    })
    const ac = makeAircraft({ icao_hex: 'E48832', callsign: 'PP-AIS' })
    vi.mocked(useLiveAircrafts).mockReturnValue({ data: [ac], error: undefined } as any)

    render(<LiveTab />)
    fireEvent.click(screen.getByText('PP-AIS').closest('li')!)

    expect(toggleFn).toHaveBeenCalledOnce()
    expect(toggleFn).toHaveBeenCalledWith('E48832')
  })

  it('clique em aeronave diferente da rastreada chama toggle com o icao correto', () => {
    const toggleFn = vi.fn()
    vi.mocked(useTrackingStore).mockReturnValue({
      trackedIcao: 'AAA111',
      toggle: toggleFn,
      clear: vi.fn(),
    })
    const list = [
      makeAircraft({ icao_hex: 'AAA111', callsign: 'PP-AAA' }),
      makeAircraft({ icao_hex: 'BBB222', callsign: 'PP-BBB' }),
    ]
    vi.mocked(useLiveAircrafts).mockReturnValue({ data: list, error: undefined } as any)

    render(<LiveTab />)
    fireEvent.click(screen.getByText('PP-BBB').closest('li')!)

    expect(toggleFn).toHaveBeenCalledWith('BBB222')
  })

  it('clique na aeronave já rastreada também chama toggle (para deselecionar)', () => {
    const toggleFn = vi.fn()
    vi.mocked(useTrackingStore).mockReturnValue({
      trackedIcao: 'E48832',
      toggle: toggleFn,
      clear: vi.fn(),
    })
    const ac = makeAircraft({ icao_hex: 'E48832', callsign: 'PP-AIS' })
    vi.mocked(useLiveAircrafts).mockReturnValue({ data: [ac], error: undefined } as any)

    render(<LiveTab />)
    fireEvent.click(screen.getByText('PP-AIS').closest('li')!)

    expect(toggleFn).toHaveBeenCalledWith('E48832')
  })

  it('aeronave rastreada tem destaque de fundo', () => {
    vi.mocked(useTrackingStore).mockReturnValue({
      trackedIcao: 'E48832',
      toggle: vi.fn(),
      clear: vi.fn(),
    })
    const ac = makeAircraft({ icao_hex: 'E48832', callsign: 'PP-AIS' })
    vi.mocked(useLiveAircrafts).mockReturnValue({ data: [ac], error: undefined } as any)

    render(<LiveTab />)
    const style = (screen.getByText('PP-AIS').closest('li') as HTMLElement).style.background
    expect(style).toBeTruthy()
  })

  it('aeronave não rastreada NÃO tem destaque de fundo', () => {
    vi.mocked(useTrackingStore).mockReturnValue({
      trackedIcao: null,
      toggle: vi.fn(),
      clear: vi.fn(),
    })
    const ac = makeAircraft({ icao_hex: 'E48832', callsign: 'PP-AIS' })
    vi.mocked(useLiveAircrafts).mockReturnValue({ data: [ac], error: undefined } as any)

    render(<LiveTab />)
    const style = (screen.getByText('PP-AIS').closest('li') as HTMLElement).style.background
    expect(style).toBeFalsy()
  })

  it('somente a aeronave rastreada tem destaque — as demais ficam sem', () => {
    vi.mocked(useTrackingStore).mockReturnValue({
      trackedIcao: 'AAA111',
      toggle: vi.fn(),
      clear: vi.fn(),
    })
    const list = [
      makeAircraft({ icao_hex: 'AAA111', callsign: 'PP-AAA' }),
      makeAircraft({ icao_hex: 'BBB222', callsign: 'PP-BBB' }),
      makeAircraft({ icao_hex: 'CCC333', callsign: 'PP-CCC' }),
    ]
    vi.mocked(useLiveAircrafts).mockReturnValue({ data: list, error: undefined } as any)

    render(<LiveTab />)

    expect((screen.getByText('PP-AAA').closest('li') as HTMLElement).style.background).toBeTruthy()
    expect((screen.getByText('PP-BBB').closest('li') as HTMLElement).style.background).toBeFalsy()
    expect((screen.getByText('PP-CCC').closest('li') as HTMLElement).style.background).toBeFalsy()
  })

  it('cada linha tem cursor-pointer (clicável)', () => {
    const list = [
      makeAircraft({ icao_hex: 'AAA111', callsign: 'PP-AAA' }),
      makeAircraft({ icao_hex: 'BBB222', callsign: 'PP-BBB' }),
    ]
    vi.mocked(useLiveAircrafts).mockReturnValue({ data: list, error: undefined } as any)
    render(<LiveTab />)

    // header row has no cursor-pointer; only aircraft rows do
    const clickable = screen.getAllByRole('listitem').filter((r) => r.className.includes('cursor-pointer'))
    expect(clickable).toHaveLength(list.length)
  })
})

// ─── exibição de dados numéricos ─────────────────────────────────────────────

describe('LiveTab — altitude e velocidade', () => {
  it('exibe altitude em ft quando disponível', () => {
    const ac = makeAircraft({ altitude: 1200 })
    vi.mocked(useLiveAircrafts).mockReturnValue({ data: [ac], error: undefined } as any)
    render(<LiveTab />)
    expect(screen.getByText('1200 ft')).toBeInTheDocument()
  })

  it('exibe "—" quando altitude é null', () => {
    const ac = makeAircraft({ altitude: null })
    vi.mocked(useLiveAircrafts).mockReturnValue({ data: [ac], error: undefined } as any)
    render(<LiveTab />)
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(1)
  })

  it('exibe velocidade em kt quando disponível', () => {
    const ac = makeAircraft({ ground_speed: 95 })
    vi.mocked(useLiveAircrafts).mockReturnValue({ data: [ac], error: undefined } as any)
    render(<LiveTab />)
    expect(screen.getByText('95 kt')).toBeInTheDocument()
  })

  it('exibe "—" quando ground_speed é null', () => {
    const ac = makeAircraft({ altitude: null, ground_speed: null })
    vi.mocked(useLiveAircrafts).mockReturnValue({ data: [ac], error: undefined } as any)
    render(<LiveTab />)
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(2)
  })
})
