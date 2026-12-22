import React, { useEffect, useRef } from "react";
import { useMap } from "react-map-gl/maplibre";
import * as maplibregl from "maplibre-gl";
import { Aircraft } from "../../interfaces/aircraft";

interface Props {
  ac: Aircraft;
}

export function NoiseWave({ ac }: Props) {
  const { current: mapRef } = useMap();
  const markerRef = useRef<maplibregl.Marker | null>(null);

  useEffect(() => {
    if (!mapRef) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const nativeMap = (mapRef as any).getMap() as maplibregl.Map;

    const wrapper = document.createElement("div");
    wrapper.style.cssText = "position:relative;width:0;height:0;pointer-events:none;";

    for (let i = 0; i < 3; i++) {
      const ring = document.createElement("div");
      ring.className = "noise-ring";
      ring.style.animationDelay = `${i * 0.8}s`;
      wrapper.appendChild(ring);
    }

    const marker = new maplibregl.Marker({ element: wrapper, anchor: "center" })
      .setLngLat([ac.lon, ac.lat])
      .addTo(nativeMap);

    markerRef.current = marker;
    return () => { marker.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapRef]);

  useEffect(() => {
    markerRef.current?.setLngLat([ac.lon, ac.lat]);
  }, [ac.lat, ac.lon]);

  return null;
}
