import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'

// ─── com env vazia (padrão em tests) ────────────────────────────────────────

describe('isBlockedCallsign — sem VITE_BLOCKED_CALLSIGNS configurado', () => {
  // env vazia → blocklist vazia → nada bloqueado
  it('retorna false para qualquer callsign quando blocklist está vazia', async () => {
    const { isBlockedCallsign } = await import('../utils/blocklist')
    expect(isBlockedCallsign('PRPUB')).toBe(false)
    expect(isBlockedCallsign('PPAIS')).toBe(false)
    expect(isBlockedCallsign('PTXYZ')).toBe(false)
  })

  it('retorna false para null', async () => {
    const { isBlockedCallsign } = await import('../utils/blocklist')
    expect(isBlockedCallsign(null)).toBe(false)
  })

  it('retorna false para undefined', async () => {
    const { isBlockedCallsign } = await import('../utils/blocklist')
    expect(isBlockedCallsign(undefined)).toBe(false)
  })

  it('retorna false para string vazia', async () => {
    const { isBlockedCallsign } = await import('../utils/blocklist')
    expect(isBlockedCallsign('')).toBe(false)
  })
})

// ─── com env configurada (recarrega módulo com env stub) ────────────────────

describe('isBlockedCallsign — com VITE_BLOCKED_CALLSIGNS=PRPUB,PSGER', () => {
  let isBlockedCallsign: (s: string | null | undefined) => boolean

  beforeAll(async () => {
    vi.stubEnv('VITE_BLOCKED_CALLSIGNS', 'PRPUB,PSGER')
    vi.resetModules()
    const mod = await import('../utils/blocklist')
    isBlockedCallsign = mod.isBlockedCallsign
  })

  afterAll(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('bloqueia PRPUB exato', () => {
    expect(isBlockedCallsign('PRPUB')).toBe(true)
  })

  it('bloqueia PSGER exato', () => {
    expect(isBlockedCallsign('PSGER')).toBe(true)
  })

  it('bloqueia callsign em minúsculo (normaliza para maiúsculo)', () => {
    expect(isBlockedCallsign('prpub')).toBe(true)
  })

  it('bloqueia callsign com hífen (PR-PUB → PRPUB)', () => {
    expect(isBlockedCallsign('PR-PUB')).toBe(true)
  })

  it('bloqueia callsign com espaço (PR PUB → PRPUB)', () => {
    expect(isBlockedCallsign('PR PUB')).toBe(true)
  })

  it('não bloqueia callsign que não está na lista', () => {
    expect(isBlockedCallsign('PPAIS')).toBe(false)
  })

  it('não bloqueia callsign vazio', () => {
    expect(isBlockedCallsign('')).toBe(false)
  })

  it('não bloqueia null', () => {
    expect(isBlockedCallsign(null)).toBe(false)
  })
})

// ─── com env com espaços e entrada malformada ────────────────────────────────

describe('isBlockedCallsign — env com entradas malformadas', () => {
  let isBlockedCallsign: (s: string | null | undefined) => boolean

  beforeAll(async () => {
    // Espaços em branco extras e entrada vazia entre vírgulas
    vi.stubEnv('VITE_BLOCKED_CALLSIGNS', ' PRPUB , , PSGER ')
    vi.resetModules()
    const mod = await import('../utils/blocklist')
    isBlockedCallsign = mod.isBlockedCallsign
  })

  afterAll(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('bloqueia corretamente mesmo com espaços extras na env', () => {
    expect(isBlockedCallsign('PRPUB')).toBe(true)
    expect(isBlockedCallsign('PSGER')).toBe(true)
  })

  it('não adiciona entrada vazia à blocklist (filtro de Boolean)', () => {
    // O callsign '' deve ser false, não true acidentalmente
    expect(isBlockedCallsign('')).toBe(false)
  })
})
