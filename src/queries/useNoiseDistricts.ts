import useSWR from 'swr'
import { API_BASE } from '../config'

export interface NoiseDistrict {
  code:        string
  name:        string
  lat:         number | null
  lon:         number | null
  min60:       number
  min70:       number
  min80:       number
  personMin70: number
}

interface NoiseDistrictsResponse {
  date:      string
  districts: NoiseDistrict[]
}

async function fetcher(url: string): Promise<NoiseDistrictsResponse> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

function todayBRT() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
}

export function useNoiseDistricts(date: string) {
  const isToday = date === todayBRT()
  return useSWR<NoiseDistrictsResponse, Error>(
    `${API_BASE}/aircrafts/noise/districts?date=${date}`,
    fetcher,
    {
      refreshInterval:   isToday ? 30_000 : 0,
      dedupingInterval:  isToday ? 25_000 : 0,
      revalidateOnFocus: false,
      shouldRetryOnError: false,
    }
  )
}
