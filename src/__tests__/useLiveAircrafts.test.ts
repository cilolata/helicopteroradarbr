import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { SWRConfig } from 'swr'
import React from 'react'
import type { Aircraft } from '../interfaces/aircraft'

// ─── SWR wrapper with isolated cache per test ──────────────────────────────

function makeWrapper() {
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(
      SWRConfig,
      {
        value: { dedupingInterval: 0, provider: () => new Map() },
      },
      children,
    )
}

// ─── fixtures ─────────────────────────────────────────────────────────────

const baseAircraft: Aircraft = {
  icao_hex: 'E48832',
  callsign: 'PPAIS',
  owner: 'LUCAS MARTINS',
  model: 'R44',
  operator: null,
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
}

// ─── setup / teardown ────────────────────────────────────────────────────

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

// ─── import helper (always re-imports after module reset) ─────────────────

async function importHook() {
  const mod = await import('../queries/useLiveAircrafts')
  return mod.useLiveAircrafts
}

// ─── basic fetch behaviour ────────────────────────────────────────────────

describe('useLiveAircrafts — fetch', () => {
  it('fetches o endpoint /aircrafts correto', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => [baseAircraft],
    } as Response)

    const useLiveAircrafts = await importHook()
    const { result } = renderHook(() => useLiveAircrafts(), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.data).toBeDefined())

    const url: string = vi.mocked(fetch).mock.calls[0][0] as string
    expect(url).toContain('/aircrafts')
    expect(url).not.toContain('/history')
  })

  it('retorna os dados ao sucesso', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => [baseAircraft],
    } as Response)

    const useLiveAircrafts = await importHook()
    const { result } = renderHook(() => useLiveAircrafts(), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.data).toBeDefined())

    expect(result.current.data).toHaveLength(1)
    expect(result.current.data?.[0].callsign).toBe('PPAIS')
    expect(result.current.error).toBeUndefined()
  })

  it('retorna array vazio quando backend retorna lista vazia', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => [],
    } as Response)

    const useLiveAircrafts = await importHook()
    const { result } = renderHook(() => useLiveAircrafts(), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.data).toBeDefined())

    expect(result.current.data).toEqual([])
    expect(result.current.error).toBeUndefined()
  })

  it('data é undefined antes do primeiro fetch completar', async () => {
    vi.mocked(fetch).mockImplementation(() => new Promise(() => {}))

    const useLiveAircrafts = await importHook()
    const { result } = renderHook(() => useLiveAircrafts(), { wrapper: makeWrapper() })

    // Synchronous check right after mount — SWR hasn't resolved yet
    expect(result.current.data).toBeUndefined()
    expect(result.current.error).toBeUndefined()
  })
})

// ─── error states ─────────────────────────────────────────────────────────

describe('useLiveAircrafts — erros', () => {
  it('expõe error quando HTTP != 2xx', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 500,
    } as Response)

    const useLiveAircrafts = await importHook()
    const { result } = renderHook(() => useLiveAircrafts(), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.error).toBeDefined())

    expect(result.current.error?.message).toContain('500')
    expect(result.current.data).toBeUndefined()
  })

  it('expõe error em falha de rede', async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error('network error'))

    const useLiveAircrafts = await importHook()
    const { result } = renderHook(() => useLiveAircrafts(), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.error).toBeDefined())

    expect(result.current.error?.message).toBe('network error')
  })
})

// ─── blocklist filtering ───────────────────────────────────────────────────

describe('useLiveAircrafts — filtro de blocklist', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_BLOCKED_CALLSIGNS', 'PRPUB')
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('remove aeronave com callsign bloqueado', async () => {
    const data: Aircraft[] = [
      { ...baseAircraft, icao_hex: 'AAA111', callsign: 'PP-AIS' },
      { ...baseAircraft, icao_hex: 'BBB222', callsign: 'PR-PUB' }, // bloqueado
    ]
    vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => data } as Response)

    const useLiveAircrafts = await importHook()
    const { result } = renderHook(() => useLiveAircrafts(), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.data).toBeDefined())

    expect(result.current.data).toHaveLength(1)
    expect(result.current.data?.[0].icao_hex).toBe('AAA111')
  })

  it('mantém aeronave com callsign null (null não é bloqueado)', async () => {
    const data: Aircraft[] = [{ ...baseAircraft, icao_hex: 'AAA111', callsign: null }]
    vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => data } as Response)

    const useLiveAircrafts = await importHook()
    const { result } = renderHook(() => useLiveAircrafts(), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.data).toBeDefined())

    expect(result.current.data).toHaveLength(1)
  })
})
