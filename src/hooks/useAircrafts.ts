import { useEffect, useRef, useState } from 'react'
import { Aircraft } from '../interfaces/aircraft'
import { fetchHelicopters } from '../services/aircraft.service'
import { isBlockedCallsign } from '../utils/blocklist'
import { POLL_INTERVAL, FETCH_TIMEOUT } from '../constants/useAircrafts'

export function useAircrafts() {
  const [aircrafts, setAircrafts] = useState<Aircraft[]>([])
  const [error, setError]         = useState<string | null>(null)
  const controllerRef = useRef<AbortController | null>(null)
  const cancelledRef  = useRef(false)

  async function poll() {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT)
    try {
      const data = await fetchHelicopters(controller.signal)
      const visible = data.filter(ac => ac.city === 'SP' && !isBlockedCallsign(ac.callsign))
      if (!cancelledRef.current) { setAircrafts(visible); setError(null) }
    } catch (err: any) {
      if (!cancelledRef.current && err?.name !== 'AbortError') setError('Erro ao carregar dados')
    } finally {
      clearTimeout(timer)
    }
  }

  useEffect(() => {
    cancelledRef.current = false
    poll()
    const id = setInterval(poll, POLL_INTERVAL)
    return () => {
      cancelledRef.current = true
      clearInterval(id)
      controllerRef.current?.abort()
    }
  }, [])

  return { aircrafts, error }
}
