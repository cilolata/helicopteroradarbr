import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import { useAircraftsQuery } from '../queries/useAircraftsQuery'

const mockAircrafts = [
  {
    icao_hex: 'E48832', callsign: 'PPAIS', owner: 'LUCAS MARTINS CARDOSO',
    model: 'R44', operator: null, altitude: 800, ground_speed: 60, track: 90,
    vert_rate: 0, lat: -23.55, lon: -46.63, on_ground: 0,
    captured_at: new Date().toISOString(), type: 'helicopter' as const, city: 'SP',
  },
]

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    json: async () => mockAircrafts,
  }))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useAircraftsQuery', () => {
  it('fetches helicopters on mount and returns data', async () => {
    const { result } = renderHook(() => useAircraftsQuery(), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toHaveLength(1)
    expect(result.current.data?.[0].callsign).toBe('PPAIS')
  })

  it('retorna todos os aviões da resposta (filtro de cidade é responsabilidade do backend)', async () => {
    // Backend entrega SP city + SP state; frontend não filtra por city
    const mixed = [
      ...mockAircrafts,
      { ...mockAircrafts[0], icao_hex: 'XXXXXX', city: 'SP_STATE' },
    ]
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => mixed }))
    const { result } = renderHook(() => useAircraftsQuery(), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toHaveLength(2)
  })

  it('exposes error state when API fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500 }))
    const { result } = renderHook(() => useAircraftsQuery(), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.data).toBeUndefined()
  })
})
