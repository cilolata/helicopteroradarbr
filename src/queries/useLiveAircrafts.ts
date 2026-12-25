import useSWR from 'swr'
import { Aircraft } from '../interfaces/aircraft'
import { API_BASE, apiFetch } from '../config'
import { isBlockedCallsign } from '../utils/blocklist'

async function fetchLive(url: string): Promise<Aircraft[]> {
  const res = await apiFetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data: Aircraft[] = await res.json()
  return data.filter(ac => !isBlockedCallsign(ac.callsign))
}

export function useLiveAircrafts() {
  return useSWR<Aircraft[], Error>(
    `${API_BASE}/aircrafts`,
    fetchLive,
    {
      refreshInterval: 5_000,
      dedupingInterval: 4_000,
      revalidateOnFocus: false,
      shouldRetryOnError: false,
    }
  )
}
