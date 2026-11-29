export interface CtluInfo {
  status:          'Deferido' | 'Não encontrado'
  referencia:      string | null
  ciclo_diurno:    number | null
  ciclo_vespertino: number | null
  link:            string
  processo:        string
}

export interface EivInfo {
  status:          'Deferido' | 'Indeferido' | 'Não encontrada'
  ciclo_diurno:    number | null
  ciclo_vespertino: number | null
  link:            string
  processo:        string
  parecer:         string
}

export interface IndeferimentoInfo {
  link:      string
  processo?: string
}

export interface Helipad {
  name:             string
  address:          string
  lat:              number
  lon:              number
  oaci?:            string
  ciad?:            string
  ctlu:             CtluInfo
  eiv:              EivInfo
  portaria_anac?:   string
  portaria_anac_url?: string
  indeferimento?:   IndeferimentoInfo
  landings:         number
}
