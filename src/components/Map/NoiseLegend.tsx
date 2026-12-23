import { memo } from 'react'

const ISOLINES = [
  { hex: '#FF6500', label: '≥ 80 dB(A)', desc: 'risco auditivo (NR-15 < 1h)' },
  { hex: '#FFA000', label: '75 dB(A)',   desc: '' },
  { hex: '#FFEB3B', label: '70 dB(A)',   desc: 'limite ambiental recomendado' },
] as const

export const NoiseLegend = memo(function NoiseLegend() {
  return (
    <div className="fixed bottom-24 left-3 z-20 bg-black/80 backdrop-blur-md border border-white/[0.08] rounded-xl px-3.5 py-2.5 min-w-45 pointer-events-none select-none">
      <p className="mb-2 text-[11px] font-bold tracking-widest text-white/50 uppercase">
        Ruído Estimado no Solo
      </p>
      {ISOLINES.map(({ hex, label, desc }) => (
        <div key={label} className="flex items-center gap-2 mb-[5px] last:mb-0">
          <span
            className="inline-block w-3 h-3 rounded-full shrink-0 border border-white/20"
            style={{ background: hex, boxShadow: `0 0 6px ${hex}` }}
          />
          <span className="text-xs font-semibold text-white leading-none">{label}</span>
          {desc && (
            <span className="text-[10px] text-white/40 leading-none">{desc}</span>
          )}
        </div>
      ))}
      <p className="mt-2.5 text-[9px] text-amber-400/60 leading-tight font-medium">
        ⚠ apenas uma estimativa
      </p>
      <p className="mt-0.5 text-[9px] text-white/25 leading-tight">
        ISO 9613-2 · NPS(A) @ 100 m slant · SP 760 m MSL
      </p>
    </div>
  )
})
