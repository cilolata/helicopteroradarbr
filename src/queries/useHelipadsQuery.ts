import useSWR from 'swr'
import { Helipad } from '../interfaces/helipad'

async function fetchHelipads(url: string): Promise<Helipad[]> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

export function useHelipadsQuery() {
  return useSWR<Helipad[], Error>(
    '/helipads.json',
    fetchHelipads,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      refreshInterval: 0,
      shouldRetryOnError: false,
    }
  )
}
