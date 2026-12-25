import { useAffectedDistricts, useExposure } from '../../hooks/useExposure'
import type { Aircraft } from '../../interfaces/aircraft'
import type { ExposureResult } from '../../utils/exposureUtils'
import { fmtPop } from '../../utils/format'

const BANDS = [
  { key: 'db80' as const, label: '≥80 dB', color: '#FF6500' },
  { key: 'db70' as const, label: '≥70 dB', color: '#FFA000' },
  { key: 'db60' as const, label: '≥60 dB', color: '#FFEB3B' },
]

interface Props {
  ac: Aircraft
}

export function AircraftExposure({ ac }: Props) {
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
