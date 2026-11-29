import { useQuery } from '@tanstack/react-query'
import { Helipad } from '../interfaces/helipad'

async function fetchHelipads({ signal }: { signal: AbortSignal }): Promise<Helipad[]> {
  const r = await fetch('/helipads.json', { signal })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}

export function useHelipadsQuery() {
  return useQuery({
    queryKey: ['helipads'],
    queryFn:  fetchHelipads,
    staleTime: Infinity,
    gcTime:    Infinity,
  })
}
