# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Detailed documentation lives in [`docs/`](./docs/README.md), split by context:
[**patterns**](./docs/patterns.md) (folder map + rules — read first) · [architecture](./docs/architecture.md) · [map-animation](./docs/map-animation.md) · [data-and-state](./docs/data-and-state.md) · [noise-model](./docs/noise-model.md) · [testing](./docs/testing.md). Read the matching doc before changing code in that area, and update it in the same PR when behaviour changes.

## Commands

```bash
npm run dev        # Vite dev server on :5173 (proxies /aircrafts → localhost:3000)
npm run build      # tsc + vite build
npm test           # vitest run (single pass)
npm run test:watch # vitest watch mode
npx vitest run src/__tests__/useTrackPath.test.ts  # run a single test file
```

## Architecture summary

React + TypeScript + Vite. Tailwind CSS v4 (via `@tailwindcss/vite`, no config file). MapLibre GL via `react-map-gl/maplibre`. Data fetching via **SWR** (`src/queries/`), UI state via **Zustand** (`src/stores/`) — no React contexts. Full rationale: [docs/architecture.md](./docs/architecture.md).

### Composition pattern (the house rule)

Pure logic lives in `src/utils/` as small composable functions; components and hooks only **orchestrate** those functions with React/MapLibre lifecycle. If you're writing math inside a `useEffect`, extract it to a pure function and test it directly. Current pipelines (see [docs/architecture.md](./docs/architecture.md#exemplos-no-código)):

- Noise rings: `withAnimatedPositions → noiseRingsGeoJson` (orchestrated by `NoiseHeatmap`, 66 ms)
- Noise dots: `withAnimatedPositions → positionsSignature → computeNoisyBlocks → noisyBlocksToGeoJson` (orchestrated by `NoiseHeatmap`, 200 ms)
- Track tip: `computeTrackRefs → computeTip` in `utils/trackTip.ts` (orchestrated by `TrackLayer`)
- Marker: `lerpPoint → setAnimatedPosition` (orchestrated by `AircraftMarker`)

### Folder structure

```
src/
  interfaces/   Aircraft, Helipad, ExportRow
  queries/      SWR hooks only — useLiveAircrafts (poll 5 s), useHelipadsQuery,
                useBlocksQuery, useDeceaRoutes (immutable), useHistoryAircrafts,
                useNoiseDistricts (poll 30 s hoje / one-shot datas passadas)
  stores/       Zustand only — trackingStore, helipadUiStore, routesUiStore
  hooks/        Domain logic (useTrackPath, useLandings, useExposure) and
                map-behaviour hooks needing useMap() (useMapClickDeselect,
                useMapAutoFit, useMapTracker — called by MapBehaviors)
  components/   Map/ (Map, AircraftMarker, HelipadMarker, NoiseHeatmap,
                TrackLayer, MapBehaviors, HelipadPanel, HelipadPopup, AircraftCard),
                Sidebar/ (Sidebar, LiveTab, NoiseTab), common/, helipad/
  utils/        Pure functions: geo, format (lerp/lerpPoint), noiseUtils,
                noiseRings (noiseRingsGeoJson — R60/R70/R80 ring polygons),
                exposureUtils, animatedPositions (shared registry), trackTip,
                helipadUtils, blocklist, exportPdf, markerIcon
  constants/    AircraftMarker.ts (POLL_MS=5000), Map.ts (layer paints)
  __tests__/    Vitest — mirrors utils/ and hooks/
```

Placement rules and data flow: [docs/architecture.md](./docs/architecture.md). Hook-by-hook responsibilities: [docs/data-and-state.md](./docs/data-and-state.md).

### Map animation — the critical invariant

All smooth movement bypasses React state (refs + RAF writing straight to MapLibre sources). The **animated-position registry** (`utils/animatedPositions.ts`) is the single source of truth for on-screen positions: AircraftMarker is the only writer (once per lerp frame); TrackLayer (tip origin) and NoiseHeatmap (wave position) are readers.

> **Never derive a visually-synced layer from raw poll data** — the poll is where the helicopter *will be* in up to POLL_MS; the registry is where it is *drawn now*. Violating this reintroduces the "layer teleports ahead of the icon" bug (it happened twice: noise wave and track tip).

The stored array is mutated in place; readers keeping a value across frames must copy it. Full details per layer: [docs/map-animation.md](./docs/map-animation.md).

### Noise model

ISO 9613-2, L_REF = 86 dB(A) @ 100 m (média AW109/AW139/AS350), α = 3.5 dB/km (ISO 9613-1, condições SP). Census-sector exposure pipeline in `utils/exposureUtils.ts`. Details: [docs/noise-model.md](./docs/noise-model.md).

### API connection

`src/config.ts` exports `API_BASE = import.meta.env.VITE_API_URL ?? ''`. In dev the Vite proxy maps `/aircrafts` → `localhost:3000`; in production set `VITE_API_URL`.

### Geographic filtering

`utils/geo.ts` → `isInsideSP(lat, lon)`: fast bbox guard, then ray-casting on the 149-point IBGE polygon (SP municipality, cod. 3550308). `useLiveAircrafts` applies a defensive `city === 'SP'` filter on top of the backend's.

## Tests

Never mount the map — test the real pure functions components compose (import them, don't re-implement them in the test). Hooks via `renderHook` + mocked fetch. Coverage map and philosophy: [docs/testing.md](./docs/testing.md). New pure function → test in the same PR; bug fix → regression test that fails before the fix.
