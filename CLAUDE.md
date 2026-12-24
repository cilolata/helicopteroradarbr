# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev        # Vite dev server on :5173 (proxies /aircrafts → localhost:3000)
npm run build      # tsc + vite build
npm test           # vitest run (single pass)
npm run test:watch # vitest watch mode
npx vitest run src/__tests__/useTrackPath.test.ts  # run a single test file
```

## Architecture

React + TypeScript + Vite. Tailwind CSS v4 (configured via `@tailwindcss/vite` plugin, no `tailwind.config.js`). MapLibre GL via `react-map-gl/maplibre`. Data fetching via SWR.

### Folder structure

```
src/
  interfaces/        TypeScript interfaces: Aircraft, Helipad, ExportRow
  stores/            Zustand stores:
                       trackingStore  — trackedIcao, toggle, clear
                       helipadUiStore — visibleIndices, toggle, toggleAll
                       noiseUiStore   — noise display flags
                       routesUiStore  — DECEA route visibility
  queries/           SWR data-fetching hooks:
                       useLiveAircrafts    — polls GET /aircrafts every 5 s
                       useHelipadsQuery    — loads public/helipads.json (immutable)
                       useHistoryAircrafts — GET /aircrafts/history?date=
                       useBlocksQuery      — loads public/blocks.json (immutable)
                       useDeceaRoutes      — loads public/decea_routes.json (immutable)
  hooks/             Domain-logic and map-behaviour hooks:
                       useTrackPath           — track polyline state
                       useLandings            — helipad landing counter
                       useExposure            — noise exposure estimation
                       useMapClickDeselect    — wires map click → deselect
                       useMapAutoFit          — fitBounds once on first data
                       useMapTracker          — flyTo / easeTo on tracked aircraft
  components/
    Map/             Map, AircraftMarker, HelipadMarker, NoiseHeatmap, NoiseLegend,
                       TrackLayer, MapBehaviors, HelipadPanel, AircraftPopup, HelipadPopup
    Sidebar/         Sidebar (container), LiveTab, HistoryTab, HelipadTab
    common/          ErrorBanner, HamburgerButton, ExternalLink
    helipad/         PermitSection
  utils/             geo.ts, format.ts, noiseUtils.ts, blocklist.ts,
                       exportPdf.ts, helipadUtils.ts, markerIcon.ts,
                       animatedPositions.ts (shared animated-position registry)
  constants/         AircraftMarker.ts (POLL_MS), Map.ts (layer paint configs)
```

### Composition pattern

`App.tsx` renders `<AppLayout>` which pulls data via SWR hooks and Zustand stores — no React contexts. Each Sidebar tab is self-contained:
- `LiveTab` — live aircraft list, no helipad data
- `HistoryTab` — owns its own `useHistoryAircrafts` instance (prevents state leakage)
- `HelipadTab` — helipad list only, never sees aircraft data

### Hook placement rules

- `queries/` — any SWR `useSWR` / `useSWRImmutable` hook. Static files use `useSWRImmutable`.
- `hooks/` — domain logic (useTrackPath, useLandings, useExposure) **and** map-behaviour hooks that require `useMap()` context (useMapClickDeselect, useMapAutoFit, useMapTracker).
- `MapBehaviors` — thin null-returning component rendered inside `<MapGL>` whose sole job is to call the three map-behaviour hooks and give them access to the MapLibre context.
- Components with embedded `useEffect`s that manage a MapLibre object lifecycle (AircraftMarker, HelipadMarker, NoiseLayer, TrackLayer) stay as components — the hooks are inseparable from their JSX output.

### API connection

`src/config.ts` exports `API_BASE = import.meta.env.VITE_API_URL ?? ''`. In dev, the Vite proxy (`vite.config.ts`) maps `/aircrafts` → `localhost:3000`, so the empty default works. In production, set `VITE_API_URL` to the backend origin.

### Geographic filtering

`utils/geo.ts` exports `isInsideSP(lat, lon)` — a two-step filter:
1. Fast bounding-box guard (SP municipality bbox: lat −24.01…−23.356, lon −46.826…−46.365)
2. Ray-casting on the 149-point IBGE polygon for São Paulo municipality (cod. 3550308)

`useLiveAircrafts` applies a defensive `city === 'SP'` filter even though the backend already does this.

### Hook responsibilities

| Hook | What it owns |
|---|---|
| `useLiveAircrafts` | SWR: polls `GET /aircrafts` every 5 s; exposes `data`, `error`, `mutate` |
| `useTrackingStore` | Zustand: which ICAO hex is currently followed on the map (click to toggle) |
| `useTrackPath` | Track polyline: fetches historical route on ICAO selection, appends live positions each poll (capped at 2 000 points). `fetchRoute` lives outside the hook to avoid identity churn |
| `useHelipadsQuery` | SWR immutable: loads `public/helipads.json` once |
| `useDeceaRoutes` | SWR immutable: loads `public/decea_routes.json` once |
| `useLandings` | Increments `landings` counter when an aircraft enters 350 m radius at < 300 m altitude; uses a `landedRef` Map to count each aircraft only once per helipad |
| `useHistoryAircrafts` | One-shot fetch of `GET /aircrafts/history?date=` — lives **inside `HistoryTab`** to prevent state leakage |
| `useMapClickDeselect` | Wires native MapLibre `click` event → deselect callback |
| `useMapAutoFit` | Runs `fitBounds` exactly once on the first non-empty aircraft list |
| `useMapTracker` | `flyTo` on new selection, `easeTo` on subsequent polls for the tracked aircraft |

### Map rendering — animation architecture

All smooth movement bypasses React state to avoid fighting MapLibre's render cycle.

**Animated-position registry** (`utils/animatedPositions.ts`) — module-level `Map<icao, [lat, lon]>` holding the *on-screen* position of every aircraft. Single writer: AircraftMarker, once per lerp frame. Readers: any layer that must stay visually in sync with the icon (NoiseHeatmap). This is the single source of truth for animated positions — never derive a synced layer from the raw poll data, or it will jump ahead of the icon by up to POLL_MS. The stored array is mutated in place (zero alloc per frame); readers that keep a value across frames must copy it.

**AircraftMarker** — on each `ac.lat/ac.lon` change, the lerp starts from the registry's current animated position — never from the previous server position — so a mid-animation poll causes no visible jump. Each frame writes the registry then calls `marker.setLngLat()` (the only DOM write per frame). Registers the aircraft on mount, clears it on unmount. Icon HTML (`makeHelicopterHtml`) is regenerated only on `tracked` or `ac.track` changes, not on position changes.

**TrackLayer** — renders a `Source` seeded with an empty FeatureCollection (stable module-level reference, so `react-map-gl` never calls `setData` after mount). A RAF loop reads `stableRef` (path without last point), `fromRef`/`toRef` (previous/new last point), and `startRef` (timestamp of last path update) and writes the lerped tip directly via `source.setData()`. Because `startRef` is set at the same time as the AircraftMarker lerp starts, the track tip and the helicopter icon move in perfect sync. A `lerpDoneRef` flag stops `setData` calls once `t ≥ 1`, avoiding wasted work during the idle window between polls.

**NoiseHeatmap** — renders IBGE census sectors (blocos censitários) as `circle` layers coloured by noise band. Each sector circle is `SECTOR_R=134m` wide (scales via MapLibre zoom interpolation with `exponential 2`). A RAF loop throttled to `UPDATE_MS=200ms` reads each aircraft's position from the animated-position registry (falling back to the server position) and runs `computeNoisyBlocks()` to find all sectors that overlap any noise isoline (using the same `SECTOR_R`-padded grid search as `computeExposure`) — so the noise wave travels with the helicopter icon rather than snapping to the next server position on each poll. Each sector gets a representative `db` property (65/75/85 for ≥60/≥70/≥80 dB bands); the paint expression interpolates colour (yellow→amber→red-orange) and opacity on that property. A position signature (~1 m granularity) skips `setData` during the idle window between polls.

**MapBehaviors** — null-returning component rendered inside `<MapGL>`. Calls `useMapClickDeselect`, `useMapAutoFit`, and `useMapTracker`, giving them access to the MapLibre context via `useMap()`.

### Marker icon

`makeHelicopterHtml` in `utils/markerIcon.ts` returns an HTML string with inline SVG. The SMIL `<animateTransform>` spins the main rotor independently of CSS. The `.ac-body` wrapper carries the `rotate(${track}deg)` heading. When tracked, a CSS `spin-ring` animation adds a dashed blue circle. The string is set via `element.innerHTML` on a `maplibregl.Marker`.

### Noise utilities (`utils/noiseUtils.ts`)

- `metersToPixels(m, zoom)` — converts a ground distance to MapLibre pixel radius at SP latitude
- `radiusExpr(m)` — returns a MapLibre zoom-interpolation expression for a metre radius
- `phaseToColor(phase)` — maps expansion phase [0, 1] to a CSS `rgb()` string along the dB gradient (red ≥ 85 dB → yellow = 70 dB)
- `COLOR_STOPS` — the four anchor colours for the gradient

### Tests

Tests avoid mounting the full map or MapLibre. Pure algorithm logic is tested directly:
- `AircraftMarker.test.tsx` — lerp algorithm and RAF timing
- `animatedPositions.test.ts` — registry contract: marker-write/reader-read sync, in-place mutation copy rule
- `TrackLayer.test.ts` — stablePath extraction, lerp tip at t=0/0.5/1, lerpDone flag, poll-to-poll continuity
- `noiseUtils.test.ts` — `metersToPixels` scaling, `phaseToColor` boundaries and interpolation
- `useTrackPath.test.ts` — route fetch, live append, deduplication, 2 000-point cap, race conditions
- `useLiveAircrafts.test.ts` — polling, AbortController, error state

### Utilities

- `fmt(val, unit)` — formats nullable numbers with a unit or returns `'—'`
- `lerp(a, b, t)` — linear interpolation used by position and track-tip animation
- `exportToPdf(rows, date)` — jsPDF + jspdf-autotable; called from `HistoryTab`
