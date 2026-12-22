import { FaHelicopter } from 'react-icons/fa'
import { fmt } from '../../utils/format'
import { useLiveAircrafts } from '../../queries/useLiveAircrafts'
import { useTrackingStore } from '../../stores/trackingStore'

export function LiveTab() {
  const { data: aircrafts = [] } = useLiveAircrafts()
  const { trackedIcao, toggle }  = useTrackingStore()

  if (aircrafts.length === 0) {
    return (
      <li className="px-4 py-10 text-center text-base text-gray-400">
        Aguardando dados...
      </li>
    )
  }

  return (
    <>
      {aircrafts.map((ac, index) => {
        const isTracked = trackedIcao === ac.icao_hex
        return (
          <li
            key={`${ac.icao_hex}-${index}`}
            onClick={() => toggle(ac.icao_hex)}
            className="flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors"
            style={{ background: isTracked ? '#a5affe33' : undefined }}
          >
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
              style={isTracked
                ? { background: '#a5affe', boxShadow: '0 0 0 1px #6479fd' }
                : { background: '#b4e6ef', boxShadow: '0 0 0 1px #92d9e5' }}
            >
              <FaHelicopter size={12} style={{ color: '#3d53cf' }} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-base text-gray-900 truncate leading-tight">
                {ac.callsign ?? ac.icao_hex}
              </p>
              <p className="text-sm text-gray-400 truncate leading-tight mt-0.5">
                {ac.icao_hex}
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-sm font-mono font-semibold leading-tight" style={{ color: '#3d53cf' }}>
                {fmt(ac.altitude, 'ft')}
              </p>
              <p className="text-sm font-mono leading-tight mt-0.5" style={{ color: '#9236b1' }}>
                {fmt(ac.ground_speed, 'kt')}
              </p>
            </div>
          </li>
        )
      })}
    </>
  )
}
