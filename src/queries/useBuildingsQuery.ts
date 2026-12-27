import useSWRImmutable from 'swr/immutable'

export interface Buildings {
  lat0: number
  lon0: number
  scale: number
  lat: number[]
  lon: number[]
}

export function useBuildingsQuery() {
  return useSWRImmutable<Buildings, Error>('/buildings.json', (url: string) =>
    fetch(url).then((r) => {
      if (!r.ok) throw new Error(`buildings.json not found (${r.status})`)
      return r.json()
    }),
  )
}
