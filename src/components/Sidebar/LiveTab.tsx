import { FaHelicopter } from 'react-icons/fa'
import { useAffectedDistricts, useExposure } from '../../hooks/useExposure'
import type { Aircraft } from '../../interfaces/aircraft'
import { useHistoryAircrafts } from '../../queries/useHistoryAircrafts'
import { useLiveAircrafts } from '../../queries/useLiveAircrafts'
import { useTrackingStore } from '../../stores/trackingStore'
import type { ExposureResult } from '../../utils/exposureUtils'
import { fmt } from '../../utils/format'

function todayBRT() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
}

// ICAO aircraft type code → friendly name (most common types in Brazil)
const ICAO_TYPE: Record<string, string> = {
  A139: 'AgustaWestland AW139',
  A109: 'AgustaWestland AW109',
  AW19: 'Leonardo AW189',
  AW16: 'Leonardo AW169',
  EC35: 'Airbus H135',
  EC45: 'Airbus H145',
  EC30: 'Airbus AS350',
  EC25: 'Airbus AS355',
  EC20: 'Airbus EC120',
  AS50: 'Airbus AS350',
  B06: 'Bell 206',
  B07: 'Bell 407',
  B427: 'Bell 427',
  B429: 'Bell 429',
  B505: 'Bell 505',
  R44: 'Robinson R44',
  R66: 'Robinson R66',
  S76: 'Sikorsky S-76',
  H60: 'Sikorsky S-70',
  MD52: 'MD 520N',
  MD50: 'MD 500',
}

function modelName(code: string): string {
  return ICAO_TYPE[code.toUpperCase()] ?? code
}

function fmtPop(n: number): string {
  if (n === 0) return '0'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} M`
  if (n >= 1_000) return `${Math.round(n / 1_000)} mil`
  return String(n)
}

const BANDS = [
  { key: 'db80' as const, label: '≥80 dB', color: '#FF6500' },
  { key: 'db70' as const, label: '≥70 dB', color: '#FFA000' },
  { key: 'db60' as const, label: '≥60 dB', color: '#FFEB3B' },
]

function AircraftExposure({ ac }: { ac: Aircraft }) {
  const exposure: ExposureResult = useExposure([ac])
  const districts = useAffectedDistricts(ac)
  const visible = BANDS.filter((b) => exposure[b.key] > 0)

  return (
    <div className="rounded-xl px-3 py-2 col-span-2" style={{ background: 'rgba(255,255,255,0.6)' }}>
      <p className="text-[10px] text-gray-400 uppercase tracking-widest mb-1">Moradores expostos</p>
      {visible.length === 0 ? (
        <p className="text-xs text-gray-400">sem dados</p>
      ) : (
        <div className="space-y-0.5">
          {visible.map(({ key, label, color }) => (
            <div key={key} className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: color }} />
              <span className="text-xs font-mono font-semibold text-gray-800 w-14 tabular-nums">
                {fmtPop(exposure[key])}
              </span>
              <span className="text-[10px] text-gray-500">{label}</span>
            </div>
          ))}
          {districts.length > 0 && (
            <div className="pt-1 mt-0.5 border-t border-gray-100">
              <p className="text-[10px] text-gray-400 uppercase tracking-widest mb-0.5">Distritos (≥70 dB)</p>
              <p className="text-[11px] text-gray-700 leading-snug">
                {districts.map((d) => d.name.charAt(0).toUpperCase() + d.name.slice(1).toLowerCase()).join(', ')}
              </p>
            </div>
          )}
          <p className="text-[9px] text-amber-600 mt-0.5 font-medium">⚠ apenas uma estimativa</p>
          <p className="text-[9px] text-gray-400">IBGE Censo 2022 · ISO 9613-2 · campo livre</p>
        </div>
      )}
    </div>
  )
}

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
