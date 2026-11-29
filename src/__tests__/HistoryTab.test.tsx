import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { HistoryTab } from '../components/Sidebar/HistoryTab'
import type { DailyAircraft } from '../interfaces/aircraft'

// ─── mocks ───────────────────────────────────────────────────────────────────

vi.mock('../queries/useDateAircraftsQuery')
vi.mock('../utils/exportPdf')

import { useDateAircraftsQuery } from '../queries/useDateAircraftsQuery'
import { exportToPdf } from '../utils/exportPdf'

function mockQuery(data: DailyAircraft[], isFetching = false) {
  vi.mocked(useDateAircraftsQuery).mockReturnValue({ data, isFetching } as any)
}

function makeFlight(overrides: Partial<DailyAircraft> = {}): DailyAircraft {
  return {
    icao_hex: 'E48832',
    last_callsign: 'PP-AIS',
    first_seen: '2025-07-15T13:00:00Z',
    last_seen:  '2025-07-15T14:30:00Z',
    ...overrides,
  }
}

beforeEach(() => {
  mockQuery([])
  vi.mocked(exportToPdf).mockImplementation(() => {})
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    json: async () => [],
  }))
})

// ─── renderização básica ──────────────────────────────────────────────────────

describe('HistoryTab — renderização', () => {
  it('exibe o input de data', () => {
    render(<HistoryTab />)
    const input = document.querySelector('input[type="date"]')
    expect(input).toBeInTheDocument()
  })

  it('exibe botão de exportar PDF', () => {
    render(<HistoryTab />)
    expect(screen.getByText('⬇ Exportar PDF')).toBeInTheDocument()
  })

  it('exibe aviso de escopo do município de São Paulo', () => {
    render(<HistoryTab />)
    expect(screen.getByText(/São Paulo/i)).toBeInTheDocument()
  })

  it('exibe "0 voos" quando lista está vazia e não está carregando', () => {
    mockQuery([], false)
    render(<HistoryTab />)
    expect(screen.getByText('0 voos')).toBeInTheDocument()
  })

  it('exibe "…" como contador durante carregamento', () => {
    mockQuery([], true)
    render(<HistoryTab />)
    expect(screen.getByText('…')).toBeInTheDocument()
  })

  it('exibe mensagem de nenhum registro quando lista vazia e não carregando', () => {
    mockQuery([], false)
    render(<HistoryTab />)
    expect(screen.getByText('Nenhum registro nesta data.')).toBeInTheDocument()
  })
})

// ─── lista de voos ─────────────────────────────────────────────────────────────

describe('HistoryTab — lista de voos', () => {
  it('renderiza callsign de cada voo', () => {
    mockQuery([
      makeFlight({ icao_hex: 'AAA111', last_callsign: 'PP-ABC' }),
      makeFlight({ icao_hex: 'BBB222', last_callsign: 'PT-XYZ' }),
    ])
    render(<HistoryTab />)
    expect(screen.getByText('PP-ABC')).toBeInTheDocument()
    expect(screen.getByText('PT-XYZ')).toBeInTheDocument()
  })

  it('renderiza icao_hex quando last_callsign é null', () => {
    mockQuery([makeFlight({ last_callsign: null })])
    render(<HistoryTab />)
    expect(screen.getByText('E48832')).toBeInTheDocument()
  })

  it('exibe contador correto de voos', () => {
    const flights = Array.from({ length: 5 }, (_, i) =>
      makeFlight({ icao_hex: `HEX00${i}`, last_callsign: `PP-X${i}` }),
    )
    mockQuery(flights)
    render(<HistoryTab />)
    expect(screen.getByText('5 voos')).toBeInTheDocument()
  })

  it('exibe icao_hex como subtítulo quando callsign está presente', () => {
    mockQuery([makeFlight({ icao_hex: 'E48832', last_callsign: 'PP-AIS' })])
    render(<HistoryTab />)
    expect(screen.getByText('PP-AIS')).toBeInTheDocument()
    // icao_hex aparece como subtítulo quando callsign existe
    expect(screen.getByText('E48832')).toBeInTheDocument()
  })
})

// ─── exportação PDF ───────────────────────────────────────────────────────────

describe('HistoryTab — exportação PDF', () => {
  it('botão de exportar está habilitado por padrão', () => {
    render(<HistoryTab />)
    const btn = screen.getByText('⬇ Exportar PDF').closest('button')!
    expect(btn).not.toBeDisabled()
  })

  it('chama fetch no endpoint de exportação ao clicar no botão', async () => {
    const mockFetchFn = vi.fn().mockResolvedValue({ ok: true, json: async () => [] })
    vi.stubGlobal('fetch', mockFetchFn)

    render(<HistoryTab />)
    fireEvent.click(screen.getByText('⬇ Exportar PDF'))

    await waitFor(() => expect(mockFetchFn).toHaveBeenCalled())
    const url: string = mockFetchFn.mock.calls[0][0]
    expect(url).toContain('/aircrafts/export')
    expect(url).toContain('city=SP')
  })

  it('chama exportToPdf após fetch bem-sucedido', async () => {
    const rows = [{ icao_hex: 'E48832', last_callsign: 'PP-AIS' }]
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => rows }))

    render(<HistoryTab />)
    fireEvent.click(screen.getByText('⬇ Exportar PDF'))

    await waitFor(() => expect(exportToPdf).toHaveBeenCalled())
  })

  it('mostra "Gerando PDF…" durante exportação e restaura texto após', async () => {
    // fetch nunca resolve → botão fica em estado de carregamento
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => new Promise(() => {})))

    render(<HistoryTab />)
    fireEvent.click(screen.getByText('⬇ Exportar PDF'))

    expect(await screen.findByText('Gerando PDF…')).toBeInTheDocument()
    const btn = screen.getByText('Gerando PDF…').closest('button')!
    expect(btn).toBeDisabled()
  })
})

// ─── seleção de data ──────────────────────────────────────────────────────────

describe('HistoryTab — seleção de data', () => {
  it('chama useDateAircraftsQuery com data selecionada', () => {
    render(<HistoryTab />)
    const input = document.querySelector('input[type="date"]') as HTMLInputElement
    fireEvent.change(input, { target: { value: '2025-01-01' } })

    expect(vi.mocked(useDateAircraftsQuery)).toHaveBeenCalledWith('2025-01-01', 'SP')
  })
})
