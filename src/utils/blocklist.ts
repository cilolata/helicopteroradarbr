// Set via VITE_BLOCKED_CALLSIGNS env var (CSV, e.g. "PRPUB,PSGER").
// Never hardcode values here — identities of suppressed operators must stay out of source.
const raw = import.meta.env.VITE_BLOCKED_CALLSIGNS ?? ''
const BLOCKED_CALLSIGNS: string[] = raw
  .split(',')
  .map((s: string) => s.trim().toUpperCase().replace(/[\s-]/g, ''))
  .filter(Boolean)

function normalize(value: string | null | undefined): string {
  return (value ?? '').toUpperCase().replace(/[\s-]/g, '')
}

/** Retorna true se o callsign/matrícula pertence a uma aeronave bloqueada. */
export function isBlockedCallsign(callsign: string | null | undefined): boolean {
  const normalized = normalize(callsign)
  if (!normalized) return false
  return BLOCKED_CALLSIGNS.some((blocked) => normalized.includes(blocked))
}
