# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev        # Vite dev server on :5173 (proxies /aircrafts → localhost:3000)
npm run build      # tsc + vite build
npm test           # vitest run (single pass)
npm run test:watch # vitest watch mode
npx vitest run src/__tests__/useAircrafts.test.ts  # run a single test file
```

## Architecture

React + TypeScript + Vite. Tailwind CSS v4 (configured via `@tailwindcss/vite` plugin, no `tailwind.config.js`). MapLibre GL via `react-map-gl/maplibre`.

### Folder structure

```
src/
  interfaces/        TypeScript interfaces: Aircraft, Helipad, ExportRow
  contexts/          React contexts eliminating prop drilling:
                       AircraftContext  — { aircrafts, error } via useAircrafts
                       TrackingContext  — { trackedIcao, toggle, clear }
                       HelipadContext   — { helipads, visibleIndices, toggle, toggleAll }
  components/
    Map/             RadarMap + markers + controls + popup
    Sidebar/         Sidebar (container), LiveTab, HistoryTab, HelipadTab
    common/          ErrorBanner, NoticePanel
  hooks/             Data hooks (useAircrafts, useTracking, useTrackPath, useHelipads, useDateAircrafts)
  services/          Thin fetch wrappers
  utils/             geo.ts (SP polygon + isInsideSP), format.ts, blocklist.ts, exportPdf.ts, helipadUtils.ts, markerIcon.ts
```

### Composition pattern

`App.tsx` wraps everything in `<AircraftProvider><TrackingProvider><HelipadProvider>` and renders `<AppLayout>` which consumes contexts. Each Sidebar tab is a self-contained component:
- `LiveTab` — receives aircraft + tracking props, no helipad data
- `HistoryTab` — owns its own `useDateAircrafts` instance (prevents state leakage between tabs)
- `HelipadTab` — receives only helipad props, never sees live aircraft data

### API connection

`src/config.ts` exports `API_BASE = import.meta.env.VITE_API_URL ?? ''`. In dev, the Vite proxy (`vite.config.ts`) maps `/aircrafts` → `localhost:3000`, so the empty default works. In production, set `VITE_API_URL` to the backend origin.

### Geographic filtering

`utils/geo.ts` exports `isInsideSP(lat, lon)` — a two-step filter:
1. Fast bounding-box guard against `SP_BOUNDS` (SP municipality bbox: lat −24.01…−23.356, lon −46.826…−46.365)
2. Ray-casting on the 149-point IBGE polygon for São Paulo municipality (cod. 3550308)

`useAircrafts` applies a defensive `city === 'SP'` filter even though the backend already does this.

### Hook responsibilities

| Hook | What it owns |
|---|---|
| `useAircrafts` | Polls `GET /aircrafts` every 5 s; AbortController + 8 s timeout; filters `city='SP'`; exposes `error` state |
| `useTracking` | Which ICAO hex is currently "followed" on the map (click to toggle) |
| `useTrackPath` | Track polyline: fetches historical route on ICAO selection, appends live positions each poll (capped at 2 000 points) |
| `useHelipads` | Loads `public/helipads.json` once; increments `landings` counter when an aircraft enters 350 m radius at < 300 m altitude; uses a `landedRef` Map to count each aircraft only once per helipad |
| `useHistoryRoute` | ~~Dead — removed.~~ Duplicated `useTrackPath`, was never wired to UI. |
| `useDateAircrafts` | One-shot fetch of `GET /aircrafts/history?date=` — lives **inside `HistoryTab`** to prevent state leakage between sidebar tabs |

### Map rendering quirks

`AircraftMarker` keeps `stablePos.current` as a stable anchor. Actual movement happens via DOM manipulation inside a `requestAnimationFrame` lerp loop over the 5 s poll interval, preventing MapLibre/react-map-gl from re-rendering and fighting the animation.

Icon recreation (via `setIcon`) is triggered only on `tracked` or `ac.track` changes, not on position changes.

`MapAutoFit` (`MapControls.tsx`) uses a `fitted` ref to run `fitBounds` exactly once on the first non-empty aircraft list.

### Marker icon

`makeHelicopterIcon` in `utils/markerIcon.ts` returns an `L.DivIcon` with inline SVG. The SMIL `<animateTransform>` spins the main rotor independently of CSS. The `.ac-body` wrapper carries the `rotate(${track}deg)` heading. Red = untracked, blue = tracked.

### Tests

Tests avoid mounting the full map. `AircraftMarker.test.tsx` tests the lerp algorithm and RAF timing logic directly. `useAircrafts.test.ts` uses `vi.useFakeTimers()` and a stubbed `fetch`. `geo.test.ts` validates `isInsideSP` with known SP/non-SP coordinates.

Pre-existing TS error in `AircraftMarker.test.tsx`: the `baseAircraft` fixture is missing the `operator` field — `tsc` catches it but `vitest run` still passes.

### Utilities

- `fmt(val, unit)` — formats nullable numbers with a unit or returns `'—'`
- `lerp(a, b, t)` — linear interpolation used by the position animation
- `applyRotation(el, deg, animate)` — DOM helper targeting `.ac-body`; exported but not currently used in production paths
- `exportToPdf(rows, date)` — jsPDF + jspdf-autotable; called from `HistoryTab` on the histórico tab
