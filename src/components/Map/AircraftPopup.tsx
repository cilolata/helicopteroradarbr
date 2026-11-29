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
                    bg-gray-950/95 backdrop-blur-md
                    rounded-t-2xl md:rounded-2xl
                    border border-white/[0.08] shadow-2xl overflow-hidden text-white">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3 border-b border-white/[0.06]">
        <div className="w-9 h-9 rounded-full bg-blue-500/15 ring-1 ring-blue-500/50
                        flex items-center justify-center shrink-0">
          <FaHelicopter size={13} className="text-blue-400" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-base truncate leading-tight">
            {ac.callsign ?? ac.icao_hex}
          </p>
          <p className="text-sm text-gray-500 truncate">
            {ac.model ?? ac.icao_hex} · {time}
          </p>
        </div>
        <button
          onClick={onClose}
          title="Fechar painel e parar de rastrear"
          className="text-gray-400 hover:text-white transition-colors text-lg leading-none shrink-0"
        >✕</button>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-1.5 p-3">
        {([
          ['Altitude',   fmt(ac.altitude,     'ft'),     'text-cyan-300'],
          ['Velocidade', fmt(ac.ground_speed,  'kt'),     'text-green-300'],
          ['Heading',    fmt(ac.track,         '°'),      'text-yellow-300'],
          ['Vert. Rate', fmt(ac.vert_rate,     'ft/min'), 'text-orange-300'],
        ] as [string, string, string][]).map(([label, value, color]) => (
          <div key={label} className="bg-white/[0.04] rounded-xl px-3 py-2.5">
            <p className="text-[11px] text-gray-500 uppercase tracking-widest mb-0.5">{label}</p>
            <p className={`text-base font-mono font-semibold ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Owner / Operator */}
      {(ac.owner || ac.operator) && (
        <div className="px-4 pb-3 md:pb-3 space-y-0.5">
          {ac.owner    && <p className="text-sm text-gray-400"><span className="text-gray-400">Proprietário: </span>{ac.owner}</p>}
          {ac.operator && <p className="text-sm text-gray-400"><span className="text-gray-400">Operador: </span>{ac.operator}</p>}
        </div>
      )}

      {/* Safe-area spacer for iOS home indicator */}
      <div className="md:hidden h-5" />
    </div>
  )
}
