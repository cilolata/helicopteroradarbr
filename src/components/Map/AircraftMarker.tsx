import { useAircraftMarker } from '../../hooks/useAircraftMarker'
import type { Aircraft } from '../../interfaces/aircraft'

interface Props {
  ac: Aircraft
  tracked: boolean
  onSelect: () => void
}

export function AircraftMarker({ ac, tracked, onSelect }: Props) {
  useAircraftMarker(ac, tracked, onSelect)
  return null
}
