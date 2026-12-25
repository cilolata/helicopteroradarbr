import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { SWRConfig } from 'swr'
import React from 'react'
import { useHelipadsQuery } from '../queries/useHelipadsQuery'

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

const mockFetch = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', mockFetch)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

// ─── useHelipadsQuery ─────────────────────────────────────────────────────

describe('useHelipadsQuery', () => {
  it('fetches /helipads.json e retorna os dados', async () => {
    const helipads = [{ name: 'Einstein', lat: -23.5989, lon: -46.7196 }]
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => helipads })

    const { result } = renderHook(() => useHelipadsQuery(), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.data).toBeDefined())

    expect(result.current.data).toEqual(helipads)
    expect(mockFetch).toHaveBeenCalledWith('/helipads.json')
  })

  it('expõe error quando fetch falha com HTTP != 2xx', async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 404 })

    const { result } = renderHook(() => useHelipadsQuery(), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.error).toBeDefined())

    expect(result.current.data).toBeUndefined()
  })

  it('expõe error em falha de rede', async () => {
    mockFetch.mockRejectedValueOnce(new Error('network error'))

    const { result } = renderHook(() => useHelipadsQuery(), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.error).toBeDefined())
  })
})
