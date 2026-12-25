export type Tab = 'live' | 'noise' | 'helipontos'

export const FOOTERS: Record<Tab, string> = {
  live: 'Atualizado a cada 5s · ADS-B · município de SP',
  noise: 'Estimativa · ISO 9613-2 · IBGE 2022 · município de SP',
  helipontos: 'Fonte: GeoSampa · Prefeitura SP · CTLU · EIV/RIV CADES',
}
