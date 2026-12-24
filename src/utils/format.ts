export function fmt(val: number | null, unit: string): string {
  return val != null ? `${val} ${unit}` : '—'
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/** Interpola um par [lat, lon] — base de toda animação de posição no mapa. */
export function lerpPoint(
  from: readonly [number, number],
  to:   readonly [number, number],
  t:    number,
): [number, number] {
  return [lerp(from[0], to[0], t), lerp(from[1], to[1], t)]
}
