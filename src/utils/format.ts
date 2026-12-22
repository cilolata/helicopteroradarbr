export function fmt(val: number | null, unit: string): string {
  return val != null ? `${val} ${unit}` : '—'
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}
