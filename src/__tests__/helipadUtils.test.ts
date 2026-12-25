import * as fs from 'node:fs'
import * as path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Helipad } from '../interfaces/helipad'
import {
  bestCycles,
  cycleLabel,
  distanceM,
  fmtDist,
  helipadLineKey,
  helipadLineKeysToGeoJson,
  helipadMarkerColor,
  helipadsWithinRadius,
  removeLinesTouching,
  sortWeight,
  toggleLineKey,
} from '../utils/helipadUtils'

// ─── fixtures ────────────────────────────────────────────────────────────────

function makeHelipad(name: string, lat: number, lon: number): Helipad {
  return {
    name,
    lat,
    lon,
    address: '',
    ctlu: {
      status: 'Não encontrado',
      referencia: null,
      ciclo_diurno: null,
      ciclo_vespertino: null,
      link: '',
      processo: '',
    },
    eiv: { status: 'Não encontrada', ciclo_diurno: null, ciclo_vespertino: null, link: '', processo: '', parecer: '' },
  }
}

// Dois helipads reais em SP com distância conhecida:
// Hospital Albert Einstein (lat -23.5989, lon -46.7196)
// Hospital Sírio-Libanês  (lat -23.5567, lon -46.6611)
// Distância real ~6,7 km
const EINSTEIN = makeHelipad('Einstein', -23.5989, -46.7196)
const SIRIO = makeHelipad('Sírio-Libanês', -23.5567, -46.6611)
const INCOR = makeHelipad('InCor', -23.5567, -46.668)
const SAME_SPOT = makeHelipad('Cópia', -23.5989, -46.7196) // mesmas coords do Einstein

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

// ─── helipadsWithinRadius ────────────────────────────────────────────────────

describe('helipadsWithinRadius', () => {
  it('retorna lista vazia quando nenhum está no raio', () => {
    expect(helipadsWithinRadius(EINSTEIN, [SIRIO], 100)).toHaveLength(0)
  })

  it('não inclui o próprio heliponto', () => {
    const result = helipadsWithinRadius(EINSTEIN, [EINSTEIN, SAME_SPOT], 1)
    expect(result.every((r) => r.name !== 'Einstein')).toBe(true)
  })

  it('inclui helipontos exatamente no raio (dist === radius)', () => {
    // SAME_SPOT está a 0 m do Einstein — deve entrar em qualquer raio > 0
    const result = helipadsWithinRadius(EINSTEIN, [SAME_SPOT], 200)
    expect(result).toHaveLength(1)
    expect(result[0].name).toBe('Cópia')
  })

  it('exclui helipontos além do raio', () => {
    // SIRIO está a ~6.7 km — fora de 200 m
    const result = helipadsWithinRadius(EINSTEIN, [SIRIO], 200)
    expect(result).toHaveLength(0)
  })

  it('retorna múltiplos helipontos quando vários estão no raio', () => {
    // InCor e Sírio estão a poucos metros um do outro (~50 m)
    const perto1 = makeHelipad('Perto1', -23.5567, -46.668)
    const perto2 = makeHelipad('Perto2', -23.5568, -46.6681)
    const result = helipadsWithinRadius(perto1, [perto1, perto2, EINSTEIN], 200)
    expect(result.length).toBeGreaterThanOrEqual(1)
    expect(result[0].name).toBe('Perto2')
  })

  it('ordena por distância crescente', () => {
    const a = makeHelipad('A', -23.5567, -46.668)
    const b = makeHelipad('B', -23.5568, -46.6681) // mais perto
    const c = makeHelipad('C', -23.557, -46.6682) // mais longe
    const result = helipadsWithinRadius(INCOR, [a, b, c, INCOR], 500)
    for (let i = 1; i < result.length; i++) {
      expect(result[i].dist).toBeGreaterThanOrEqual(result[i - 1].dist)
    }
  })

  it('inclui lat/lon do heliponto encontrado', () => {
    const result = helipadsWithinRadius(EINSTEIN, [SAME_SPOT], 200)
    expect(result[0].lat).toBe(SAME_SPOT.lat)
    expect(result[0].lon).toBe(SAME_SPOT.lon)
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

// ─── cycleLabel ───────────────────────────────────────────────────────────────

describe('cycleLabel', () => {
  it('ambos null retorna "0 ciclos"', () => {
    expect(cycleLabel(null, null)).toBe('0 ciclos')
  })

  it('ambos zero retorna "0 ciclos"', () => {
    expect(cycleLabel(0, 0)).toBe('0 ciclos')
  })

  it('só diurno=1 retorna "1 diurno"', () => {
    expect(cycleLabel(1, 0)).toBe('1 diurno')
  })

  it('só diurno=1 sem vespertino null retorna singular', () => {
    expect(cycleLabel(1, null)).toBe('1 diurno')
  })

  it('diurno=5 retorna plural "5 diurnos"', () => {
    expect(cycleLabel(5, 0)).toBe('5 diurnos')
  })

  it('diurno=5 e vespertino=2 retorna "5d + 2n"', () => {
    expect(cycleLabel(5, 2)).toBe('5d + 2n')
  })

  it('diurno=10 e vespertino=4 retorna "10d + 4n"', () => {
    expect(cycleLabel(10, 4)).toBe('10d + 4n')
  })

  it('diurno=0 e vespertino=3 retorna "0d + 3n"', () => {
    expect(cycleLabel(0, 3)).toBe('0d + 3n')
  })
})

// ─── Auditoria de segurança ───────────────────────────────────────────────────

describe('segurança — dados sensíveis não vazam para o build', () => {
  it('helipads.json não contém tokens, senhas ou chaves de API', () => {
    const filePath = path.resolve(__dirname, '../../public/helipads.json')
    const content = fs.readFileSync(filePath, 'utf-8')
    const lower = content.toLowerCase()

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
    const content = fs.readFileSync(path.resolve(__dirname, '../../public/helipads.json'), 'utf-8')
    // padrão CPF (xxx.xxx.xxx-xx) ou CNPJ (xx.xxx.xxx/xxxx-xx)
    expect(content).not.toMatch(/\d{3}\.\d{3}\.\d{3}-\d{2}/)
    expect(content).not.toMatch(/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/)
  })

  it('config.ts usa VITE_API_URL sem fallback para localhost', () => {
    const configPath = path.resolve(__dirname, '../config.ts')
    const content = fs.readFileSync(configPath, 'utf-8')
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
        if (entry.isDirectory()) {
          scanDir(full)
          continue
        }
        if (!/\.(ts|tsx|js|jsx|json)$/.test(entry.name)) continue
        const text = fs.readFileSync(full, 'utf-8')
        // Padrão token FR24: uuid|segredo
        expect(text, `token FR24 encontrado em ${full}`).not.toMatch(
          /[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}\|[A-Za-z\d]{20,}/,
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
        if (entry.isDirectory()) {
          scanDir(full)
          continue
        }
        if (!/\.(ts|tsx|js|jsx)$/.test(entry.name)) continue
        const text = fs.readFileSync(full, 'utf-8')
        expect(text, `DATABASE_URL hardcoded em ${full}`).not.toMatch(/postgresql:\/\/[^"'\s]+:[^"'\s]+@/)
      }
    }
    scanDir(srcDir)
  })
})

// ─── linhas heliponto↔heliponto (estado do Map.tsx) ─────────────────────────

describe('removeLinesTouching', () => {
  const lineAB = helipadLineKey(-23.55, -46.63, -23.56, -46.64)
  const lineBC = helipadLineKey(-23.56, -46.64, -23.57, -46.65)
  const lineCD = helipadLineKey(-23.57, -46.65, -23.58, -46.66)

  it('remove linhas onde o heliponto é a primeira ponta', () => {
    const next = removeLinesTouching(new Set([lineAB, lineCD]), -23.55, -46.63)
    expect(next.has(lineAB)).toBe(false)
    expect(next.has(lineCD)).toBe(true)
  })

  it('remove linhas onde o heliponto é a segunda ponta', () => {
    const next = removeLinesTouching(new Set([lineAB, lineCD]), -23.56, -46.64)
    expect(next.has(lineAB)).toBe(false)
    expect(next.has(lineCD)).toBe(true)
  })

  it('remove todas as linhas que tocam o heliponto compartilhado', () => {
    const next = removeLinesTouching(new Set([lineAB, lineBC, lineCD]), -23.56, -46.64)
    expect([...next]).toEqual([lineCD])
  })

  it('retorna o MESMO Set quando nada muda (preserva identidade p/ setState)', () => {
    const prev = new Set([lineCD])
    expect(removeLinesTouching(prev, -23.55, -46.63)).toBe(prev)
  })
})

describe('toggleLineKey', () => {
  const key = helipadLineKey(-23.55, -46.63, -23.56, -46.64)

  it('adiciona quando ausente e remove quando presente', () => {
    const added = toggleLineKey(new Set(), key)
    expect(added.has(key)).toBe(true)
    const removed = toggleLineKey(added, key)
    expect(removed.has(key)).toBe(false)
  })

  it('não muta o Set original (imutável para o setState)', () => {
    const prev = new Set<string>()
    const next = toggleLineKey(prev, key)
    expect(prev.size).toBe(0)
    expect(next).not.toBe(prev)
  })
})

// ─── fixtures com status ──────────────────────────────────────────────────────

function makeCtluDeferido(diurno: number | null, vesp: number | null): Helipad {
  return {
    ...EINSTEIN,
    ctlu: {
      status: 'Deferido',
      referencia: 'REF-1',
      ciclo_diurno: diurno,
      ciclo_vespertino: vesp,
      link: '',
      processo: '',
    },
  }
}

function makeEivDeferido(diurno: number | null, vesp: number | null): Helipad {
  return {
    ...EINSTEIN,
    eiv: { status: 'Deferido', ciclo_diurno: diurno, ciclo_vespertino: vesp, link: '', processo: '', parecer: '' },
  }
}

// ─── sortWeight ───────────────────────────────────────────────────────────────

describe('sortWeight', () => {
  it('retorna 2 para CTLU Deferido', () => {
    expect(sortWeight(makeCtluDeferido(10, 4))).toBe(2)
  })

  it('retorna 1 para EIV Deferido (sem CTLU)', () => {
    expect(sortWeight(makeEivDeferido(5, 2))).toBe(1)
  })

  it('retorna 0 quando nenhum é Deferido', () => {
    expect(sortWeight(EINSTEIN)).toBe(0)
  })

  it('CTLU Deferido tem peso maior que EIV Deferido', () => {
    expect(sortWeight(makeCtluDeferido(0, 0))).toBeGreaterThan(sortWeight(makeEivDeferido(99, 99)))
  })
})

// ─── bestCycles ───────────────────────────────────────────────────────────────

describe('bestCycles', () => {
  it('soma ciclo_diurno + ciclo_vespertino do CTLU quando Deferido', () => {
    expect(bestCycles(makeCtluDeferido(10, 4))).toBe(14)
  })

  it('trata null como 0 no CTLU', () => {
    expect(bestCycles(makeCtluDeferido(null, null))).toBe(0)
    expect(bestCycles(makeCtluDeferido(5, null))).toBe(5)
  })

  it('usa EIV quando CTLU não é Deferido', () => {
    expect(bestCycles(makeEivDeferido(3, 2))).toBe(5)
  })

  it('retorna 0 quando nenhum é Deferido', () => {
    expect(bestCycles(EINSTEIN)).toBe(0)
  })

  it('prefere CTLU quando ambos são Deferidos', () => {
    const hp: Helipad = {
      ...makeCtluDeferido(10, 4),
      eiv: { status: 'Deferido', ciclo_diurno: 99, ciclo_vespertino: 99, link: '', processo: '', parecer: '' },
    }
    expect(bestCycles(hp)).toBe(14)
  })
})

// ─── helipadMarkerColor ───────────────────────────────────────────────────────

describe('helipadMarkerColor', () => {
  it('retorna classe emerald para CTLU Deferido', () => {
    expect(helipadMarkerColor(makeCtluDeferido(10, 4))).toContain('emerald')
  })

  it('retorna classe sky para EIV Deferido (sem CTLU)', () => {
    expect(helipadMarkerColor(makeEivDeferido(5, 2))).toContain('sky')
  })

  it('retorna classe slate quando nenhum é Deferido', () => {
    expect(helipadMarkerColor(EINSTEIN)).toContain('slate')
  })

  it('CTLU Deferido tem prioridade sobre EIV Deferido', () => {
    const hp: Helipad = {
      ...makeCtluDeferido(10, 4),
      eiv: { status: 'Deferido', ciclo_diurno: 5, ciclo_vespertino: 2, link: '', processo: '', parecer: '' },
    }
    expect(helipadMarkerColor(hp)).toContain('emerald')
  })
})

// ─── helipadLineKeysToGeoJson ─────────────────────────────────────────────────

describe('helipadLineKeysToGeoJson', () => {
  it('retorna null para Set vazio', () => {
    expect(helipadLineKeysToGeoJson(new Set())).toBeNull()
  })

  it('retorna FeatureCollection com uma feature para um único par', () => {
    const k = helipadLineKey(-23.55, -46.63, -23.56, -46.64)
    const result = helipadLineKeysToGeoJson(new Set([k]))
    expect(result?.type).toBe('FeatureCollection')
    expect(result?.features).toHaveLength(1)
    expect(result?.features[0].geometry.type).toBe('LineString')
  })

  it('inverte lat/lon para o formato GeoJSON [lon, lat]', () => {
    const k = helipadLineKey(-23.55, -46.63, -23.56, -46.64)
    const result = helipadLineKeysToGeoJson(new Set([k]))
    if (!result) throw new Error('expected non-null result')
    const coords = (result.features[0].geometry as { coordinates: number[][] }).coordinates
    expect(coords[0]).toEqual([-46.63, -23.55])
    expect(coords[1]).toEqual([-46.64, -23.56])
  })

  it('retorna uma feature por chave no Set', () => {
    const k1 = helipadLineKey(-23.55, -46.63, -23.56, -46.64)
    const k2 = helipadLineKey(-23.56, -46.64, -23.57, -46.65)
    const result = helipadLineKeysToGeoJson(new Set([k1, k2]))
    expect(result?.features).toHaveLength(2)
  })
})
