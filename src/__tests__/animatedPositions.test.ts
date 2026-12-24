import { describe, it, expect, afterEach } from 'vitest'
import {
  setAnimatedPosition,
  getAnimatedPosition,
  clearAnimatedPosition,
  withAnimatedPositions,
  positionsSignature,
} from '../utils/animatedPositions'
import { lerp } from '../utils/format'

/**
 * O registro de posições animadas é a fonte única de verdade do que o usuário
 * vê na tela: o AircraftMarker escreve a cada frame do lerp e o NoiseHeatmap
 * lê no seu loop RAF. Estes testes garantem o contrato de sincronia — a onda
 * de som sempre lê exatamente a posição que o ícone acabou de desenhar.
 */

const ICAO = 'E48832'

afterEach(() => clearAnimatedPosition(ICAO))

describe('Registro de posições animadas', () => {
  it('retorna undefined para aeronave desconhecida', () => {
    expect(getAnimatedPosition('INEXISTENTE')).toBeUndefined()
  })

  it('armazena e recupera a posição escrita', () => {
    setAnimatedPosition(ICAO, -23.55, -46.63)
    expect(getAnimatedPosition(ICAO)).toEqual([-23.55, -46.63])
  })

  it('sobrescreve in-place a cada frame (zero alocação)', () => {
    setAnimatedPosition(ICAO, -23.55, -46.63)
    const ref = getAnimatedPosition(ICAO)
    setAnimatedPosition(ICAO, -23.56, -46.64)
    expect(getAnimatedPosition(ICAO)).toBe(ref)
    expect(ref).toEqual([-23.56, -46.64])
  })

  it('remove a entrada quando o marcador desmonta', () => {
    setAnimatedPosition(ICAO, -23.55, -46.63)
    clearAnimatedPosition(ICAO)
    expect(getAnimatedPosition(ICAO)).toBeUndefined()
  })
})

describe('Sincronia marcador ↔ onda de som', () => {
  const POLL_MS = 5000

  it('a cada frame do lerp, o leitor vê a mesma posição que o ícone', () => {
    const from: [number, number] = [-23.55, -46.63]
    const to:   [number, number] = [-23.57, -46.65]

    for (const elapsed of [0, 1250, 2500, 3750, 5000]) {
      const t   = Math.min(elapsed / POLL_MS, 1)
      const lat = lerp(from[0], to[0], t)
      const lon = lerp(from[1], to[1], t)
      // AircraftMarker.startLerp escreve…
      setAnimatedPosition(ICAO, lat, lon)
      // …e o tick do NoiseHeatmap lê o mesmo valor no mesmo frame.
      expect(getAnimatedPosition(ICAO)).toEqual([lat, lon])
    }
    expect(getAnimatedPosition(ICAO)).toEqual(to)
  })

  it('um poll no meio da animação parte da posição animada, não da do servidor', () => {
    const from: [number, number] = [-23.55, -46.63]
    const to:   [number, number] = [-23.57, -46.65]

    // Lerp interrompido na metade (t=0.5)
    const midLat = lerp(from[0], to[0], 0.5)
    const midLon = lerp(from[1], to[1], 0.5)
    setAnimatedPosition(ICAO, midLat, midLon)

    // Novo lerp deve partir de uma CÓPIA do valor do registro — o array
    // original é mutado in-place pelos frames seguintes.
    const p = getAnimatedPosition(ICAO)!
    const nextFrom: [number, number] = [p[0], p[1]]
    expect(nextFrom).toEqual([midLat, midLon])

    setAnimatedPosition(ICAO, -23.561, -46.641) // frame seguinte muta o registro
    expect(nextFrom).toEqual([midLat, midLon])  // a cópia permanece íntegra
  })
})

describe('withAnimatedPositions — composição com a lista do poll', () => {
  const server = { icao_hex: ICAO, lat: -23.55, lon: -46.63, altitude: 800 }

  it('substitui lat/lon pela posição animada quando ela existe', () => {
    setAnimatedPosition(ICAO, -23.56, -46.64)
    const [moved] = withAnimatedPositions([server])
    expect(moved.lat).toBe(-23.56)
    expect(moved.lon).toBe(-46.64)
    expect(moved.altitude).toBe(800) // demais campos preservados
  })

  it('mantém a posição do servidor quando não há entrada no registro', () => {
    const [kept] = withAnimatedPositions([server])
    expect(kept).toBe(server) // mesma referência — zero cópia desnecessária
  })

  it('não muta o item original', () => {
    setAnimatedPosition(ICAO, -23.56, -46.64)
    withAnimatedPositions([server])
    expect(server.lat).toBe(-23.55)
  })

  it('lista vazia → lista vazia', () => {
    expect(withAnimatedPositions([])).toEqual([])
  })
})

describe('positionsSignature — skip de trabalho ocioso', () => {
  const a = { icao_hex: 'AAA111', lat: -23.55, lon: -46.63, altitude: 800 }
  const b = { icao_hex: 'BBB222', lat: -23.60, lon: -46.70, altitude: 1200 }

  it('mesmas posições → mesma assinatura (tick é pulado)', () => {
    expect(positionsSignature([a, b])).toBe(positionsSignature([a, b]))
  })

  it('movimento acima de ~1 m muda a assinatura', () => {
    const moved = { ...a, lat: a.lat + 0.0001 } // ~11 m
    expect(positionsSignature([moved, b])).not.toBe(positionsSignature([a, b]))
  })

  it('mudança de altitude muda a assinatura (raio de ruído depende dela)', () => {
    const climbed = { ...a, altitude: 1500 }
    expect(positionsSignature([climbed])).not.toBe(positionsSignature([a]))
  })

  it('aeronave entrando ou saindo muda a assinatura', () => {
    expect(positionsSignature([a])).not.toBe(positionsSignature([a, b]))
  })

  it('altitude null não quebra a assinatura', () => {
    const grounded = { ...a, altitude: null }
    expect(() => positionsSignature([grounded])).not.toThrow()
  })
})
