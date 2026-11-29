import { useQuery } from '@tanstack/react-query'
import { Aircraft } from '../interfaces/aircraft'
import { API_BASE } from '../config'
import { isBlockedCallsign } from '../utils/blocklist'

async function fetchHelicopters({ signal }: { signal: AbortSignal }): Promise<Aircraft[]> {
  const res = await fetch(`${API_BASE}/aircrafts`, { signal })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data: Aircraft[] = await res.json()
  return data.filter((ac) => ac.city === 'SP' && !isBlockedCallsign(ac.callsign))
}

export function useAircraftsQuery() {
  return useQuery({
    queryKey: ['aircrafts'],
    queryFn:  fetchHelicopters,
    refetchInterval: 5_000,
    staleTime:       4_000,
  })
}
