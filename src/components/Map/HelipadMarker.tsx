import React, { useState } from "react";
import { Marker } from "react-map-gl/maplibre";
import { Helipad } from "../../interfaces/helipad";
import { helipadsWithinRadius } from "../../utils/helipadUtils";
import { HelipadPopup } from "./HelipadPopup";

interface Props {
  hp: Helipad;
  allHelipads: Helipad[];
  onHide: () => void;
  onToggleLine: (line: [[number, number], [number, number]]) => void;
  activeLineKeys: Set<string>;
}

function markerColor(hp: Helipad) {
  if (hp.ctlu.status === "Deferido")
    return "bg-white border-emerald-500 text-emerald-700 shadow-emerald-500/40";
  if (hp.eiv.status === "Deferido")
    return "bg-white border-sky-500     text-sky-700     shadow-sky-500/40";
  return "bg-white border-slate-400 text-slate-600 shadow-slate-400/30";
}

export function HelipadMarker({
  hp,
  allHelipads,
  onHide,
  onToggleLine,
  activeLineKeys,
}: Props) {
  const [showInfo, setShowInfo] = useState(false);
  const nearest = helipadsWithinRadius(hp, allHelipads, 200);

  return (
    <Marker
      latitude={hp.lat}
      longitude={hp.lon}
      anchor="center"
      style={{ zIndex: showInfo ? 1000 : 1 }}
    >
      <div className="relative">
        <button
          onClick={(e) => {
            e.stopPropagation();
            setShowInfo((s) => !s);
          }}
          title="Ver informações deste heliponto"
          className={`w-5 h-5 rounded-full border-2 text-sm font-black
                      flex items-center justify-center hover:brightness-95 shadow-lg cursor-pointer
                      ${markerColor(hp)}`}
        >
          H
        </button>

        {showInfo && (
          <HelipadPopup
            hp={hp}
            nearest={nearest}
            activeLineKeys={activeLineKeys}
            onClose={() => setShowInfo(false)}
            onToggleLine={onToggleLine}
          />
        )}
      </div>
    </Marker>
  );
}
