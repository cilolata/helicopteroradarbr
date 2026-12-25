import { FaHelicopter } from 'react-icons/fa'
import { useHistoryAircrafts } from '../../queries/useHistoryAircrafts'
import { useLiveAircrafts } from '../../queries/useLiveAircrafts'
import { useTrackingStore } from '../../stores/trackingStore'
import { fmt, modelName, todayBRT } from '../../utils/format'
import { AircraftExposure } from './AircraftExposure'

export function LiveTab() {
  const { data: aircrafts = [] } = useLiveAircrafts()
  const { trackedIcao, toggle } = useTrackingStore()
  const { data: todayList = [] } = useHistoryAircrafts(todayBRT())

  return (
    <>
      {/* Total de voos do dia */}
      <li className="px-4 py-2 flex items-center justify-between border-b border-gray-100 bg-gray-50">
        <span className="text-xs text-gray-500">Voos hoje (SP)</span>
        <span className="text-sm font-mono font-semibold tabular-nums" style={{ color: '#3d53cf' }}>
          {todayList.length}
        </span>
      </li>
      {aircrafts.length === 0 && (
        <li className="px-4 py-10 text-center text-base text-gray-400">Aguardando dados...</li>
      )}
      {aircrafts.map((ac, index) => {
        const isTracked = trackedIcao === ac.icao_hex
        return (
          <li
            key={`${ac.icao_hex}-${index}`}
            onClick={() => toggle(ac.icao_hex)}
            className="transition-colors border-b border-[#E0E0E0] cursor-pointer"
            style={{ background: isTracked ? '#a5affe22' : undefined }}
          >
            {/* Row */}
            <div className="flex items-center gap-3 px-4 py-3">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                style={
                  isTracked
                    ? { background: '#a5affe', boxShadow: '0 0 0 1px #6479fd' }
                    : { background: '#b4e6ef', boxShadow: '0 0 0 1px #92d9e5' }
                }
              >
                <FaHelicopter size={12} style={{ color: '#3d53cf' }} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-base text-gray-900 truncate leading-tight">
                  {ac.callsign ?? ac.icao_hex}
                </p>
                <p className="text-xs text-gray-400 truncate leading-tight mt-0.5">
                  {ac.model ? modelName(ac.model) : ac.icao_hex}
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
            </div>

            {/* Expanded detail — só quando rastreado */}
            {isTracked && (
              <div className="px-4 pb-3 pt-0.5 grid grid-cols-2 gap-1.5 border-t border-[#E0E0E0]/60">
                {(
                  [
                    ['Altitude', fmt(ac.altitude, 'ft'), '#3d53cf'],
                    ['Velocidade', fmt(ac.ground_speed, 'kt'), '#6479fd'],
                    ['Heading', fmt(ac.track, '°'), '#9236b1'],
                    ['Vert. Rate', fmt(ac.vert_rate, 'ft/min'), '#cc64eb'],
                  ] as [string, string, string][]
                ).map(([label, value, color]) => (
                  <div key={label} className="rounded-xl px-3 py-2" style={{ background: 'rgba(255,255,255,0.6)' }}>
                    <p className="text-[10px] text-gray-400 uppercase tracking-widest mb-0.5">{label}</p>
                    <p className="text-sm font-mono font-semibold" style={{ color }}>
                      {value}
                    </p>
                  </div>
                ))}
                <AircraftExposure ac={ac} />
              </div>
            )}
          </li>
        )
      })}
    </>
  )
}
