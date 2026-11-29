import React, { useEffect, useMemo, useState } from "react";
import MapGL, { Source, Layer, NavigationControl } from "react-map-gl/maplibre";
import type { LayerProps } from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
import { setWorkerUrl } from "maplibre-gl";
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore – ?worker&url bundles the worker and returns its asset URL
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

// Must run before any map instance is created.
// Vite won't rewrite the internal worker URL inside the maplibre chunk,
// so we override it explicitly with the bundled asset URL.
setWorkerUrl(maplibreWorkerUrl);

import { Aircraft } from "../../interfaces/aircraft";
import { Helipad } from "../../interfaces/helipad";
import { toLineGeoJson } from "../../utils/geo";
import { helipadLineKey } from "../../utils/helipadUtils";
import { AircraftMarker } from "./AircraftMarker";
import { HelipadMarker } from "./HelipadMarker";
import { MapAutoFit, MapTracker, MapClickDeselect } from "./MapControls";

const STADIA_KEY = import.meta.env.VITE_STADIA_KEY ?? "";
const MAP_STYLE = `https://tiles.stadiamaps.com/styles/alidade_smooth_dark.json?api_key=${STADIA_KEY}`;

const trackDark: LayerProps = {
  id: "track-dark",
  type: "line",
  paint: { "line-color": "#000", "line-width": 8, "line-opacity": 0.55 },
};
const trackLine: LayerProps = {
  id: "track-line",
  type: "line",
  paint: { "line-color": "#39ff14", "line-width": 4, "line-opacity": 1 },
};
const helipadLineL: LayerProps = {
  id: "helipad-line",
  type: "line",
  paint: { "line-color": "#fbbf24", "line-width": 2, "line-dasharray": [6, 3] },
};

interface Props {
  aircrafts: Aircraft[];
  helipads: Helipad[];
  visibleHelipadIndices: Set<number>;
  trackedIcao: string | null;
  trackPath: [number, number][];
  onSelect: (icao: string) => void;
  onDeselect: () => void;
  onToggleHelipad: (idx: number) => void;
}

export function Map({
  aircrafts,
  helipads,
  visibleHelipadIndices,
  trackedIcao,
  trackPath,
  onSelect,
  onDeselect,
  onToggleHelipad,
}: Props) {
  const [helipadLineKeys, setHelipadLineKeys] = useState<Set<string>>(
    new Set(),
  );

  function toggleLine(line: [[number, number], [number, number]]) {
    const k = helipadLineKey(line[0][0], line[0][1], line[1][0], line[1][1]);
    setHelipadLineKeys((prev) => {
      const next = new Set(prev);
      next.has(k) ? next.delete(k) : next.add(k);
      return next;
    });
  }

  // Remove lines whose helipad has been hidden
  useEffect(() => {
    if (helipadLineKeys.size === 0) return;
    const visibleCoords = new Set(
      helipads
        .filter((_, i) => visibleHelipadIndices.has(i))
        .map((hp) => `${hp.lat},${hp.lon}`),
    );
    setHelipadLineKeys((prev) => {
      const next = new Set<string>();
      for (const key of prev) {
        const [lat1, lon1, lat2, lon2] = key.split(",");
        if (
          visibleCoords.has(`${lat1},${lon1}`) &&
          visibleCoords.has(`${lat2},${lon2}`)
        ) {
          next.add(key);
        }
      }
      return next.size === prev.size ? prev : next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleHelipadIndices]);

  const trackGeoJson = useMemo(
    () => (trackPath.length > 1 ? toLineGeoJson(trackPath) : null),
    [trackPath],
  );

  const helipadLinesJson = useMemo(() => {
    if (helipadLineKeys.size === 0) return null;
    const features = Array.from(helipadLineKeys).map((k) => {
      const [lat1, lon1, lat2, lon2] = k.split(",").map(Number);
      return {
        type: "Feature" as const,
        geometry: {
          type: "LineString" as const,
          coordinates: [
            [lon1, lat1],
            [lon2, lat2],
          ],
        },
        properties: {},
      };
    });
    return { type: "FeatureCollection" as const, features };
  }, [helipadLineKeys]);

  return (
    <MapGL
      initialViewState={{ longitude: -46.6333, latitude: -23.5505, zoom: 10 }}
      mapStyle={MAP_STYLE}
      style={{ width: "100%", height: "100%" }}
    >
      <NavigationControl position="bottom-right" />
      <MapClickDeselect
        onDeselect={() => {
          onDeselect();
          setHelipadLineKeys(new Set());
        }}
      />
      <MapAutoFit aircrafts={aircrafts} />
      <MapTracker aircrafts={aircrafts} trackedIcao={trackedIcao} />

      {trackGeoJson && (
        <Source id="track" type="geojson" data={trackGeoJson}>
          <Layer {...trackDark} />
          <Layer {...trackLine} />
        </Source>
      )}

      {helipadLinesJson && (
        <Source id="helipad-lines" type="geojson" data={helipadLinesJson}>
          <Layer {...helipadLineL} />
        </Source>
      )}

      {helipads.map((hp, i) =>
        visibleHelipadIndices.has(i) ? (
          <HelipadMarker
            key={i}
            hp={hp}
            allHelipads={helipads}
            onHide={() => onToggleHelipad(i)}
            onToggleLine={toggleLine}
            activeLineKeys={helipadLineKeys}
          />
        ) : null,
      )}

      {aircrafts.map((ac) => (
        <AircraftMarker
          key={ac.icao_hex}
          ac={ac}
          tracked={trackedIcao === ac.icao_hex}
          onSelect={() => onSelect(ac.icao_hex)}
        />
      ))}
    </MapGL>
  );
}
