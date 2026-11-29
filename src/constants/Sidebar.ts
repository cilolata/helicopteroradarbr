export type Tab = 'live' | 'today' | 'helipads'

export const FOOTERS: Record<Tab, string> = {
  live:     'Atualizado a cada 5s · ADS-B · município de SP',
  today:    'Histórico por data · município de SP',
  helipads: 'Fonte: Prefeitura SP · CTLU/EIV',
}
