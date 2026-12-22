import React, { useEffect, useRef } from "react";
import { useMap } from "react-map-gl/maplibre";
import * as maplibregl from "maplibre-gl";
import { Aircraft } from "../../interfaces/aircraft";
import { makeHelicopterHtml } from "../../utils/markerIcon";
import { lerp } from "../../utils/format";
import { POLL_MS } from "../../constants/AircraftMarker";
import { useNoiseUiStore } from "../../stores/noiseUiStore";

function startLerp(
  marker: maplibregl.Marker,
  from: [number, number],
  to: [number, number],
  frameRef: React.MutableRefObject<number | undefined>,
): void {
  const start = performance.now();
  function step(now: number) {
    const t = Math.min((now - start) / POLL_MS, 1);
    marker.setLngLat([lerp(from[1], to[1], t), lerp(from[0], to[0], t)]);
    if (t < 1) frameRef.current = requestAnimationFrame(step);
  }
  frameRef.current = requestAnimationFrame(step);
}

interface Props {
  ac: Aircraft;
  tracked: boolean;
  onSelect: () => void;
}

export function AircraftMarker({ ac, tracked, onSelect }: Props) {
  const { current: mapRef } = useMap();
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const prevPos   = useRef<[number, number]>([ac.lat, ac.lon]);
  const frameRef  = useRef<number>();
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const showNoise = useNoiseUiStore((s) => s.showNoise);
  const hasAlt    = !!ac.altitude && ac.altitude > 0;

  // Create marker on mount
  useEffect(() => {
    if (!mapRef) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const nativeMap = (mapRef as any).getMap() as maplibregl.Map;

    const wrapper = document.createElement("div");
    // position:relative + overflow:visible so noise rings can bleed outside the 24×24 area
    wrapper.style.cssText = "position:relative;width:24px;height:24px;cursor:pointer;overflow:visible;";
    const initNoise = useNoiseUiStore.getState().showNoise && hasAlt;
    wrapper.innerHTML = makeHelicopterHtml(tracked, ac.track ?? 0, initNoise);
    wrapper.addEventListener("click", (e) => {
      e.stopPropagation();
      onSelectRef.current();
    });

    const marker = new maplibregl.Marker({ element: wrapper, anchor: "center" })
      .setLngLat([ac.lon, ac.lat])
      .addTo(nativeMap);

    marker.getElement().style.zIndex = "10";
    markerRef.current = marker;
    prevPos.current = [ac.lat, ac.lon];

    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
      marker.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapRef]);

  // Smooth position lerp between polls
  useEffect(() => {
    const marker = markerRef.current;
    if (!marker) return;
    const from = prevPos.current;
    const to: [number, number] = [ac.lat, ac.lon];
    prevPos.current = to;
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    if (from[0] === to[0] && from[1] === to[1]) return;
    startLerp(marker, from, to, frameRef);
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, [ac.lat, ac.lon]);

  // Update icon when tracked state, heading, or noise toggle changes
  useEffect(() => {
    const el = markerRef.current?.getElement();
    if (!el) return;
    el.innerHTML = makeHelicopterHtml(tracked, ac.track ?? 0, showNoise && hasAlt);
  }, [tracked, ac.track, showNoise, hasAlt]);

  return null;
}
