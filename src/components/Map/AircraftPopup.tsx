import React from 'react'
import { FaHelicopter } from 'react-icons/fa'
import { Aircraft } from '../../interfaces/aircraft'
import { fmt } from '../../utils/format'

interface Props {
  ac:      Aircraft
  onClose: () => void
}

export function AircraftCard({ ac, onClose }: Props) {
  const time = new Date(ac.captured_at).toLocaleTimeString('pt-BR', {
    hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo',
  })

  return (
    <div className="absolute
                    bottom-0 left-0 right-0
                    md:bottom-6 md:left-6 md:right-auto md:w-72
                    z-20
                    bg-white/95 backdrop-blur-md
                    rounded-t-2xl md:rounded-2xl
                    border border-gray-200 shadow-xl overflow-hidden text-gray-900">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3 border-b border-gray-100">
        <div className="w-9 h-9 rounded-full bg-blue-50 ring-1 ring-blue-300
                        flex items-center justify-center shrink-0">
          <FaHelicopter size={13} className="text-blue-500" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-base text-gray-900 truncate leading-tight">
            {ac.callsign ?? ac.icao_hex}
          </p>
          <p className="text-sm text-gray-400 truncate">
            {ac.model ?? ac.icao_hex} · {time}
          </p>
        </div>
        <button
          onClick={onClose}
          title="Fechar painel e parar de rastrear"
          className="text-gray-400 hover:text-gray-700 transition-colors text-lg leading-none shrink-0"
        >✕</button>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-1.5 p-3">
        {([
          ['Altitude',   fmt(ac.altitude,     'ft'),     'text-sky-600'],
          ['Velocidade', fmt(ac.ground_speed,  'kt'),     'text-emerald-600'],
          ['Heading',    fmt(ac.track,         '°'),      'text-amber-600'],
          ['Vert. Rate', fmt(ac.vert_rate,     'ft/min'), 'text-orange-600'],
        ] as [string, string, string][]).map(([label, value, color]) => (
          <div key={label} className="bg-gray-50 rounded-xl px-3 py-2.5">
            <p className="text-[11px] text-gray-400 uppercase tracking-widest mb-0.5">{label}</p>
            <p className={`text-base font-mono font-semibold ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Owner / Operator */}
      {(ac.owner || ac.operator) && (
        <div className="px-4 pb-3 md:pb-3 space-y-0.5">
          {ac.owner    && <p className="text-sm text-gray-500"><span className="text-gray-400">Proprietário: </span>{ac.owner}</p>}
          {ac.operator && <p className="text-sm text-gray-500"><span className="text-gray-400">Operador: </span>{ac.operator}</p>}
        </div>
      )}

      <div className="md:hidden h-5" />
    </div>
  )
}
