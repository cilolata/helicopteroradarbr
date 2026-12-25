type Path = [number, number][]

export function appendPosition(prev: Path, lat: number, lon: number): Path {
  const last = prev[prev.length - 1]
  if (last && last[0] === lat && last[1] === lon) return prev
  const next = [...prev, [lat, lon] as [number, number]]
  return next.length > 2000 ? next.slice(-2000) : next
}
