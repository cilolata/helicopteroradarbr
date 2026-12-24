import { useEffect, useRef } from 'react'
import { useMap } from 'react-map-gl/maplibre'

export function useMapClickDeselect(onDeselect: () => void) {
  const { current: map } = useMap()
  const ref = useRef(onDeselect)
  ref.current = onDeselect
  useEffect(() => {
    if (!map) return
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const nativeMap = (map as any).getMap()
    const handler = () => ref.current()
    nativeMap.on('click', handler)
    return () => nativeMap.off('click', handler)
  }, [map])
}
