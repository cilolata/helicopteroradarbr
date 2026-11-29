import { useEffect, useRef } from "react";
import { useMap } from "react-map-gl/maplibre";
import { Aircraft } from "../../interfaces/aircraft";

export function MapClickDeselect({ onDeselect }: { onDeselect: () => void }) {
  const { current: map } = useMap();
  const ref = useRef(onDeselect);
  ref.current = onDeselect;
  useEffect(() => {
    if (!map) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const nativeMap = (map as any).getMap();
    const handler = () => ref.current();
    nativeMap.on("click", handler);
    return () => nativeMap.off("click", handler);
  }, [map]);
  return null;
}

export function MapAutoFit({ aircrafts }: { aircrafts: Aircraft[] }) {
  const { current: map } = useMap();
  const fitted = useRef(false);

  useEffect(() => {
    if (fitted.current || aircrafts.length === 0 || !map) return;
    const lons = aircrafts.map((a) => a.lon);
    const lats = aircrafts.map((a) => a.lat);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (map as any).fitBounds(
      [
        [Math.min(...lons), Math.min(...lats)],
        [Math.max(...lons), Math.max(...lats)],
      ],
      { maxZoom: 11, padding: 60 },
    );
    fitted.current = true;
  }, [aircrafts, map]);

  return null;
}

export function MapTracker({
  aircrafts,
  trackedIcao,
}: {
  aircrafts: Aircraft[];
  trackedIcao: string | null;
}) {
  const { current: map } = useMap();

  useEffect(() => {
    if (!trackedIcao || !map) return;
    const ac = aircrafts.find((a) => a.icao_hex === trackedIcao);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if (ac)
      (map as any).panTo([ac.lon, ac.lat], { animate: true, duration: 0.8 });
  }, [aircrafts, trackedIcao, map]);

  return null;
}
