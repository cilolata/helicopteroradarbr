import { useMapAutoFit } from '../../hooks/useMapAutoFit'
import { useMapClickDeselect } from '../../hooks/useMapClickDeselect'
import { useMapTracker } from '../../hooks/useMapTracker'
import type { Aircraft } from '../../interfaces/aircraft'

interface Props {
  aircrafts: Aircraft[]
  trackedIcao: string | null
  onDeselect: () => void
}

export function MapBehaviors({ aircrafts, trackedIcao, onDeselect }: Props) {
  useMapClickDeselect(onDeselect)
  useMapAutoFit(aircrafts)
  useMapTracker(aircrafts, trackedIcao)
  return null
}
