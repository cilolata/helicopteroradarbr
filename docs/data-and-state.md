# Dados e Estado

> **Escopo:** de onde os dados vêm (SWR), onde o estado de UI vive (Zustand) e os hooks de domínio. Para como os dados viram pixels em movimento, ver [map-animation.md](./map-animation.md).

## Fetching — SWR (`src/queries/`)

| Hook | Fonte | Política |
|---|---|---|
| [`useLiveAircrafts`](../src/queries/useLiveAircrafts.ts) | `GET /aircrafts` | poll 5 s, dedupe 4 s, sem retry/focus-revalidate; filtra callsigns de `VITE_BLOCKED_CALLSIGNS` |
| [`useHelipadsQuery`](../src/queries/useHelipadsQuery.ts) | `public/helipads.json` | `useSWRImmutable` — carrega uma vez |
| [`useBlocksQuery`](../src/queries/useBlocksQuery.ts) | `public/blocks.json` | immutable — setores censitários IBGE |
| [`useDeceaRoutes`](../src/queries/useDeceaRoutes.ts) | `public/decea_routes.json` | immutable — rotas DECEA |
| [`useNoiseDistricts`](../src/queries/useNoiseDistricts.ts) | `GET /aircrafts/noise/districts?date=` | poll 30 s para o dia de hoje (BRT); one-shot para datas passadas |
| [`useHistoryAircrafts`](../src/queries/useHistoryAircrafts.ts) | `GET /aircrafts/history?date=` | one-shot; chamado em `LiveTab` apenas para o contador "Voos hoje" |

Regra: hook novo que faz fetch entra aqui. Arquivo estático → `useSWRImmutable`.

## Estado de UI — Zustand (`src/stores/`)

| Store | Estado | Consumidores |
|---|---|---|
| [`trackingStore`](../src/stores/trackingStore.ts) | `trackedIcao`, `toggle`, `clear` | AppLayout, LiveTab, Map |
| [`helipadUiStore`](../src/stores/helipadUiStore.ts) | `visibleIndices`, contadores de pouso, toggles | App, HelipadPanel, useLandings |
| [`routesUiStore`](../src/stores/routesUiStore.ts) | `showRoutes` toggle | definido mas sem consumidores ativos atualmente |

Sem React Context para dados ou UI state — a migração de 2026 removeu os providers justamente porque o poll de 5 s re-renderizava dados estáticos.

## Hooks de domínio (`src/hooks/`)

| Hook | Responsabilidade |
|---|---|
| [`useTrackPath`](../src/hooks/useTrackPath.ts) | Trail da aeronave selecionada: busca rota histórica (`GET /aircrafts/:icao/route`), appenda a posição live imediatamente e a cada poll (`appendPosition`, exportada e pura), deduplica, cap de 2 000 pontos, cancela fetch em troca/deselect (AbortController + `loadingIcaoRef`) |
| [`useLandings`](../src/hooks/useLandings.ts) | Conta pousos: aeronave a < 350 m e < 300 m de altitude; `landedRef` garante 1 contagem por aeronave/heliponto. Chamado SÓ no `AppLayout` (nunca desmonta) |
| [`useExposure`](../src/hooks/useExposure.ts) | `computeExposure` para lista de aeronaves — moradores expostos agora por isófona (ver [noise-model.md](./noise-model.md)) |
| [`useAffectedDistricts`](../src/hooks/useExposure.ts) | `computeAffectedDistricts` para uma aeronave — top distritos dentro de R70; exibido no card expandido do LiveTab; requer `idx.dist` e `idx.districts` do `blocks.json` |
| [`useMapClickDeselect`](../src/hooks/useMapClickDeselect.ts) | Clique no mapa → deselect |
| [`useMapAutoFit`](../src/hooks/useMapAutoFit.ts) | `fitBounds` uma única vez na primeira lista não-vazia |
| [`useMapTracker`](../src/hooks/useMapTracker.ts) | `flyTo` na seleção, `easeTo` nos polls seguintes |

Os três últimos exigem `useMap()` e são chamados pelo componente nulo `MapBehaviors` dentro de `<MapGL>`.

## Rota da aeronave selecionada — fluxo completo

1. Clique no marcador → `trackingStore.toggle(icao)`.
2. `useTrackPath` limpa o trail, aborta fetch anterior e busca `GET /aircrafts/:icao/route` (backend: posições do dia BRT, `ORDER BY captured_at ASC`, cap 2 000).
3. Ao carregar, appenda a posição live atual — sem isso a ponta ficaria congelada no último ponto do banco até o próximo poll.
4. Cada poll appenda a nova posição (deduplicada); `TrackLayer` anima a ponta em sincronia com o ícone (ver [map-animation.md](./map-animation.md)).
5. Deselect ou aeronave sumiu da lista → trail limpo (`AppLayout` tem um efeito que chama `trackClear`).

## Sidebar — abas

| Aba | Componente | Dados |
|---|---|---|
| Ao Vivo | `LiveTab` | `useLiveAircrafts` + `useHistoryAircrafts(hoje)` (contador) + `useExposure` / `useAffectedDistricts` (card expandido) |
| Ruído | `NoiseTab` | `useNoiseDistricts` — `maxResidents60/70/80` e `Leq` 24h por distrito; seletor de data |

## Utilitários de formatação

`fmt(val, unit)` — número nullable → `"1200 ft"` ou `"—"`. `exportToPdf` em `utils/exportPdf.ts` (jsPDF + autotable) — disponível mas não exposto na UI principal.
