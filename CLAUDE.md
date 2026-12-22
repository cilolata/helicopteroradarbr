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

React + TypeScript + Vite. Tailwind CSS v4 (configured via `@tailwindcss/vite` plugin, no `tailwind.config.js`). MapLibre GL via `react-map-gl/maplibre`.

### Folder structure

```
src/
  interfaces/        TypeScript interfaces: Aircraft, Helipad, ExportRow
  stores/            Zustand stores:
                       trackingStore  — trackedIcao, toggle, clear
                       helipadUiStore — visibleIndices, toggle, toggleAll
                       noiseUiStore   — noise display flags
                       routesUiStore  — DECEA route visibility
  queries/           TanStack Query hooks: useLiveAircrafts, useHelipadsQuery,
                       useHistoryAircrafts
  components/
    Map/             Map, AircraftMarker, HelipadMarker, NoiseLayer, NoiseLegend,
                       TrackLayer, MapControls, HelipadPanel, AircraftPopup, HelipadPopup
    Sidebar/         Sidebar (container), LiveTab, HistoryTab, HelipadTab
    common/          ErrorBanner, HamburgerButton, ExternalLink
    helipad/         PermitSection
  hooks/             useTrackPath, useLandings
  utils/             geo.ts, format.ts, noiseUtils.ts, blocklist.ts,
                       exportPdf.ts, helipadUtils.ts, markerIcon.ts
  constants/         AircraftMarker.ts (POLL_MS), Map.ts (layer paint configs)
```

### Composition pattern

`App.tsx` renders `<AppLayout>` which pulls data via TanStack Query hooks and Zustand stores — no React contexts. Each Sidebar tab is self-contained:
- `LiveTab` — live aircraft list, no helipad data
- `HistoryTab` — owns its own `useHistoryAircrafts` instance (prevents state leakage)
- `HelipadTab` — helipad list only, never sees aircraft data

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
| `useLiveAircrafts` | TanStack Query: polls `GET /aircrafts` every 5 s; exposes `data`, `error`, `mutate` |
| `useTrackingStore` | Zustand: which ICAO hex is currently followed on the map (click to toggle) |
| `useTrackPath` | Track polyline: fetches historical route on ICAO selection, appends live positions each poll (capped at 2 000 points). `fetchRoute` lives outside the hook to avoid identity churn |
| `useHelipadsQuery` | TanStack Query: loads `public/helipads.json` once |
| `useLandings` | Increments `landings` counter when an aircraft enters 350 m radius at < 300 m altitude; uses a `landedRef` Map to count each aircraft only once per helipad |
| `useHistoryAircrafts` | One-shot fetch of `GET /aircrafts/history?date=` — lives **inside `HistoryTab`** to prevent state leakage |

### Map rendering — animation architecture

All smooth movement bypasses React state to avoid fighting MapLibre's render cycle.

**AircraftMarker** — `prevPos.current` holds the previous polled position. On each `ac.lat/ac.lon` change a RAF loop lerps the native `maplibregl.Marker` via `marker.setLngLat()` over `POLL_MS` (5 000 ms). Icon HTML (`makeHelicopterHtml`) is regenerated only on `tracked` or `ac.track` changes, not on position changes.

**TrackLayer** — renders a `Source` seeded with an empty FeatureCollection (stable module-level reference, so `react-map-gl` never calls `setData` after mount). A RAF loop reads `stableRef` (path without last point), `fromRef`/`toRef` (previous/new last point), and `startRef` (timestamp of last path update) and writes the lerped tip directly via `source.setData()`. Because `startRef` is set at the same time as the AircraftMarker lerp starts, the track tip and the helicopter icon move in perfect sync. A `lerpDoneRef` flag stops `setData` calls once `t ≥ 1`, avoiding wasted work during the idle window between polls.

**NoiseLayer** — noise rings are MapLibre `circle` layers driven by `map.setPaintProperty()` in a RAF loop. `circle-radius` grows from 0 to `metersToPixels(630m, zoom)` per ripple, `circle-stroke-color` interpolates along the dB gradient via `phaseToColor()` (red at source → yellow at 70 dB boundary). The boundary ring uses a zoom-interpolation expression so it scales correctly without RAF. The legend (`NoiseLegend`) is rendered via `createPortal` into `document.body`, is wrapped in `React.memo`, and uses Tailwind classes.

`MapAutoFit` (`MapControls.tsx`) uses a `fitted` ref to run `fitBounds` exactly once on the first non-empty aircraft list.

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
- `TrackLayer.test.ts` — stablePath extraction, lerp tip at t=0/0.5/1, lerpDone flag, poll-to-poll continuity
- `noiseUtils.test.ts` — `metersToPixels` scaling, `phaseToColor` boundaries and interpolation
- `useTrackPath.test.ts` — route fetch, live append, deduplication, 2 000-point cap, race conditions
- `useLiveAircrafts.test.ts` — polling, AbortController, error state

### Utilities

- `fmt(val, unit)` — formats nullable numbers with a unit or returns `'—'`
- `lerp(a, b, t)` — linear interpolation used by position and track-tip animation
- `exportToPdf(rows, date)` — jsPDF + jspdf-autotable; called from `HistoryTab`
