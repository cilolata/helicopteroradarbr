import { memo } from 'react'

// L_Amax thresholds: 70 dB validated by Caillet et al. (Airbus/Bruitparif, 2024) as onset
// of significant annoyance (NA70 events). 80 dB(A) approaches the NR-15 occupational
// action limit (85 dB(A) for 8 h) — NR-15's 1 h ceiling is 100 dB(A), not 80.
const ISOLINES = [
  { hex: '#FF3D00', label: '≥ 80 dB(A)', desc: 'incômodo severo' },
  { hex: '#FF9800', label: '≥ 70 dB(A)', desc: 'início do incômodo (NA70)' },
  { hex: '#FFEB3B', label: '≥ 60 dB(A)', desc: 'audível no solo' },
] as const

export const NoiseLegend = memo(function NoiseLegend() {
  return (
    <div className="bg-gray-100 backdrop-blur-sm border border-[#E0E0E0] shadow-sm rounded-xl px-2.5 py-2 pointer-events-none select-none text-xs">
      <p className="mb-1.5 text-[10px] font-bold tracking-widest text-gray-400 uppercase">
        L<sub>Amax</sub> Estimado no Solo
      </p>
      {ISOLINES.map(({ hex, label, desc }) => (
        <div key={label} className="flex items-center gap-2 mb-1 last:mb-0">
          <span
            className="inline-block w-3 h-3 rounded-full shrink-0 border border-gray-200"
            style={{ background: hex }}
          />
          <span className="text-xs font-semibold text-gray-800 leading-none">{label}</span>
          {desc && (
            <span className="text-[10px] text-gray-500 leading-none">{desc}</span>
          )}
        </div>
      ))}
      <p className="mt-2 text-[9px] text-amber-600 leading-tight font-medium">
        ⚠ anéis = isólinha estimada · campo livre
      </p>
      <p className="mt-0.5 text-[9px] text-gray-400 leading-tight">
        ISO 9613-2 · Caillet et al. 2024 · NLR/EASA 2024 · SP 760 m MSL
      </p>
    </div>
  )
})
