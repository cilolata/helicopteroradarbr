import { memo } from 'react'
import { COLOR_STOPS } from '../../utils/noiseUtils'

const ITEMS = [
  { color: COLOR_STOPS[0].rgb, label: '≥ 85 dB(A)', desc: 'próximo ao helicóptero' },
  { color: COLOR_STOPS[1].rgb, label: '~ 80 dB(A)', desc: '' },
  { color: COLOR_STOPS[2].rgb, label: '~ 75 dB(A)', desc: '' },
  { color: COLOR_STOPS[3].rgb, label: '= 70 dB(A)', desc: 'isólinha limite' },
] as const

function rgb([r, g, b]: readonly [number, number, number]) {
  return `rgb(${r},${g},${b})`
}

export const NoiseLegend = memo(function NoiseLegend() {
  return (
    <div className="fixed bottom-24 left-3 z-20 bg-black/80 backdrop-blur-md border border-white/[0.08] rounded-xl px-3.5 py-2.5 min-w-45 pointer-events-none select-none">
      <p className="mb-2 text-[11px] font-bold tracking-widest text-white/50 uppercase">
        Emissão de Ruído
      </p>
      {ITEMS.map(({ color, label, desc }) => (
        <div key={label} className="flex items-center gap-2 mb-[5px] last:mb-0">
          <span
            className="inline-block w-3 h-3 rounded-full shrink-0"
            style={{ background: rgb(color), boxShadow: `0 0 6px ${rgb(color)}` }}
          />
          <span className="text-xs font-semibold text-white leading-none">{label}</span>
          {desc && (
            <span className="text-[10px] text-white/40 leading-none">{desc}</span>
          )}
        </div>
      ))}
      <p className="mt-2 text-[9px] text-white/25 leading-tight">
        Raio dinâmico por altitude · ISO 9613-2
      </p>
    </div>
  )
})
