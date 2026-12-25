export function fmt(val: number | null, unit: string): string {
  return val != null ? `${val} ${unit}` : '—'
}

export function todayBRT(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
}

export function fmtPop(n: number): string {
  if (n === 0) return '0'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} M`
  if (n >= 1_000) return `${Math.round(n / 1_000)} mil`
  return String(n)
}

const ICAO_TYPE: Record<string, string> = {
  A139: 'AgustaWestland AW139',
  A109: 'AgustaWestland AW109',
  AW19: 'Leonardo AW189',
  AW16: 'Leonardo AW169',
  EC35: 'Airbus H135',
  EC45: 'Airbus H145',
  EC30: 'Airbus AS350',
  EC25: 'Airbus AS355',
  EC20: 'Airbus EC120',
  AS50: 'Airbus AS350',
  B06: 'Bell 206',
  B07: 'Bell 407',
  B427: 'Bell 427',
  B429: 'Bell 429',
  B505: 'Bell 505',
  R44: 'Robinson R44',
  R66: 'Robinson R66',
  S76: 'Sikorsky S-76',
  H60: 'Sikorsky S-70',
  MD52: 'MD 520N',
  MD50: 'MD 500',
}

export function modelName(code: string): string {
  return ICAO_TYPE[code.toUpperCase()] ?? code
}

export function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  })
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/** Interpola um par [lat, lon] — base de toda animação de posição no mapa. */
export function lerpPoint(from: readonly [number, number], to: readonly [number, number], t: number): [number, number] {
  return [lerp(from[0], to[0], t), lerp(from[1], to[1], t)]
}
