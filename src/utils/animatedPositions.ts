/**
 * Registro das posições *animadas* (as que o usuário vê na tela) de cada
 * aeronave, fora do estado React de propósito — ver "Map rendering —
 * animation architecture" no CLAUDE.md.
 *
 * Escritor único: AircraftMarker, uma vez por frame do seu lerp.
 * Leitores: camadas que precisam se manter em sincronia visual com o ícone
 * (NoiseHeatmap). Sincronia por construção — se a animação do marcador mudar,
 * as camadas leitoras seguem automaticamente.
 *
 * O array armazenado é mutado in-place (zero alocação por frame); leitores
 * que precisem guardar o valor entre frames devem copiá-lo.
 */
const positions = new Map<string, [number, number]>()

export function setAnimatedPosition(icao: string, lat: number, lon: number): void {
  const p = positions.get(icao)
  if (p) {
    p[0] = lat
    p[1] = lon
  } else {
    positions.set(icao, [lat, lon])
  }
}

export function getAnimatedPosition(icao: string): readonly [number, number] | undefined {
  return positions.get(icao)
}

export function clearAnimatedPosition(icao: string): void {
  positions.delete(icao)
}

// ---- Leitores compostos ----------------------------------------------------

interface Positioned {
  icao_hex: string
  lat: number
  lon: number
  altitude?: number | null
}

/**
 * Retorna cópias dos itens movidos para sua posição *na tela* (animada).
 * Itens sem entrada no registro mantêm a posição do servidor.
 */
export function withAnimatedPositions<T extends Positioned>(items: T[]): T[] {
  return items.map(item => {
    const p = positions.get(item.icao_hex)
    return p ? { ...item, lat: p[0], lon: p[1] } : item
  })
}

/**
 * Assinatura barata (~1 m de granularidade) para pular trabalho quando nada
 * se moveu — ex.: a janela ociosa entre polls quando todos os lerps acabaram.
 */
export function positionsSignature(items: readonly Positioned[]): string {
  return items
    .map(i => `${i.icao_hex}:${i.lat.toFixed(5)},${i.lon.toFixed(5)},${i.altitude ?? ''}`)
    .join('|')
}
