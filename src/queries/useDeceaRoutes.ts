import type { FeatureCollection } from 'geojson'
import useSWRImmutable from 'swr/immutable'

export function useDeceaRoutes() {
  return useSWRImmutable<FeatureCollection, Error>('/decea_routes.json', (url: string) =>
    fetch(url).then((r) => r.json()),
  )
}
