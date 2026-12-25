import useSWR from 'swr'
import { API_BASE, apiFetch } from '../config'
import type { DailyAircraft } from '../interfaces/aircraft'
import { isBlockedCallsign } from '../utils/blocklist'
import { todayBRT } from '../utils/format'

async function fetchHistory(url: string): Promise<DailyAircraft[]> {
  const res = await apiFetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data: DailyAircraft[] = await res.json()
  return data.filter((ac) => !isBlockedCallsign(ac.last_callsign))
}

export function useHistoryAircrafts(date: string, city = 'SP') {
  const isToday = date === todayBRT()
  return useSWR<DailyAircraft[], Error>(`${API_BASE}/aircrafts/history?date=${date}&city=${city}`, fetchHistory, {
    refreshInterval: isToday ? 30_000 : 0,
    dedupingInterval: isToday ? 25_000 : 0,
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  })
}
