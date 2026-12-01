import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { SWRConfig } from 'swr'
import React from 'react'
import type { DailyAircraft } from '../interfaces/aircraft'

// ─── SWR wrapper with isolated cache per test ──────────────────────────────

function makeWrapper() {
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(SWRConfig, {
      value: { dedupingInterval: 0, provider: () => new Map() },
    }, children)
}

// ─── fixtures ─────────────────────────────────────────────────────────────

const baseFlight: DailyAircraft = {
  icao_hex: 'E48832',
  last_callsign: 'PP-AIS',
  first_seen: '2025-07-15T13:00:00Z',
  last_seen: '2025-07-15T14:30:00Z',
}

function todayBRT() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
}

function pastDate() {
  const d = new Date()
  d.setDate(d.getDate() - 7)
  return d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
}

// ─── setup / teardown ────────────────────────────────────────────────────

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

async function importHook() {
  const mod = await import('../queries/useHistoryAircrafts')
  return mod.useHistoryAircrafts
}

// ─── URL construction ─────────────────────────────────────────────────────

describe('useHistoryAircrafts — URL', () => {
  it('faz fetch com date e city corretos na URL', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => [] } as Response)

    const useHistoryAircrafts = await importHook()
    const { result } = renderHook(
      () => useHistoryAircrafts('2025-07-15', 'SP'),
      { wrapper: makeWrapper() },
    )
    await waitFor(() => expect(result.current.data).toBeDefined())

    const url: string = vi.mocked(fetch).mock.calls[0][0] as string
    expect(url).toContain('/aircrafts/history')
    expect(url).toContain('date=2025-07-15')
    expect(url).toContain('city=SP')
  })

  it('usa SP como city padrão quando city não é passada', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => [] } as Response)

    const useHistoryAircrafts = await importHook()
    const { result } = renderHook(
      () => useHistoryAircrafts('2025-07-15'),
      { wrapper: makeWrapper() },
    )
    await waitFor(() => expect(result.current.data).toBeDefined())

    const url: string = vi.mocked(fetch).mock.calls[0][0] as string
    expect(url).toContain('city=SP')
  })
})

// ─── basic fetch behaviour ────────────────────────────────────────────────

describe('useHistoryAircrafts — fetch', () => {
  it('retorna dados ao sucesso', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true, json: async () => [baseFlight],
    } as Response)

    const useHistoryAircrafts = await importHook()
    const { result } = renderHook(
      () => useHistoryAircrafts('2025-07-15'),
      { wrapper: makeWrapper() },
    )
    await waitFor(() => expect(result.current.data).toBeDefined())

    expect(result.current.data).toHaveLength(1)
    expect(result.current.data?.[0].icao_hex).toBe('E48832')
    expect(result.current.error).toBeUndefined()
  })

  it('retorna array vazio quando backend retorna lista vazia', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => [] } as Response)

    const useHistoryAircrafts = await importHook()
    const { result } = renderHook(
      () => useHistoryAircrafts('2025-07-15'),
      { wrapper: makeWrapper() },
    )
    await waitFor(() => expect(result.current.data).toBeDefined())

    expect(result.current.data).toEqual([])
  })
})

// ─── error states ─────────────────────────────────────────────────────────

describe('useHistoryAircrafts — erros', () => {
  it('expõe error quando HTTP != 2xx', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({ ok: false, status: 500 } as Response)

    const useHistoryAircrafts = await importHook()
    const { result } = renderHook(
      () => useHistoryAircrafts('2025-07-15'),
      { wrapper: makeWrapper() },
    )
    await waitFor(() => expect(result.current.error).toBeDefined())

    expect(result.current.error?.message).toContain('500')
    expect(result.current.data).toBeUndefined()
  })
})

// ─── blocklist filtering ───────────────────────────────────────────────────

describe('useHistoryAircrafts — filtro de blocklist', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_BLOCKED_CALLSIGNS', 'PRPUB')
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('remove aeronave com last_callsign bloqueado', async () => {
    const data: DailyAircraft[] = [
      { ...baseFlight, icao_hex: 'AAA111', last_callsign: 'PP-AIS' },
      { ...baseFlight, icao_hex: 'BBB222', last_callsign: 'PR-PUB' }, // bloqueado
    ]
    vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => data } as Response)

    const useHistoryAircrafts = await importHook()
    const { result } = renderHook(
      () => useHistoryAircrafts('2025-07-15'),
      { wrapper: makeWrapper() },
    )
    await waitFor(() => expect(result.current.data).toBeDefined())

    expect(result.current.data).toHaveLength(1)
    expect(result.current.data?.[0].icao_hex).toBe('AAA111')
  })

  it('mantém aeronave com last_callsign null (null não é bloqueado)', async () => {
    const data: DailyAircraft[] = [
      { ...baseFlight, icao_hex: 'AAA111', last_callsign: null },
    ]
    vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => data } as Response)

    const useHistoryAircrafts = await importHook()
    const { result } = renderHook(
      () => useHistoryAircrafts('2025-07-15'),
      { wrapper: makeWrapper() },
    )
    await waitFor(() => expect(result.current.data).toBeDefined())

    expect(result.current.data).toHaveLength(1)
  })
})

// ─── refreshInterval config ────────────────────────────────────────────────
// Inspect the options object passed to useSWR directly — avoids timer loops.

describe('useHistoryAircrafts — refreshInterval config', () => {
  let useSWRMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    useSWRMock = vi.fn().mockReturnValue({ data: undefined, error: undefined, isValidating: false })
    vi.doMock('swr', () => ({ default: useSWRMock }))
    vi.resetModules()
  })

  afterEach(() => {
    vi.doUnmock('swr')
    vi.resetModules()
  })

  it('passa refreshInterval 30000 quando date = hoje', async () => {
    const mod = await import('../queries/useHistoryAircrafts')
    const today = todayBRT()
    renderHook(() => mod.useHistoryAircrafts(today))

    const opts = useSWRMock.mock.calls[0][2]
    expect(opts.refreshInterval).toBe(30_000)
  })

  it('passa refreshInterval 0 quando date é data passada', async () => {
    const mod = await import('../queries/useHistoryAircrafts')
    renderHook(() => mod.useHistoryAircrafts('2025-01-01'))

    const opts = useSWRMock.mock.calls[0][2]
    expect(opts.refreshInterval).toBe(0)
  })

  it('passa dedupingInterval 25000 quando date = hoje', async () => {
    const mod = await import('../queries/useHistoryAircrafts')
    const today = todayBRT()
    renderHook(() => mod.useHistoryAircrafts(today))

    const opts = useSWRMock.mock.calls[0][2]
    expect(opts.dedupingInterval).toBe(25_000)
  })

  it('passa dedupingInterval 0 quando date é data passada', async () => {
    const mod = await import('../queries/useHistoryAircrafts')
    renderHook(() => mod.useHistoryAircrafts('2025-01-01'))

    const opts = useSWRMock.mock.calls[0][2]
    expect(opts.dedupingInterval).toBe(0)
  })
})
