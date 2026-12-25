# Arquitetura e Padrão de Composição

> **Escopo:** como o código é organizado e por quê. Para o comportamento de animação, ver [map-animation.md](./map-animation.md); para dados e estado, [data-and-state.md](./data-and-state.md).

## Stack

React + TypeScript + Vite · Tailwind CSS v4 (plugin `@tailwindcss/vite`, sem `tailwind.config.js`) · MapLibre GL via `react-map-gl/maplibre` · SWR para fetching · Zustand para estado de UI.

## Padrão de composição

O projeto segue **composition pattern** em duas camadas:

1. **Funções puras pequenas** (`src/utils/`) — cada uma faz uma coisa, recebe dados e devolve dados. Elas se compõem em pipelines:

   ```
   withAnimatedPositions → positionsSignature → computeNoisyBlocks → noisyBlocksToGeoJson
   (animatedPositions.ts)  (animatedPositions.ts) (exposureUtils.ts)   (exposureUtils.ts)
   ```

2. **Componentes/hooks finos** — orquestram essas funções com o ciclo de vida (mount/unmount, RAF, efeitos). Um componente de mapa idealmente não contém lógica: contém *chamadas* a lógica.

Benefícios práticos: cada função é testável isolada (ver [testing.md](./testing.md)), o diff de uma mudança fica pequeno, e um dev novo entende o pipeline lendo os nomes.

### Exemplos no código

| Pipeline | Funções compostas | Orquestrador |
|---|---|---|
| Anéis de isólinha | `withAnimatedPositions` + `noiseRingsGeoJson` | [`NoiseHeatmap.tsx`](../src/components/Map/NoiseHeatmap.tsx) — 66 ms |
| Dots residenciais | `withAnimatedPositions` + `positionsSignature` + `computeNoisyBlocks` + `noisyBlocksToGeoJson` | [`NoiseHeatmap.tsx`](../src/components/Map/NoiseHeatmap.tsx) — 200 ms |
| Ponta do rastro | `computeTrackRefs` + `computeTip` (+ `lerpPoint`) | [`TrackLayer.tsx`](../src/components/Map/TrackLayer.tsx) |
| Posição do ícone | `lerpPoint` + `setAnimatedPosition` | [`AircraftMarker.tsx`](../src/components/Map/AircraftMarker.tsx) |
| Exposição live (card) | `buildBlockIndex → computeExposure` | [`useExposure`](../src/hooks/useExposure.ts) → `LiveTab` |
| Distritos afetados (card) | `buildBlockIndex → computeAffectedDistricts` | [`useAffectedDistricts`](../src/hooks/useExposure.ts) → `LiveTab` |
| Linhas entre helipontos | `helipadLineKey` + `removeLinesTouching` + `toggleLineKey` | [`Map.tsx`](../src/components/Map/Map.tsx) |
| Trail da rota | `appendPosition` + `fetchRoute` | [`useTrackPath.ts`](../src/hooks/useTrackPath.ts) |

## Estrutura de pastas e regras de colocação

```
src/
  interfaces/   Tipos de domínio: Aircraft, Helipad, ExportRow
  queries/      SÓ hooks SWR (useSWR / useSWRImmutable)
  stores/       SÓ stores Zustand (estado de UI compartilhado)
  hooks/        Lógica de domínio E hooks de comportamento do mapa (useMap())
  components/   JSX + ciclo de vida; lógica delegada a utils/
  utils/        Funções puras — zero React, zero MapLibre*
  constants/    Valores de configuração (POLL_MS, paints de layer)
  __tests__/    Vitest — espelha os módulos de utils/ e hooks/
```

\* Exceção: `metersToPixels`/expressões de paint retornam estruturas MapLibre, mas continuam puras (dados → dados).

**Regras de decisão:**

- Hook que faz fetch → `queries/`. Arquivo estático → `useSWRImmutable`.
- Estado compartilhado entre componentes sem relação pai-filho → `stores/` (Zustand). Nunca Context.
- Componentes que gerenciam ciclo de vida de objeto MapLibre (`AircraftMarker`, `HelipadMarker`, `TrackLayer`, `NoiseHeatmap`) ficam como componentes — o efeito é inseparável do JSX.
- `MapBehaviors` é um componente nulo dentro de `<MapGL>` cujo único papel é dar contexto `useMap()` aos hooks de comportamento (`useMapClickDeselect`, `useMapAutoFit`, `useMapTracker`).
- O Sidebar tem duas abas: `LiveTab` e `NoiseTab`. `useHistoryAircrafts` é chamado dentro do `LiveTab` apenas para o contador "Voos hoje" — não existe mais uma aba de histórico separada.

## Fluxo de dados (visão geral)

```
backend GET /aircrafts (poll 5s)
  └─ useLiveAircrafts (SWR) ──► AppLayout ──► <Map aircrafts=.../>
                                   │              ├─ AircraftMarker (anima, escreve registro)
                                   │              ├─ TrackLayer    (lê registro p/ ponta)
                                   │              └─ NoiseHeatmap  (lê registro p/ onda)
                                   ├─ useTrackPath ──► trackPath (histórico + polls)
                                   └─ Sidebar
                                        ├─ LiveTab ──► useExposure / useAffectedDistricts
                                        │              useHistoryAircrafts (contador "Voos hoje")
                                        └─ NoiseTab ──► useNoiseDistricts (poll 30s / one-shot)
```

A conexão com a API é via `src/config.ts` (`VITE_API_URL`; em dev o proxy do Vite mapeia `/aircrafts` → `localhost:3000`).

## Filtro geográfico

`utils/geo.ts` → `isInsideSP(lat, lon)`: bounding-box rápido + ray-casting no polígono IBGE de 149 pontos do município de SP (cod. 3550308). `useLiveAircrafts` ainda aplica filtro defensivo `city === 'SP'`.
