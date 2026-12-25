# Testes

> **Escopo:** filosofia e mapa de cobertura. Rode com `npm test` (uma passada) ou `npm run test:watch`. Um arquivo: `npx vitest run src/__tests__/<arquivo>`.

## Filosofia

1. **Teste a função real, não uma cópia.** Lógica que precisa de teste é extraída para `utils/` e importada pelo teste — nunca re-implementada dentro do teste (um teste de cópia passa mesmo com o código de produção quebrado). Foi por isso que a lógica da ponta do rastro virou `utils/trackTip.ts`.
2. **Sem montar o mapa.** MapLibre não roda em jsdom. Componentes de mapa são finos de propósito (ver [architecture.md](./architecture.md)); testamos as funções puras que eles compõem e os algoritmos de animação via mock de RAF.
3. **Hooks com `renderHook`.** `useTrackPath` e queries são testados com `@testing-library/react` + fetch mockado, cobrindo races, aborts e caps.
4. **Invariantes, não só exemplos.** O teste mais valioso de sincronia é "em qualquer `t`, ponta e ícone ocupam o mesmo ponto" — um invariante, não um caso.

## Mapa de cobertura

| Arquivo de teste | O que garante | Contexto |
|---|---|---|
| `animatedPositions.test.ts` | Contrato do registro: escrita/leitura por frame, regra da cópia (mutação in-place), `withAnimatedPositions`, `positionsSignature` | [map-animation.md](./map-animation.md) |
| `AircraftMarker.test.tsx` | Algoritmo de lerp e timing RAF do marcador | [map-animation.md](./map-animation.md) |
| `TrackLayer.test.ts` | `computeTrackRefs`/`computeTip` reais: stable/from/to, origem animada (`animatedFrom`), invariante ponta≡ícone, continuidade entre polls | [map-animation.md](./map-animation.md) |
| `useTrackPath.test.ts` | Rota histórica, append live, dedupe, cap 2 000, race na troca de ICAO, abort no deselect, contaminação de trail | [data-and-state.md](./data-and-state.md) |
| `useLiveAircrafts.test.ts` | Polling, AbortController, estado de erro | [data-and-state.md](./data-and-state.md) |
| `queries.test.ts`, `useHistoryAircrafts.test.ts` | Demais queries SWR | [data-and-state.md](./data-and-state.md) |
| `stores.test.ts` | Stores Zustand | [data-and-state.md](./data-and-state.md) |
| `useLandings.test.ts` | Contador de pousos (raio 350 m, 1× por aeronave/heliponto) | [data-and-state.md](./data-and-state.md) |
| `noiseUtils.test.ts` | `metersToPixels`, `noiseRadiusM` (auto-consistência física, monotonicidade, valores de referência) | [noise-model.md](./noise-model.md) |
| `exposureUtils.test.ts` | Pipeline completo: `buildBlockIndex` (com e sem distrito) → `computeNoisyBlocks`/`computeExposure`/`computeAffectedDistricts` → `noisyBlocksToGeoJson`; bandas cumulativas, dedupe entre aeronaves, lon-first no GeoJSON, hierarquia de distritos por R70 | [noise-model.md](./noise-model.md) |
| `geo.test.ts` | `isInsideSP` (bbox + ray-casting) | [architecture.md](./architecture.md) |
| `helipadUtils.test.ts` | Distâncias, `helipadsWithinRadius`, `removeLinesTouching`/`toggleLineKey` (identidade de Set p/ setState), `sortWeight`, `bestCycles`, `helipadMarkerColor`, `helipadLineKeysToGeoJson` | [architecture.md](./architecture.md) |
| `format.test.ts` | `fmt`, `lerp`, `lerpPoint`, `fmtPop`, `modelName` | — |
| `blocklist.test.ts`, `timezone.test.ts` | Blocklist de callsigns, datas BRT | — |
| `LiveTab.test.tsx`, `HelipadTab.test.tsx`, `components-common.test.tsx` | Render das abas e componentes comuns | [architecture.md](./architecture.md) |

## Ao adicionar código novo

- Função pura nova em `utils/` → arquivo de teste correspondente (ou bloco novo no existente) **no mesmo PR**.
- Componente de mapa novo → extraia a lógica para `utils/` primeiro; o componente em si não precisa de teste de render se for só orquestração.
- Bug corrigido → teste que falha antes do fix e passa depois (os blocos "BUG:" em `useTrackPath.test.ts` são o modelo).
