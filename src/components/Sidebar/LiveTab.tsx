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
            className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors ${
              isTracked ? 'bg-blue-500/10' : 'hover:bg-white/[0.03]'
            }`}
          >
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                isTracked
                  ? 'bg-blue-500/20 ring-1 ring-blue-500/50'
                  : 'bg-yellow-400/15 ring-1 ring-yellow-400/20'
              }`}
            >
              <FaHelicopter
                size={12}
                className={isTracked ? 'text-blue-400' : 'text-yellow-400'}
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-base truncate leading-tight">
                {ac.callsign ?? ac.icao_hex}
              </p>
              <p className="text-sm text-gray-500 truncate leading-tight mt-0.5">
                {ac.owner ?? ac.icao_hex}
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-sm font-mono text-sky-400 leading-tight">
                {fmt(ac.altitude, 'ft')}
              </p>
              <p className="text-sm text-gray-500 leading-tight mt-0.5">
                {fmt(ac.ground_speed, 'kt')}
              </p>
            </div>
          </li>
        )
      })}
    </>
  )
}
