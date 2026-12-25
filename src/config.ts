export const API_BASE = import.meta.env.VITE_API_URL ?? ''

const API_KEY = import.meta.env.VITE_API_KEY ?? ''

/** `fetch` wrapper que injeta `X-Api-Key` quando `VITE_API_KEY` está definida. Omite o header em dev (key vazia) para não exigir configuração local. */
export function apiFetch(url: string, init?: RequestInit): Promise<Response> {
  const headers = API_KEY
    ? { ...((init?.headers as Record<string, string>) ?? {}), 'X-Api-Key': API_KEY }
    : ((init?.headers as Record<string, string>) ?? {})
  return fetch(url, { ...init, headers })
}
