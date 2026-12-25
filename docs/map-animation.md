# Animação no Mapa — Sincronia Visual

> **Escopo:** tudo que se move na tela — ícone do helicóptero, ponta do rastro, onda de som. Para o modelo acústico em si, ver [noise-model.md](./noise-model.md); para a origem dos dados, [data-and-state.md](./data-and-state.md).

## O princípio

Todo movimento suave **ignora o estado React**: refs são atualizadas nos efeitos e loops `requestAnimationFrame` escrevem direto nos objetos MapLibre (`marker.setLngLat`, `source.setData`). Zero re-renders por frame.

## O registro de posições animadas (fonte única de verdade)

[`utils/animatedPositions.ts`](../src/utils/animatedPositions.ts) — um `Map<icao, [lat, lon]>` em nível de módulo com a posição **na tela** de cada aeronave.

- **Escritor único:** [`AircraftMarker`](../src/components/Map/AircraftMarker.tsx), uma vez por frame do lerp.
- **Leitores:** [`TrackLayer`](../src/components/Map/TrackLayer.tsx) (origem da ponta do rastro) e [`NoiseHeatmap`](../src/components/Map/NoiseHeatmap.tsx) (posição da onda de som).
- Leitores compostos: `withAnimatedPositions(items)` (move uma lista para as posições de tela) e `positionsSignature(items)` (assinatura ~1 m para pular trabalho ocioso).

### ⚠️ A regra que evita o bug recorrente

> **Nunca derive uma camada visualmente sincronizada a partir dos dados crus do poll.** O poll é onde o helicóptero *vai estar* em até `POLL_MS` (5 s); o registro é onde ele *está sendo desenhado agora*. Camada que usa o poll direto "teleporta" e desgruda do ícone — foi exatamente o bug da onda de som e o da ponta do rastro.

### ⚠️ Mutação in-place

O array armazenado é mutado in-place (zero alocação por frame). Quem precisa guardar o valor entre frames (ex.: ponto de partida de um novo lerp) **deve copiá-lo**: `const from: [number, number] = [p[0], p[1]]`.

## As três camadas animadas

### AircraftMarker — o escritor

A cada mudança de `ac.lat/ac.lon` (poll), inicia um lerp de `POLL_MS` partindo da **posição animada atual do registro** — nunca da posição anterior do servidor — então um poll no meio da animação não causa salto. Cada frame: `lerpPoint` → `setAnimatedPosition` → `marker.setLngLat`. Registra no mount, limpa no unmount. O HTML do ícone (`makeHelicopterHtml`) só é regenerado quando `tracked` ou `ac.track` mudam.

### TrackLayer — a ponta do rastro

Renderiza a polyline com a ponta animada. Lógica pura em [`utils/trackTip.ts`](../src/utils/trackTip.ts):

- `computeTrackRefs(path, animatedFrom?)` — divide em corpo estável + segmento de ponta. O `animatedFrom` (lido do registro) substitui o penúltimo ponto do servidor como origem, garantindo que a ponta parta de onde o ícone está.
- `computeTip(from, to, elapsed, pollMs)` — posição da ponta no instante.

Um loop RAF escreve `toLineGeoJson([...stable, tip])` na source nativa; `lerpDoneRef` para os `setData` quando `t ≥ 1`.

**Invariante testado:** em qualquer `t`, ponta e ícone ocupam o mesmo ponto (ver `TrackLayer.test.ts`, bloco "sincronia com a posição animada do ícone").

### NoiseHeatmap — anéis e dots

Um único RAF loop com dois throttles independentes (um pode avançar enquanto o outro espera):

**Rings** (`RINGS_UPDATE_MS = 66 ms`) — camada primária:
```
withAnimatedPositions → noiseRingsGeoJson → source('noise-rings').setData
```
Polígonos exatos R60/R70/R80 (64 vértices cada) centrados na posição animada. Cobre parques, rios e qualquer área sem setor censitário.

**Dots** (`UPDATE_MS = 200 ms`) — camada secundária:
```
withAnimatedPositions → positionsSignature (skip se ocioso)
  → computeNoisyBlocks → noisyBlocksToGeoJson → source('noise-heatmap').setData
```
Pontos nos centróides dos setores censitários dentro de R60. Adiciona textura de "onde moram as pessoas".

Detalhes do cálculo em [noise-model.md](./noise-model.md).

## Fontes GeoJSON e o seed vazio

As sources (`track`, `noise-heatmap`) são montadas com uma `FeatureCollection` vazia **estável em nível de módulo** — `react-map-gl` só chama `setData` quando a referência da prop muda, então o loop RAF fica com controle exclusivo de escrita após o mount.

## Ícone do marcador

`utils/markerIcon.ts` → `makeHelicopterHtml(tracked, track)`: SVG inline com rotor girando via SMIL `<animateTransform>`, heading via `rotate(${track}deg)` no wrapper `.ac-body`, anel azul tracejado quando rastreado. Aplicado via `element.innerHTML` num `maplibregl.Marker`.
