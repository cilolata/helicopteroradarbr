import { useQuery } from '@tanstack/react-query'
import { DailyAircraft } from '../interfaces/aircraft'
import { API_BASE } from '../config'
import { isBlockedCallsign } from '../utils/blocklist'

function todayBRT() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
}

async function fetchByDate(
  date: string,
  city: string,
  signal: AbortSignal,
): Promise<DailyAircraft[]> {
  const r = await fetch(`${API_BASE}/aircrafts/history?date=${date}&city=${city}`, { signal })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  const data: DailyAircraft[] = await r.json()
  return data.filter((ac) => !isBlockedCallsign(ac.last_callsign))
}

export function useDateAircraftsQuery(date: string, city = 'SP') {
  const isToday = date === todayBRT()
  return useQuery({
    queryKey:        ['aircrafts', 'history', date, city],
    queryFn:         ({ signal }) => fetchByDate(date, city, signal),
    refetchInterval: isToday ? 30_000 : false,
    staleTime:       isToday ? 25_000 : Infinity,
  })
}
