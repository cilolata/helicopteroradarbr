import { useEffect, useRef } from "react";
import { useMap } from "react-map-gl/maplibre";
import * as maplibregl from "maplibre-gl";
import { Aircraft } from "../../interfaces/aircraft";
import { makeHelicopterHtml } from "../../utils/markerIcon";
import { lerpPoint } from "../../utils/format";
import {
  setAnimatedPosition,
  getAnimatedPosition,
  clearAnimatedPosition,
} from "../../utils/animatedPositions";
import { POLL_MS } from "../../constants/AircraftMarker";

function startLerp(
  marker: maplibregl.Marker,
  icao: string,
  from: [number, number],
  to: [number, number],
  frameRef: React.MutableRefObject<number | undefined>,
): void {
  const start = performance.now();
  function step(now: number) {
    const t = Math.min((now - start) / POLL_MS, 1);
    const [lat, lon] = lerpPoint(from, to, t);
    setAnimatedPosition(icao, lat, lon);
    marker.setLngLat([lon, lat]);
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
  const markerRef   = useRef<maplibregl.Marker | null>(null);
  const frameRef    = useRef<number>();
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // Create marker on mount
  useEffect(() => {
    if (!mapRef) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const nativeMap = (mapRef as any).getMap() as maplibregl.Map;

    const wrapper = document.createElement("div");
    // No `position` here: MapLibre's .maplibregl-marker class must keep
    // position:absolute — an inline `relative` would put the element back in
    // normal flow, stacking each marker 26px below the previous one (a fixed
    // pixel offset that grows to km-scale drift when zoomed out).
    wrapper.style.cssText = "width:26px;height:26px;cursor:pointer;overflow:visible;";
    wrapper.innerHTML = makeHelicopterHtml(tracked, ac.track ?? 0);
    wrapper.addEventListener("click", (e) => {
      e.stopPropagation();
      onSelectRef.current();
    });

    const marker = new maplibregl.Marker({ element: wrapper, anchor: "center" })
      .setLngLat([ac.lon, ac.lat])
      .addTo(nativeMap);

    marker.getElement().style.zIndex = "10";
    markerRef.current = marker;
    setAnimatedPosition(ac.icao_hex, ac.lat, ac.lon);

    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
      clearAnimatedPosition(ac.icao_hex);
      marker.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapRef]);

  // Smooth position lerp — starts from the registry's current *animated*
  // position so a mid-animation poll never causes a visible jump back to the
  // previous server position.
  useEffect(() => {
    const marker = markerRef.current;
    if (!marker) return;
    // Copy: the registry array is mutated in place by each lerp frame, so
    // aliasing it as `from` would corrupt the interpolation start point.
    const p = getAnimatedPosition(ac.icao_hex);
    const from: [number, number] = p ? [p[0], p[1]] : [ac.lat, ac.lon];
    const to:   [number, number] = [ac.lat, ac.lon];
    if (from[0] === to[0] && from[1] === to[1]) return;
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    startLerp(marker, ac.icao_hex, from, to, frameRef);
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, [ac.lat, ac.lon, ac.icao_hex]);

  // Update icon when tracked state or heading changes
  useEffect(() => {
    const el = markerRef.current?.getElement();
    if (!el) return;
    el.innerHTML = makeHelicopterHtml(tracked, ac.track ?? 0);
  }, [tracked, ac.track]);

  return null;
}
