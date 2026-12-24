import useSWRImmutable from 'swr/immutable'
import type { Blocks } from '../utils/exposureUtils'

export function useBlocksQuery() {
  return useSWRImmutable<Blocks, Error>(
    '/blocks.json',
    (url: string) => fetch(url).then(r => r.json()),
  )
}
