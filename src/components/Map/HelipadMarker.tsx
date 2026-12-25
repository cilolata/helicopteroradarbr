import { useState } from 'react'
import { Marker } from 'react-map-gl/maplibre'
import type { Helipad } from '../../interfaces/helipad'
import { helipadMarkerColor, helipadsWithinRadius } from '../../utils/helipadUtils'
import { HelipadPopup } from './HelipadPopup'

interface Props {
  hp: Helipad
  allHelipads: Helipad[]
  onHide: () => void
  onToggleLine: (line: [[number, number], [number, number]]) => void
  activeLineKeys: Set<string>
}

export function HelipadMarker({ hp, allHelipads, onHide, onToggleLine, activeLineKeys }: Props) {
  const [showInfo, setShowInfo] = useState(false)
  const nearest = helipadsWithinRadius(hp, allHelipads, 200)

  return (
    <Marker latitude={hp.lat} longitude={hp.lon} anchor="center" style={{ zIndex: showInfo ? 1000 : 1 }}>
      <div className="relative">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            setShowInfo((s) => !s)
          }}
          title="Ver informações deste heliponto"
          className={`w-5 h-5 rounded-full border-2 text-sm font-black
                      flex items-center justify-center hover:brightness-95 shadow-lg cursor-pointer
                      ${helipadMarkerColor(hp)}`}
        >
          H
        </button>

        {showInfo && (
          <HelipadPopup
            hp={hp}
            nearest={nearest}
            activeLineKeys={activeLineKeys}
            onClose={() => setShowInfo(false)}
            onToggleLine={onToggleLine}
          />
        )}
      </div>
    </Marker>
  )
}
