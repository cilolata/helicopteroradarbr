import React, { useEffect, useMemo, useRef, useState } from "react";
import MapGL, { Source, Layer, NavigationControl } from "react-map-gl/maplibre";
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
import { MAP_STYLE, trackDark, trackLine, helipadLineL, routeObrig, routeRecom, routeLabel, noiseFill } from "../../constants/Map";
import { useRoutesUiStore } from "../../stores/routesUiStore";
import { useNoiseUiStore } from "../../stores/noiseUiStore";
import { buildNoiseGeoJson } from "../../utils/noiseFootprint";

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

  const showRoutes = useRoutesUiStore((s) => s.showRoutes);
  const showNoise  = useNoiseUiStore((s) => s.showNoise);
  const noiseGeoJson = useMemo(() => buildNoiseGeoJson(aircrafts), [aircrafts]);
  const routesGeoJson = useRef<object | null>(null);
  const [routesLoaded, setRoutesLoaded] = useState(false);
  useEffect(() => {
    fetch("/decea_routes.json")
      .then((r) => r.json())
      .then((data) => { routesGeoJson.current = data; setRoutesLoaded(true); })
      .catch(() => {});
  }, []);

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

      {showNoise && noiseGeoJson.features.length > 0 && (
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        <Source id="noise-footprint" type="geojson" data={noiseGeoJson as any}>
          <Layer {...noiseFill} />
        </Source>
      )}

      {trackGeoJson && (
        <Source id="track" type="geojson" data={trackGeoJson}>
          <Layer {...trackDark} />
          <Layer {...trackLine} />
        </Source>
      )}

      {showRoutes && routesLoaded && routesGeoJson.current && (
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        <Source id="decea-routes" type="geojson" data={routesGeoJson.current as any}>
          <Layer {...routeRecom} />
          <Layer {...routeObrig} />
          <Layer {...routeLabel} />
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
