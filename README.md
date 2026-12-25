# Helicopters Radar SP — Frontend

Aplicação React que exibe helicópteros em tempo real sobre São Paulo num mapa MapLibre GL, com trilha animada, heatmap de ruído por setores censitários e exposição populacional por distrito.

---

## Stack

React + TypeScript + Vite · Tailwind CSS v4 (`@tailwindcss/vite`) · MapLibre GL via `react-map-gl/maplibre` · SWR para fetching · Zustand para estado de UI.

---

## Fluxo de dados

```
GET /aircrafts (a cada 5 s)
        │
        ▼
useLiveAircrafts (SWR) ──► AppLayout ──► <Map aircrafts=.../>
                               │              ├─ AircraftMarker (anima, escreve registro)
                               │              ├─ TrackLayer    (lê registro → ponta do rastro)
                               └─ useTrackPath └─ NoiseHeatmap  (lê registro → onda de som)
```

---

## Queries — `src/queries/` (SWR)

| Hook | Fonte | Política |
|---|---|---|
| `useLiveAircrafts` | `GET /aircrafts` | poll 5 s; filtra `BLOCKED_CALLSIGNS` client-side |
| `useHistoryAircrafts` | `GET /aircrafts/history?date=` | one-shot; chamado em `LiveTab` para o contador "Voos hoje" |
| `useHelipadsQuery` | `public/helipads.json` | `useSWRImmutable` — carrega uma vez |
| `useBlocksQuery` | `public/blocks.json` | immutable — 26 889 setores censitários IBGE + 96 distritos SP |
| `useDeceaRoutes` | `public/decea_routes.json` | immutable — rotas DECEA |
| `useNoiseDistricts` | `GET /aircrafts/noise/districts?date=` | poll 30 s para hoje; one-shot para datas passadas |

---

## Hooks de domínio — `src/hooks/`

| Hook | Responsabilidade |
|---|---|
| `useTrackPath` | Trail da aeronave selecionada: busca `GET /aircrafts/:icao/route`, appenda posição live e polls (cap 2 000 pts, AbortController) |
| `useLandings` | Conta pousos: aeronave a < 350 m e < 300 m de altitude; `landedRef` garante 1 contagem por aeronave/heliponto; chamado SÓ no `AppLayout` |
| `useExposure` | Moradores expostos agora por isófona (60/70/80 dB), via posições animadas |
| `useAffectedDistricts` | Top distritos dentro de R70 para a aeronave selecionada (card expandido do LiveTab) |
| `useMapClickDeselect` | Clique fora de marcador → deselect |
| `useMapAutoFit` | `fitBounds` na primeira lista não-vazia |
| `useMapTracker` | `flyTo` na seleção, `easeTo` nos polls seguintes |

Os três últimos exigem `useMap()` e são chamados pelo componente nulo `MapBehaviors` dentro de `<MapGL>`.

---

## Animação de posição

Todo movimento suave ignora estado React — refs e loops `requestAnimationFrame` escrevem direto nos objetos MapLibre (`marker.setLngLat`, `source.setData`).

**Registro de posições animadas** (`utils/animatedPositions.ts`): um `Map<icao, [lat, lon]>` com a posição *na tela* de cada aeronave.

- **Escritor único:** `AircraftMarker`, uma vez por frame do lerp.
- **Leitores:** `TrackLayer` (origem da ponta) e `NoiseHeatmap` (posição da onda).

> **Regra crítica:** nunca derive uma camada visualmente sincronizada dos dados crus do poll. O poll é onde o helicóptero *vai estar* em até 5 s; o registro é onde está *desenhado agora*. Violar isso causa o bug "camada teleporta à frente do ícone" (ocorreu duas vezes: onda de som e ponta do rastro).

### Três camadas animadas

**AircraftMarker** — a cada poll, inicia lerp de `POLL_MS` a partir da posição animada atual (não da posição servidor anterior). Cada frame: `lerpPoint` → `setAnimatedPosition` → `marker.setLngLat`.

**TrackLayer** — polyline com ponta animada. `computeTrackRefs` divide em corpo estável + segmento de ponta; `computeTip` calcula a posição no instante `t`. Loop RAF escreve em `source.setData`.

**NoiseHeatmap** — um único RAF loop com dois throttles independentes:
- **Rings** (66 ms): `withAnimatedPositions → noiseRingsGeoJson → source('noise-rings').setData` — polígonos exatos R60/R70/R80 centrados na aeronave; camada primária, cobre parques e rios sem setor censitário.
- **Dots** (200 ms): `withAnimatedPositions → positionsSignature → computeNoisyBlocks → noisyBlocksToGeoJson → source('noise-heatmap').setData` — pontos nos setores censitários; camada secundária de textura residencial.

---

## Ícone SVG

`utils/markerIcon.ts` → `makeHelicopterHtml(tracked, track)`: SVG inline aplicado via `element.innerHTML` num `maplibregl.Marker`. Rotor principal gira via `<animateTransform>` SMIL; heading via `rotate(${track}deg)` no wrapper `.ac-body`. Anel azul tracejado quando rastreado. O HTML só é regerado quando `tracked` ou `ac.track` mudam.

---

## Modelo de ruído

ISO 9613-2, `L_REF = 86 dB(A)` a 100 m (média AW109/AW139/AS350), `α = 3,5 dB/km`. Funções em `utils/noiseUtils.ts`:

- `noiseRadiusM(altFt, targetDb)` — raio no solo para um nível alvo, por bisseção.
- `metersToPixels(m, zoom)` — metros → pixels MapLibre na latitude de SP.

Pipeline de exposição em `utils/exposureUtils.ts`:

| Função / arquivo | Resultado |
|---|---|
| `noiseRingsGeoJson` (`noiseRings.ts`) | FeatureCollection de polígonos R60/R70/R80 por aeronave |
| `computeExposure` (`exposureUtils.ts`) | Moradores por isófona (live, posição animada) |
| `computeNoisyBlocks` (`exposureUtils.ts`) | Setores para o heatmap de dots (db representativo por banda) |
| `computeAffectedDistricts` (`exposureUtils.ts`) | Distritos com mais moradores dentro de R70 (card expandido) |
| `noisyBlocksToGeoJson` (`exposureUtils.ts`) | FeatureCollection para a source MapLibre |

---

## Detecção de pousos (`useLandings`)

A cada poll, verifica cada heliponto: se uma aeronave estiver a ≤ 350 m e abaixo de 300 m de altitude, o contador `landings` é incrementado. `landedRef` garante que cada aeronave é contada uma única vez por heliponto na sessão.

---

## Sidebar

Duas abas gerenciadas em `Sidebar`:

| Aba | Conteúdo | Dados |
|---|---|---|
| Ao Vivo | Lista de aeronaves em voo + contador "Voos hoje"; ao selecionar: altitude, velocidade, heading, vert. rate e moradores expostos (60/70/80 dB) + distritos afetados ≥70 dB | `useLiveAircrafts` + `useHistoryAircrafts(hoje)` + `useExposure` / `useAffectedDistricts` |
| Ruído | Distritos mais afetados no dia: maxResidents60/70/80 e Leq 24h; seletor de data; row expansível com detalhe | `useNoiseDistricts` |

---

## Estado de UI

Zustand (`src/stores/`): `trackingStore` (ICAO rastreado), `helipadUiStore` (visibilidade de helipontos no mapa), `routesUiStore` (rotas DECEA). Sem React Context.

---

## Filtro geográfico

`utils/geo.ts` → `isInsideSP(lat, lon)`: bounding-box rápido + ray-casting no polígono IBGE de 149 pontos do município de SP (cod. 3550308). `useLiveAircrafts` aplica filtro defensivo `city === 'SP'` em cima do backend.

---

## Conexão com a API

`src/config.ts` exporta `API_BASE = import.meta.env.VITE_API_URL ?? ''`. Em dev, o proxy do Vite (`vite.config.ts`) encaminha `/aircrafts` para `localhost:3000`. Em produção, defina `VITE_API_URL` com a origem do backend.

---

## Comandos

```bash
npm run dev        # Vite dev server em :5173
npm run build      # tsc + vite build
npm test           # vitest run (passagem única)
npm run test:watch # vitest em modo watch
npx vitest run src/__tests__/useTrackPath.test.ts  # arquivo específico
```

---

## Testes

Nunca montar o mapa — testar as funções puras que os componentes compõem. `AircraftMarker.test.tsx` e `TrackLayer.test.ts` verificam sincronia de posição animada. Hooks via `renderHook` + fetch stubado. Nova função pura → teste no mesmo PR; bug fix → teste de regressão que falha antes do fix.
