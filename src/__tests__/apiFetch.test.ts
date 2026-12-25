import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// ─── helpers ──────────────────────────────────────────────────────────────────

async function importApiFetch() {
  const mod = await import('../config')
  return mod.apiFetch
}

function capturedHeaders(): Record<string, string> {
  const [, init] = vi.mocked(fetch).mock.calls[0]
  return (init?.headers ?? {}) as Record<string, string>
}

// ─── setup / teardown ─────────────────────────────────────────────────────────

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true } as Response))
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.clearAllMocks()
  vi.resetModules()
})

// ─── sem API key ──────────────────────────────────────────────────────────────

describe('apiFetch — sem VITE_API_KEY', () => {
  it('faz fetch sem injetar X-Api-Key', async () => {
    vi.stubEnv('VITE_API_KEY', '')
    vi.resetModules()
    const apiFetch = await importApiFetch()

    await apiFetch('/aircrafts')

    expect(capturedHeaders()['X-Api-Key']).toBeUndefined()
  })

  it('passa headers originais sem modificação', async () => {
    vi.stubEnv('VITE_API_KEY', '')
    vi.resetModules()
    const apiFetch = await importApiFetch()

    await apiFetch('/aircrafts', { headers: { Accept: 'application/json' } })

    expect(capturedHeaders()['Accept']).toBe('application/json')
    expect(capturedHeaders()['X-Api-Key']).toBeUndefined()
  })
})

// ─── com API key ──────────────────────────────────────────────────────────────

describe('apiFetch — com VITE_API_KEY configurada', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_API_KEY', 'test-secret')
    vi.resetModules()
  })

  it('injeta X-Api-Key em toda requisição', async () => {
    const apiFetch = await importApiFetch()

    await apiFetch('/aircrafts')

    expect(capturedHeaders()['X-Api-Key']).toBe('test-secret')
  })

  it('preserva headers existentes ao injetar X-Api-Key', async () => {
    const apiFetch = await importApiFetch()

    await apiFetch('/aircrafts', { headers: { Accept: 'application/json' } })

    expect(capturedHeaders()['X-Api-Key']).toBe('test-secret')
    expect(capturedHeaders()['Accept']).toBe('application/json')
  })

  it('passa signal ao fetch quando fornecido', async () => {
    const apiFetch = await importApiFetch()
    const controller = new AbortController()

    await apiFetch('/aircrafts', { signal: controller.signal })

    const [, init] = vi.mocked(fetch).mock.calls[0]
    expect(init?.signal).toBe(controller.signal)
  })

  it('passa a URL correta ao fetch', async () => {
    const apiFetch = await importApiFetch()

    await apiFetch('/aircrafts/E48832/route')

    expect(vi.mocked(fetch).mock.calls[0][0]).toBe('/aircrafts/E48832/route')
  })
})
