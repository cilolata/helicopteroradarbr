import useSWR from 'swr'
import { API_BASE, apiFetch } from '../config'

export interface NoiseDistrict {
  code:           string
  name:           string
  lat:            number | null
  lon:            number | null
  maxResidents60: number
  maxResidents70: number
  maxResidents80: number
  leq:            number   // Leq helicópteros (24h), dB(A)
}

interface NoiseDistrictsResponse {
  date:      string
  districts: NoiseDistrict[]
}

async function fetcher(url: string): Promise<NoiseDistrictsResponse> {
  const res = await apiFetch(url)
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
