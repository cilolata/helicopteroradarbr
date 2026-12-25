import { FaHelicopter } from 'react-icons/fa'
import type { Aircraft } from '../../interfaces/aircraft'
import { fmt } from '../../utils/format'

interface Props {
  ac: Aircraft
  onClose: () => void
}

export function AircraftCard({ ac, onClose }: Props) {
  const time = new Date(ac.captured_at).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  })

  return (
    <div
      className="absolute
                    bottom-0 left-0 right-0
                    md:bottom-6 md:left-1/2 md:-translate-x-1/2 md:right-auto md:w-80
                    z-20
                    bg-gray-100 backdrop-blur-md
                    rounded-t-2xl md:rounded-2xl
                    border border-[#E0E0E0] shadow-xl overflow-hidden text-gray-900"
    >
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3 border-b border-gray-100">
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
          style={{ background: '#a5affe', boxShadow: '0 0 0 1px #6479fd' }}
        >
          <FaHelicopter size={13} style={{ color: '#3d53cf' }} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-base text-gray-900 truncate leading-tight">{ac.callsign ?? ac.icao_hex}</p>
          <p className="text-sm text-gray-400 truncate">
            {ac.icao_hex} · {time}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Fechar painel e parar de rastrear"
          className="text-gray-400 hover:text-gray-700 transition-colors text-lg leading-none shrink-0"
        >
          ✕
        </button>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-1.5 p-3">
        {(
          [
            ['Altitude', fmt(ac.altitude, 'ft'), '#3d53cf'],
            ['Velocidade', fmt(ac.ground_speed, 'kt'), '#6479fd'],
            ['Heading', fmt(ac.track, '°'), '#92d9e5'],
            ['Vert. Rate', fmt(ac.vert_rate, 'ft/min'), '#cc64eb'],
          ] as [string, string, string][]
        ).map(([label, value, color]) => (
          <div key={label} className="bg-gray-50 rounded-xl px-3 py-2.5">
            <p className="text-[11px] text-gray-400 uppercase tracking-widest mb-0.5">{label}</p>
            <p className="text-base font-mono font-semibold" style={{ color }}>
              {value}
            </p>
          </div>
        ))}
      </div>

      <div className="md:hidden h-5" />
    </div>
  )
}
