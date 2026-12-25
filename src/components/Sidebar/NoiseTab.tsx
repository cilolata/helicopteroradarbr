import { useState } from 'react'
import { useNoiseDistricts } from '../../queries/useNoiseDistricts'
import { todayBRT } from '../../utils/format'
import { DistrictRow } from './DistrictRow'

export function NoiseTab() {
  const [date, setDate] = useState(todayBRT)
  const [infoOpen, setInfoOpen] = useState(false)
  const { data, isLoading } = useNoiseDistricts(date)
  const districts = data?.districts ?? []
  const top = districts.slice(0, 10)
  const [showAll, setShowAll] = useState(false)
  const visible = showAll ? districts : top
  const max70 = visible.length > 0 ? visible[0].maxResidents70 : 0

  return (
    <>
      {/* Cabeçalho informativo */}
      <div className="pl-4 pr-6 py-2 flex items-center gap-1.5 border-b border-gray-100 bg-gray-50">
        <button
          type="button"
          onClick={() => setInfoOpen((o) => !o)}
          className="text-gray-400 hover:text-gray-600 text-xs shrink-0 transition-colors"
          title="O que significam estes números?"
        >
          ℹ
        </button>
        <p className="text-xs text-gray-500 leading-snug">Moradores atingidos por ruído de helicópteros no dia</p>
      </div>

      {/* Painel explicativo */}
      {infoOpen && (
        <div className="pl-4 pr-6 py-3 border-b border-gray-100 bg-blue-50 space-y-2">
          <p className="text-xs text-gray-700 leading-relaxed">
            Estimativa do <strong>número de moradores</strong> simultaneamente expostos ao nível de ruído indicado —
            calculado no instante de maior impacto do dia.
          </p>
          <div className="space-y-1">
            {(
              [
                {
                  color: '#FFEB3B',
                  label: '≥ 60 dB',
                  desc: 'equivale a tráfego intenso; claramente audível ao ar livre',
                },
                {
                  color: '#FF9800',
                  label: '≥ 70 dB',
                  desc: 'incômodo significativo; acima da recomendação da OMS para áreas urbanas diurnas',
                },
                {
                  color: '#FF3D00',
                  label: '≥ 80 dB',
                  desc: 'ruído severo; próximo ao limite de risco auditivo (NR-15)',
                },
              ] as { color: string; label: string; desc: string }[]
            ).map(({ color, label, desc }) => (
              <div key={label} className="flex gap-2">
                <span className="w-2 h-2 rounded-full shrink-0 mt-0.5" style={{ background: color }} />
                <p className="text-[11px] text-gray-600 leading-snug">
                  <strong>{label}</strong> — {desc}
                </p>
              </div>
            ))}
          </div>
          <p className="text-[10px] text-gray-400 leading-snug">
            Modelo ISO 9613-2 · L<sub>ref</sub> = 86 dB(A) a 100 m · α = 3,5 dB/km · IBGE Censo 2022
          </p>
        </div>
      )}

      {/* Seletor de data */}
      <div className="pl-4 pr-6 py-2 bg-gray-50 border-b border-gray-100 flex items-center gap-2 shrink-0">
        <input
          type="date"
          value={date}
          max={todayBRT()}
          onChange={(e) => {
            setDate(e.target.value)
            setShowAll(false)
          }}
          className="flex-1 bg-white text-gray-900 text-sm rounded-lg px-2 py-1.5
                     border border-gray-300 focus:outline-none focus:border-yellow-400 cursor-pointer"
        />
        <span className="text-sm text-gray-400 shrink-0 tabular-nums">
          {isLoading ? '…' : `${districts.length} distritos`}
        </span>
      </div>

      {/* Lista */}
      {!isLoading && districts.length === 0 && (
        <li className="pl-4 pr-6 py-10 text-center text-base text-gray-400">Nenhum dado para esta data.</li>
      )}

      {visible.map((d, i) => (
        <DistrictRow key={d.code} d={d} rank={i + 1} max={max70} />
      ))}

      {/* Expandir/recolher */}
      {districts.length > 10 && (
        <li className="pl-4 pr-6 py-2 text-center border-t border-gray-100">
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="text-xs text-gray-400 hover:text-gray-700 transition-colors"
          >
            {showAll ? 'Ver menos ▴' : `Ver todos (${districts.length}) ▾`}
          </button>
        </li>
      )}

      {districts.length > 0 && (
        <li className="pl-4 pr-6 pt-1 pb-2">
          <p className="text-[9px] text-amber-600 font-medium">
            ⚠ apenas uma estimativa · campo livre · sem efeito cânion urbano
          </p>
          <p className="text-[9px] text-gray-400">
            ISO 9613-2 · L<sub>ref</sub>=86 dB · α=3,5 dB/km · IBGE Censo 2022
          </p>
        </li>
      )}
    </>
  )
}
