import useSWRImmutable from 'swr/immutable'
import type { Helipad } from '../interfaces/helipad'

async function fetchHelipads(url: string): Promise<Helipad[]> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

export function useHelipadsQuery() {
  return useSWRImmutable<Helipad[], Error>('/helipads.json', fetchHelipads)
}
