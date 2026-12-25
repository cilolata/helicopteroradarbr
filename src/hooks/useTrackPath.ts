import { MutableRefObject, useEffect, useRef, useState } from 'react'
import { Aircraft } from '../interfaces/aircraft'
import { API_BASE, apiFetch } from '../config'

type Path = [number, number][]

async function fetchRoute(
  icao: string,
  signal: AbortSignal,
  cancelledRef: MutableRefObject<boolean>,
  loadingIcaoRef: MutableRefObject<string | null>,
  onLoaded: (historical: Path) => void,
): Promise<void> {
  try {
    const r = await apiFetch(`${API_BASE}/aircrafts/${icao}/route`, { signal })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const data: { lat: number; lon: number }[] = await r.json()
    if (!cancelledRef.current && loadingIcaoRef.current === icao)
      onLoaded(data.map(p => [p.lat, p.lon] as [number, number]))
  } catch {
    if (!cancelledRef.current && loadingIcaoRef.current === icao) onLoaded([])
  }
}

// Exported for direct unit testing — pure, no React involved.
export function appendPosition(prev: Path, lat: number, lon: number): Path {
  const last = prev[prev.length - 1]
  if (last && last[0] === lat && last[1] === lon) return prev
  const next = [...prev, [lat, lon] as [number, number]]
  return next.length > 2000 ? next.slice(-2000) : next
}

export function useTrackPath(aircrafts: Aircraft[], trackedIcao: string | null) {
  const [path, setPath]    = useState<Path>([])
  const prevTracked        = useRef<string | null>(null)
  const cancelledRef       = useRef(false)
  const loadingIcaoRef     = useRef<string | null>(null)
  // Always reflects the latest aircrafts without re-running the history effect
  const aircraftsRef       = useRef(aircrafts)
  aircraftsRef.current     = aircrafts

  // Load historical route when a new aircraft is selected
  useEffect(() => {
    if (!trackedIcao) {
      setPath([])
      prevTracked.current    = null
      loadingIcaoRef.current = null
      return
    }
    if (prevTracked.current === trackedIcao) return
    prevTracked.current    = trackedIcao

    setPath([])
    cancelledRef.current   = false
    loadingIcaoRef.current = trackedIcao
    const controller       = new AbortController()

    fetchRoute(trackedIcao, controller.signal, cancelledRef, loadingIcaoRef, (historical) => {
      // Immediately append the current live position so the trail tip is at the
      // helicopter's position right away — without this, the tip stays frozen at
      // the last DB-saved point until the next 5-second poll fires.
      const ac = aircraftsRef.current.find(a => a.icao_hex === trackedIcao)
      setPath(ac ? appendPosition(historical, ac.lat, ac.lon) : historical)
    })
    return () => { cancelledRef.current = true; controller.abort() }
  }, [trackedIcao])

  // Append live positions as polls arrive (cap at 2 000 points)
  useEffect(() => {
    if (!trackedIcao) return
    const ac = aircrafts.find(a => a.icao_hex === trackedIcao)
    if (!ac) return
    setPath(prev => appendPosition(prev, ac.lat, ac.lon))
  }, [aircrafts, trackedIcao])

  return path
}
