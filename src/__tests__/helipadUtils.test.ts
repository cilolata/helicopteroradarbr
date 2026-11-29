import { describe, it, expect } from 'vitest'
import { distanceM, nearestHelipad, fmtDist } from '../utils/helipadUtils'
import type { Helipad } from '../types/helipad'
import * as fs from 'fs'
import * as path from 'path'

// ─── fixtures ────────────────────────────────────────────────────────────────

function makeHelipad(name: string, lat: number, lon: number): Helipad {
  return {
    name, lat, lon,
    address: '',
    landings: 0,
    ctlu: { status: 'Não encontrado', referencia: null, ciclo_diurno: null, ciclo_vespertino: null, link: '', processo: '' },
    eiv:  { status: 'Não encontrada', ciclo_diurno: null, ciclo_vespertino: null, link: '', processo: '', parecer: '' },
  }
}

// Dois helipads reais em SP com distância conhecida:
// Hospital Albert Einstein (lat -23.5989, lon -46.7196)
// Hospital Sírio-Libanês  (lat -23.5567, lon -46.6611)
// Distância real ~6,7 km
const EINSTEIN  = makeHelipad('Einstein',      -23.5989, -46.7196)
const SIRIO     = makeHelipad('Sírio-Libanês', -23.5567, -46.6611)
const INCOR     = makeHelipad('InCor',         -23.5567, -46.6680)
const SAME_SPOT = makeHelipad('Cópia',         -23.5989, -46.7196) // mesmas coords do Einstein

// ─── distanceM ───────────────────────────────────────────────────────────────

describe('distanceM', () => {
  it('retorna 0 para o mesmo ponto', () => {
    expect(distanceM(-23.5, -46.6, -23.5, -46.6)).toBe(0)
  })

  it('é simétrica (A→B = B→A)', () => {
    const d1 = distanceM(EINSTEIN.lat, EINSTEIN.lon, SIRIO.lat, SIRIO.lon)
    const d2 = distanceM(SIRIO.lat, SIRIO.lon, EINSTEIN.lat, EINSTEIN.lon)
    expect(d1).toBeCloseTo(d2, 0)
  })

  it('Einstein → Sírio-Libanês está entre 6 km e 8 km', () => {
    const d = distanceM(EINSTEIN.lat, EINSTEIN.lon, SIRIO.lat, SIRIO.lon)
    expect(d).toBeGreaterThan(6000)
    expect(d).toBeLessThan(8000)
  })

  it('retorna metros (não km)', () => {
    const d = distanceM(EINSTEIN.lat, EINSTEIN.lon, SIRIO.lat, SIRIO.lon)
    expect(d).toBeGreaterThan(1000)
  })

  it('funciona com pontos no hemisfério norte', () => {
    // Paris → Londres ≈ 340 km
    const d = distanceM(48.8566, 2.3522, 51.5074, -0.1278)
    expect(d).toBeGreaterThan(330_000)
    expect(d).toBeLessThan(350_000)
  })

  it('pontos antípodas retornam ~20 000 km', () => {
    const d = distanceM(0, 0, 0, 180)
    expect(d).toBeCloseTo(20_015_000, -4)
  })
})

// ─── nearestHelipad ──────────────────────────────────────────────────────────

describe('nearestHelipad', () => {
  it('retorna null para lista vazia', () => {
    expect(nearestHelipad(EINSTEIN, [])).toBeNull()
  })

  it('retorna null quando só existe o próprio heliponto', () => {
    expect(nearestHelipad(EINSTEIN, [EINSTEIN])).toBeNull()
  })

  it('não retorna o próprio heliponto (mesmo por referência)', () => {
    const result = nearestHelipad(EINSTEIN, [EINSTEIN, SIRIO])
    expect(result?.name).toBe('Sírio-Libanês')
  })

  it('encontra o mais próximo entre vários', () => {
    // InCor está mais perto do Sírio do que o Einstein
    const result = nearestHelipad(SIRIO, [EINSTEIN, SIRIO, INCOR])
    expect(result?.name).toBe('InCor')
  })

  it('retorna a distância em metros (> 0)', () => {
    const result = nearestHelipad(EINSTEIN, [SIRIO])
    expect(result?.dist).toBeGreaterThan(0)
  })

  it('dois pontos — distância bate com distanceM direto', () => {
    const result = nearestHelipad(EINSTEIN, [SIRIO])
    const direct = distanceM(EINSTEIN.lat, EINSTEIN.lon, SIRIO.lat, SIRIO.lon)
    expect(result?.dist).toBeCloseTo(direct, 0)
  })

  it('heliponto na mesma coordenada retorna distância 0', () => {
    const result = nearestHelipad(EINSTEIN, [SAME_SPOT])
    expect(result?.dist).toBe(0)
    expect(result?.name).toBe('Cópia')
  })
})

// ─── fmtDist ─────────────────────────────────────────────────────────────────

describe('fmtDist', () => {
  it('valores abaixo de 1 000 m mostram metros', () => {
    expect(fmtDist(500)).toBe('500 m')
    expect(fmtDist(999)).toBe('999 m')
  })

  it('arredonda metros para o inteiro mais próximo', () => {
    expect(fmtDist(350.7)).toBe('351 m')
    expect(fmtDist(350.2)).toBe('350 m')
  })

  it('exatamente 1 000 m mostra km', () => {
    expect(fmtDist(1000)).toBe('1.0 km')
  })

  it('1 500 m → "1.5 km"', () => {
    expect(fmtDist(1500)).toBe('1.5 km')
  })

  it('6 700 m → "6.7 km"', () => {
    expect(fmtDist(6700)).toBe('6.7 km')
  })

  it('km tem uma casa decimal', () => {
    expect(fmtDist(12_345)).toMatch(/^\d+\.\d km$/)
  })
})

// ─── Auditoria de segurança ───────────────────────────────────────────────────

describe('segurança — dados sensíveis não vazam para o build', () => {
  it('helipads.json não contém tokens, senhas ou chaves de API', () => {
    const filePath = path.resolve(__dirname, '../../public/helipads.json')
    const content  = fs.readFileSync(filePath, 'utf-8')
    const lower    = content.toLowerCase()

    expect(lower).not.toContain('password')
    expect(lower).not.toContain('passwd')
    expect(lower).not.toContain('token')
    expect(lower).not.toContain('secret')
    expect(lower).not.toContain('apikey')
    expect(lower).not.toContain('api_key')
    expect(lower).not.toContain('authorization')
    expect(lower).not.toContain('bearer')
  })

  it('helipads.json não contém CPF, CNPJ ou dados pessoais', () => {
    const content = fs.readFileSync(
      path.resolve(__dirname, '../../public/helipads.json'), 'utf-8'
    )
    // padrão CPF (xxx.xxx.xxx-xx) ou CNPJ (xx.xxx.xxx/xxxx-xx)
    expect(content).not.toMatch(/\d{3}\.\d{3}\.\d{3}-\d{2}/)
    expect(content).not.toMatch(/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/)
  })

  it('config.ts usa VITE_API_URL sem fallback para localhost', () => {
    const configPath = path.resolve(__dirname, '../config.ts')
    const content    = fs.readFileSync(configPath, 'utf-8')
    // O fallback deve ser '' (vazio), nunca um endereço hardcoded
    expect(content).not.toMatch(/localhost:\d+/)
    expect(content).not.toMatch(/127\.0\.0\.1/)
  })

  it('nenhum arquivo de código-fonte contém token FR24 hardcoded', () => {
    const srcDir = path.resolve(__dirname, '..')
    function scanDir(dir: string): void {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name === '__tests__') continue
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) { scanDir(full); continue }
        if (!/\.(ts|tsx|js|jsx|json)$/.test(entry.name)) continue
        const text = fs.readFileSync(full, 'utf-8')
        // Padrão token FR24: uuid|segredo
        expect(text, `token FR24 encontrado em ${full}`).not.toMatch(
          /[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}\|[A-Za-z\d]{20,}/
        )
      }
    }
    scanDir(srcDir)
  })

  it('nenhum arquivo de código-fonte contém DATABASE_URL com senha hardcoded', () => {
    const srcDir = path.resolve(__dirname, '..')
    function scanDir(dir: string): void {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name === '__tests__') continue
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) { scanDir(full); continue }
        if (!/\.(ts|tsx|js|jsx)$/.test(entry.name)) continue
        const text = fs.readFileSync(full, 'utf-8')
        expect(text, `DATABASE_URL hardcoded em ${full}`).not.toMatch(
          /postgresql:\/\/[^"'\s]+:[^"'\s]+@/
        )
      }
    }
    scanDir(srcDir)
  })
})
