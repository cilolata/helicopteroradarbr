import { useState } from 'react'
import type { NoiseDistrict } from '../../queries/useNoiseDistricts'
import { fmtPop } from '../../utils/format'
import { noiseBandColor } from '../../utils/noiseUtils'

interface Props {
  d: NoiseDistrict
  rank: number
  max: number
}

export function DistrictRow({ d, rank, max }: Props) {
  const [open, setOpen] = useState(false)
  const displayed = d.maxResidents80 > 0 ? d.maxResidents80 : d.maxResidents70 > 0 ? d.maxResidents70 : d.maxResidents60
  const barW = max > 0 ? (displayed / max) * 100 : 0
  const color = noiseBandColor(d)

  return (
    <li className="border-b border-gray-100 last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full text-left pl-4 pr-6 py-2.5 hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-gray-400 w-4 shrink-0 tabular-nums">{rank}</span>
          <span className="text-sm font-semibold text-gray-900 flex-1 min-w-0 truncate capitalize">
            {d.name.charAt(0).toUpperCase() + d.name.slice(1).toLowerCase()}
          </span>
          <span className="text-xs font-mono font-semibold tabular-nums shrink-0 whitespace-nowrap" style={{ color }}>
            {fmtPop(displayed)}
          </span>
        </div>

        {/* Barra proporcional */}
        <div className="mt-1.5 ml-6 h-1.5 rounded-full bg-gray-200 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${barW}%`, background: color }}
          />
        </div>
      </button>

      {/* Detalhe expandido */}
      {open && (
        <div
          className="ml-6 mr-6 mb-2.5 rounded-xl px-3 py-2 space-y-1"
          style={{ background: 'rgba(255,255,255,0.7)' }}
        >
          {(
            [
              { label: 'Moradores ≥60 dB', value: fmtPop(d.maxResidents60) },
              { label: 'Moradores ≥70 dB', value: fmtPop(d.maxResidents70) },
              { label: 'Moradores ≥80 dB', value: fmtPop(d.maxResidents80) },
            ] as { label: string; value: string }[]
          ).map(({ label, value }) => (
            <div key={label} className="flex items-center justify-between">
              <span className="text-[10px] text-gray-400 uppercase tracking-widest">{label}</span>
              <span className="text-xs font-mono font-semibold tabular-nums text-gray-800 whitespace-nowrap">
                {value}
              </span>
            </div>
          ))}
        </div>
      )}
    </li>
  )
}
