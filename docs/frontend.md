# Frontend — Documentação

Aplicação React + TypeScript + Vite que exibe helicópteros ao vivo no município de São Paulo em um mapa interativo, com histórico de voos e informações de helipontos.

---

## Visão geral

```
App.tsx
└── Providers: QueryClientProvider → AircraftProvider → TrackingProvider → HelipadProvider
    └── AppLayout
        ├── Map (MapLibre GL via react-map-gl)
        │   ├── AircraftMarker   — marcador animado por lerp
        │   ├── HelipadMarker    — marcador de heliponto
        │   └── MapControls      — fitBounds automático
        └── Sidebar
            ├── LiveTab          — aeronaves em tempo real
            ├── HistoryTab       — histórico por data
            └── HelipadTab       — helipontos e permissões
```

---

## Arquitetura de pastas

```
src/
  interfaces/        TypeScript interfaces: Aircraft, Helipad, ExportRow
  types/             aliases de tipos
  queries/           TanStack Query hooks:
                       useAircraftsQuery    — polling GET /aircrafts
                       useHelipadsQuery     — carrega helipads.json
                       useDateAircraftsQuery — GET /aircrafts/history?date=
  stores/            Zustand stores:
                       trackingStore     — ICAO rastreado (toggle/clear)
                       helipadUiStore    — índices visíveis + contadores de pouso
                       routesUiStore     — toggle de exibição de rotas DECEA
  hooks/             Hooks customizados:
                       useLandings       — conta pousos por heliponto
                       useTrackPath      — trail de posições da aeronave rastreada
  components/
    Map/             RadarMap + marcadores + controls + popups
    Sidebar/         Sidebar (container), LiveTab, HistoryTab, HelipadTab
    common/          ErrorBanner, ExternalLink, HamburgerButton
    helipad/         PermitSection
  utils/
    geo.ts           isInsideSP — polígono IBGE do município de SP
    format.ts        fmt — formata valores com unidade ou retorna '—'
    blocklist.ts     normalização e filtragem de matrículas bloqueadas
    helipadUtils.ts  distanceM, nearestHelipads, helipadsWithinRadius, cycleLabel
    exportPdf.ts     exportação jsPDF + autotable
    markerIcon.ts    makeHelicopterIcon — ícone SVG animado
  config.ts          API_BASE = VITE_API_URL ?? ''
```

---

## Gerenciamento de estado

### TanStack Query (dados remotos)

| Hook | Fonte | Comportamento |
|------|-------|---------------|
| `useAircraftsQuery` | `GET /aircrafts` | Polling a cada 5 s com AbortController + timeout de 8 s |
| `useHelipadsQuery` | `/helipads.json` | Cache permanente (staleTime: Infinity) |
| `useDateAircraftsQuery` | `GET /aircrafts/history?date=` | Sob demanda; filtra `VITE_BLOCKED_CALLSIGNS` no resultado |

### Zustand (estado local/UI)

| Store | Estado | Ações |
|-------|--------|-------|
| `trackingStore` | `trackedIcao: string \| null` | `toggle(icao)`, `clear()` |
| `helipadUiStore` | `visibleIndices: Set<number>`, `landingCounts: number[]` | `toggle(i)`, `toggleAll(n)`, `setLandingCounts(arr)` |
| `routesUiStore` | `showRoutes: boolean` | `toggle()` |

---

## Hooks

### `useTrackPath(aircrafts, trackedIcao)`

Mantém o trail de posições da aeronave rastreada:

1. Ao selecionar um ICAO, busca `GET /aircrafts/:icao/route` (rota histórica desde meia-noite BRT).
2. A cada atualização de `aircrafts`, appenda a posição atual se diferente da última.
3. Deduplicação de posições idênticas.
4. Cap de 2 000 pontos (descarta os mais antigos).
5. Ao trocar de ICAO, limpa o trail imediatamente e cancela o fetch anterior via `AbortController`.

### `useLandings(helipads, aircrafts)`

Detecta pousos em helipontos:

- Raio de 350 m + altitude < 300 m (≈ 984 ft).
- Deduplicação por `icao_hex`: cada aeronave conta uma única vez por heliponto.
- Atualiza `helipadUiStore.landingCounts` a cada render.

---

## Componentes principais

### `AircraftMarker`

- Mantém `stablePos.current` como âncora estável.
- Movimentação por DOM + `requestAnimationFrame` lerp ao longo do intervalo de 5 s — evita re-render do MapLibre.
- Recriação de ícone apenas quando `tracked` ou `ac.track` muda.

### `HistoryTab`

- Instância própria de `useDateAircraftsQuery` para evitar vazamento de estado entre tabs.
- Exportação PDF via `exportToPdf(rows, date)` usando `jsPDF` + `jspdf-autotable`.

### `HelipadTab`

- Busca dado de CTLU/EIV de cada heliponto.
- Exibe contadores de pouso calculados por `useLandings`.
- Filtragem por texto via campo de busca.

---

## Filtragem geográfica

`utils/geo.ts` exporta `isInsideSP(lat, lon)`:

1. Guarda rápida contra `SP_BOUNDS` (bbox do município de SP: lat −24,01…−23,356, lon −46,826…−46,365).
2. Ray-casting no polígono IBGE de 149 pontos do município de SP (cod. 3550308).

O frontend aplica um filtro defensivo `city === 'SP'` mesmo que o backend já faça essa filtragem.

---

## Configuração

| Variável | Padrão | Descrição |
|----------|--------|-----------|
| `VITE_API_URL` | `''` | URL base da API backend. Em dev, o proxy Vite mapeia `/aircrafts` para `localhost:3000`. |
| `VITE_BLOCKED_CALLSIGNS` | `''` | CSV de matrículas a suprimir no histórico |

> Em produção, configure `VITE_API_URL` com a URL do backend deployado.

---

## Executando localmente

```bash
cd frontend && npm install

# Criar .env.local com:
# VITE_API_URL=http://localhost:3000

npm run dev    # Vite dev server em :5173
```

O proxy Vite (`vite.config.ts`) mapeia `/aircrafts` → `localhost:3000`, então `VITE_API_URL` pode ficar vazio em desenvolvimento.

---

## Testes

```bash
npm test              # vitest run (passagem única)
npm run test:watch    # vitest modo watch
```

Cobertura por arquivo de teste:

| Arquivo | Escopo |
|---------|--------|
| `useAircrafts.test.ts` | `useAircraftsQuery`: polling, estados de sucesso/erro |
| `useTrackPath.test.ts` | Trail: carregamento, contaminação ao trocar, race condition, deduplicação, cap |
| `useLandings.test.ts` | Detecção de pouso: raio, altitude, deduplicação, múltiplos helipontos |
| `queries.test.ts` | `useHelipadsQuery` e `useDateAircraftsQuery` incluindo filtro de blocklist |
| `stores.test.ts` | `trackingStore`, `helipadUiStore`, `routesUiStore` |
| `geo.test.ts` | `isInsideSP` com coordenadas reais dentro e fora de SP |
| `format.test.ts` | `fmt` com valores nulos e unidades |
| `blocklist.test.ts` | Normalização e filtragem de matrículas |
| `helipadUtils.test.ts` | `distanceM`, `helipadsWithinRadius`, `nearestHelipads`, `fmtDist`, `cycleLabel` |
| `LiveTab.test.tsx` | Renderização, interação de clique, estado de tracking |
| `HistoryTab.test.tsx` | Renderização, exportação PDF, seleção de data |
| `HelipadTab.test.tsx` | Renderização, CTLU, busca |
| `AircraftMarker.test.tsx` | Algoritmo lerp e timing RAF |
| `components-common.test.tsx` | `ErrorBanner`, `ExternalLink`, `PermitSection` |
| `timezone.test.ts` | Formatação de data/hora no fuso de Brasília |
