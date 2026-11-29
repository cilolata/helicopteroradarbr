import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import { useHelipadsQuery } from '../queries/useHelipadsQuery'
import { useDateAircraftsQuery } from '../queries/useDateAircraftsQuery'
import type { DailyAircraft } from '../interfaces/aircraft'

// ─── helpers ─────────────────────────────────────────────────────────────────

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children)
}

const mockFetch = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', mockFetch)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

// ─── useHelipadsQuery ────────────────────────────────────────────────────────

describe('useHelipadsQuery', () => {
  it('fetches /helipads.json e retorna os dados', async () => {
    const helipads = [{ name: 'Einstein', lat: -23.5989, lon: -46.7196 }]
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => helipads })

    const { result } = renderHook(() => useHelipadsQuery(), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(helipads)
    expect(mockFetch).toHaveBeenCalledWith('/helipads.json', expect.any(Object))
  })

  it('expõe estado de erro quando fetch falha', async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 404 })

    const { result } = renderHook(() => useHelipadsQuery(), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.isError).toBe(true))

    expect(result.current.data).toBeUndefined()
  })

  it('expõe estado de erro em falha de rede', async () => {
    mockFetch.mockRejectedValueOnce(new Error('network error'))

    const { result } = renderHook(() => useHelipadsQuery(), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.isError).toBe(true))
  })

  it('passa AbortSignal ao fetch para suporte a cancelamento', async () => {
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => [] })

    const { result } = renderHook(() => useHelipadsQuery(), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    const options = mockFetch.mock.calls[0][1]
    expect(options).toHaveProperty('signal')
    expect(options.signal).toBeInstanceOf(AbortSignal)
  })
})

// ─── useDateAircraftsQuery ────────────────────────────────────────────────────

describe('useDateAircraftsQuery', () => {
  it('faz fetch com date e city corretos na URL', async () => {
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => [] })

    const { result } = renderHook(
      () => useDateAircraftsQuery('2025-07-15', 'SP'),
      { wrapper: makeWrapper() },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    const url: string = mockFetch.mock.calls[0][0]
    expect(url).toContain('date=2025-07-15')
    expect(url).toContain('city=SP')
    expect(url).toContain('/aircrafts/history')
  })

  it('usa SP como cidade padrão quando city não é passada', async () => {
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => [] })

    const { result } = renderHook(
      () => useDateAircraftsQuery('2025-07-15'),
      { wrapper: makeWrapper() },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(mockFetch.mock.calls[0][0]).toContain('city=SP')
  })

  it('retorna dados sem callsigns bloqueados filtrados (env vazia → nada filtrado)', async () => {
    const data: DailyAircraft[] = [
      { icao_hex: 'AAA111', last_callsign: 'PP-AIS', first_seen: '2025-07-15T10:00:00Z', last_seen: '2025-07-15T11:00:00Z' },
      { icao_hex: 'BBB222', last_callsign: 'PT-XYZ', first_seen: '2025-07-15T12:00:00Z', last_seen: '2025-07-15T13:00:00Z' },
    ]
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => data })

    const { result } = renderHook(
      () => useDateAircraftsQuery('2025-07-15'),
      { wrapper: makeWrapper() },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toHaveLength(2)
  })

  it('expõe estado de erro quando backend retorna 500', async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 500 })

    const { result } = renderHook(
      () => useDateAircraftsQuery('2025-07-15'),
      { wrapper: makeWrapper() },
    )
    await waitFor(() => expect(result.current.isError).toBe(true))
  })

  it('retorna array vazio quando backend retorna lista vazia', async () => {
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => [] })

    const { result } = renderHook(
      () => useDateAircraftsQuery('2025-07-15'),
      { wrapper: makeWrapper() },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([])
  })
})

// ─── useDateAircraftsQuery — filtro de blocklist ──────────────────────────────

describe('useDateAircraftsQuery — filtra callsigns bloqueados', () => {
  let useDateAircraftsQueryFiltered: typeof useDateAircraftsQuery

  beforeEach(async () => {
    vi.stubEnv('VITE_BLOCKED_CALLSIGNS', 'PRPUB')
    vi.resetModules()
    const mod = await import('../queries/useDateAircraftsQuery')
    useDateAircraftsQueryFiltered = mod.useDateAircraftsQuery
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('remove aeronave com callsign bloqueado da lista retornada', async () => {
    const data: DailyAircraft[] = [
      { icao_hex: 'AAA111', last_callsign: 'PP-AIS', first_seen: '', last_seen: '' },
      { icao_hex: 'BBB222', last_callsign: 'PR-PUB', first_seen: '', last_seen: '' }, // bloqueado
    ]
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => data })

    const wrapper = makeWrapper()
    const { result } = renderHook(
      () => useDateAircraftsQueryFiltered('2025-07-15'),
      { wrapper },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toHaveLength(1)
    expect(result.current.data?.[0].icao_hex).toBe('AAA111')
  })

  it('mantém aeronave com last_callsign null (não bloqueia null)', async () => {
    const data: DailyAircraft[] = [
      { icao_hex: 'AAA111', last_callsign: null, first_seen: '', last_seen: '' },
    ]
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => data })

    const wrapper = makeWrapper()
    const { result } = renderHook(
      () => useDateAircraftsQueryFiltered('2025-07-15'),
      { wrapper },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toHaveLength(1)
  })
})
