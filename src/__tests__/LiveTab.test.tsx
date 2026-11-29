import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { LiveTab } from '../components/Sidebar/LiveTab'
import { Aircraft } from '../interfaces/aircraft'

vi.mock('../queries/useAircraftsQuery')
vi.mock('../stores/trackingStore')

import { useAircraftsQuery } from '../queries/useAircraftsQuery'
import { useTrackingStore } from '../stores/trackingStore'

const makeAircraft = (overrides: Partial<Aircraft> = {}): Aircraft => ({
  icao_hex: 'E48832', callsign: 'PPAIS', owner: 'TEST OWNER',
  model: 'R44', operator: null, altitude: 800, ground_speed: 60, track: 90,
  vert_rate: 0, lat: -23.55, lon: -46.63, on_ground: 0,
  captured_at: new Date().toISOString(), type: 'helicopter', city: 'SP',
  ...overrides,
})

beforeEach(() => {
  vi.mocked(useAircraftsQuery).mockReturnValue({ data: [], error: null } as any)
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
    vi.mocked(useAircraftsQuery).mockReturnValue({ data: list, error: null } as any)
    render(<LiveTab />)
    expect(screen.getByText('PP-ABC')).toBeInTheDocument()
    expect(screen.getByText('PT-XYZ')).toBeInTheDocument()
  })

  it('não renderiza conteúdo de helipontos', () => {
    vi.mocked(useAircraftsQuery).mockReturnValue({ data: [makeAircraft()], error: null } as any)
    render(<LiveTab />)
    expect(screen.queryByText(/ciclos\/dia/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/CTLU/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Heliponto/i)).not.toBeInTheDocument()
  })

  it('exibe icao_hex quando callsign é null', () => {
    const ac = makeAircraft({ icao_hex: 'E48832', callsign: null })
    vi.mocked(useAircraftsQuery).mockReturnValue({ data: [ac], error: null } as any)
    render(<LiveTab />)
    expect(screen.getByText('E48832')).toBeInTheDocument()
  })

  it('exibe owner como subtítulo quando disponível', () => {
    const ac = makeAircraft({ owner: 'HELIBRAS LTDA' })
    vi.mocked(useAircraftsQuery).mockReturnValue({ data: [ac], error: null } as any)
    render(<LiveTab />)
    expect(screen.getByText('HELIBRAS LTDA')).toBeInTheDocument()
  })

  it('renderiza TODAS as aeronaves sem filtragem silenciosa', () => {
    const list = Array.from({ length: 8 }, (_, i) =>
      makeAircraft({ icao_hex: `HEX00${i}`, callsign: `PP-X${i}` })
    )
    vi.mocked(useAircraftsQuery).mockReturnValue({ data: list, error: null } as any)
    render(<LiveTab />)
    list.forEach((ac) => {
      expect(screen.getByText(ac.callsign!)).toBeInTheDocument()
    })
    // número de linhas li (exclui o "Aguardando") deve bater com o total
    const rows = screen.getAllByRole('listitem')
    expect(rows).toHaveLength(list.length)
  })
})

// ─── interatividade e tracking ───────────────────────────────────────────────

describe('LiveTab — clique e estado de tracking', () => {
  it('clique em aeronave chama toggle com o icao_hex correto', () => {
    const toggleFn = vi.fn()
    vi.mocked(useTrackingStore).mockReturnValue({
      trackedIcao: null, toggle: toggleFn, clear: vi.fn()
    })
    const ac = makeAircraft({ icao_hex: 'E48832', callsign: 'PP-AIS' })
    vi.mocked(useAircraftsQuery).mockReturnValue({ data: [ac], error: null } as any)

    render(<LiveTab />)
    fireEvent.click(screen.getByText('PP-AIS').closest('li')!)

    expect(toggleFn).toHaveBeenCalledOnce()
    expect(toggleFn).toHaveBeenCalledWith('E48832')
  })

  it('clique em aeronave diferente da rastreada chama toggle com o icao correto', () => {
    const toggleFn = vi.fn()
    vi.mocked(useTrackingStore).mockReturnValue({
      trackedIcao: 'AAA111', toggle: toggleFn, clear: vi.fn()
    })
    const list = [
      makeAircraft({ icao_hex: 'AAA111', callsign: 'PP-AAA' }),
      makeAircraft({ icao_hex: 'BBB222', callsign: 'PP-BBB' }),
    ]
    vi.mocked(useAircraftsQuery).mockReturnValue({ data: list, error: null } as any)

    render(<LiveTab />)
    fireEvent.click(screen.getByText('PP-BBB').closest('li')!)

    expect(toggleFn).toHaveBeenCalledWith('BBB222')
  })

  it('clique na aeronave já rastreada também chama toggle (para deselecionar)', () => {
    const toggleFn = vi.fn()
    vi.mocked(useTrackingStore).mockReturnValue({
      trackedIcao: 'E48832', toggle: toggleFn, clear: vi.fn()
    })
    const ac = makeAircraft({ icao_hex: 'E48832', callsign: 'PP-AIS' })
    vi.mocked(useAircraftsQuery).mockReturnValue({ data: [ac], error: null } as any)

    render(<LiveTab />)
    fireEvent.click(screen.getByText('PP-AIS').closest('li')!)

    expect(toggleFn).toHaveBeenCalledWith('E48832')
  })

  it('aeronave rastreada tem classe de destaque azul', () => {
    vi.mocked(useTrackingStore).mockReturnValue({
      trackedIcao: 'E48832', toggle: vi.fn(), clear: vi.fn()
    })
    const ac = makeAircraft({ icao_hex: 'E48832', callsign: 'PP-AIS' })
    vi.mocked(useAircraftsQuery).mockReturnValue({ data: [ac], error: null } as any)

    render(<LiveTab />)
    expect(screen.getByText('PP-AIS').closest('li')!.className).toContain('bg-blue-500/10')
  })

  it('aeronave não rastreada NÃO tem destaque azul', () => {
    vi.mocked(useTrackingStore).mockReturnValue({
      trackedIcao: null, toggle: vi.fn(), clear: vi.fn()
    })
    const ac = makeAircraft({ icao_hex: 'E48832', callsign: 'PP-AIS' })
    vi.mocked(useAircraftsQuery).mockReturnValue({ data: [ac], error: null } as any)

    render(<LiveTab />)
    expect(screen.getByText('PP-AIS').closest('li')!.className).not.toContain('bg-blue-500/10')
  })

  it('somente a aeronave rastreada tem destaque — as demais ficam sem', () => {
    vi.mocked(useTrackingStore).mockReturnValue({
      trackedIcao: 'AAA111', toggle: vi.fn(), clear: vi.fn()
    })
    const list = [
      makeAircraft({ icao_hex: 'AAA111', callsign: 'PP-AAA' }),
      makeAircraft({ icao_hex: 'BBB222', callsign: 'PP-BBB' }),
      makeAircraft({ icao_hex: 'CCC333', callsign: 'PP-CCC' }),
    ]
    vi.mocked(useAircraftsQuery).mockReturnValue({ data: list, error: null } as any)

    render(<LiveTab />)

    expect(screen.getByText('PP-AAA').closest('li')!.className).toContain('bg-blue-500/10')
    expect(screen.getByText('PP-BBB').closest('li')!.className).not.toContain('bg-blue-500/10')
    expect(screen.getByText('PP-CCC').closest('li')!.className).not.toContain('bg-blue-500/10')
  })

  it('cada linha tem cursor-pointer (clicável)', () => {
    const list = [
      makeAircraft({ icao_hex: 'AAA111', callsign: 'PP-AAA' }),
      makeAircraft({ icao_hex: 'BBB222', callsign: 'PP-BBB' }),
    ]
    vi.mocked(useAircraftsQuery).mockReturnValue({ data: list, error: null } as any)
    render(<LiveTab />)

    screen.getAllByRole('listitem').forEach((row) => {
      expect(row.className).toContain('cursor-pointer')
    })
  })
})

// ─── exibição de dados numéricos ─────────────────────────────────────────────

describe('LiveTab — altitude e velocidade', () => {
  it('exibe altitude em ft quando disponível', () => {
    const ac = makeAircraft({ altitude: 1200 })
    vi.mocked(useAircraftsQuery).mockReturnValue({ data: [ac], error: null } as any)
    render(<LiveTab />)
    expect(screen.getByText('1200 ft')).toBeInTheDocument()
  })

  it('exibe "—" quando altitude é null', () => {
    const ac = makeAircraft({ altitude: null })
    vi.mocked(useAircraftsQuery).mockReturnValue({ data: [ac], error: null } as any)
    render(<LiveTab />)
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(1)
  })

  it('exibe velocidade em kt quando disponível', () => {
    const ac = makeAircraft({ ground_speed: 95 })
    vi.mocked(useAircraftsQuery).mockReturnValue({ data: [ac], error: null } as any)
    render(<LiveTab />)
    expect(screen.getByText('95 kt')).toBeInTheDocument()
  })

  it('exibe "—" quando ground_speed é null', () => {
    const ac = makeAircraft({ altitude: null, ground_speed: null })
    vi.mocked(useAircraftsQuery).mockReturnValue({ data: [ac], error: null } as any)
    render(<LiveTab />)
    // dois campos null → dois "—"
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(2)
  })
})
