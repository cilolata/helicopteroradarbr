import useSWRImmutable from 'swr/immutable'
import type { FeatureCollection } from 'geojson'

export function useDeceaRoutes() {
  return useSWRImmutable<FeatureCollection, Error>(
    '/decea_routes.json',
    (url: string) => fetch(url).then(r => r.json()),
  )
}
