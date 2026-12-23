"use client";

import { useMemo, useState } from "react";
import { Crosshair, Layers, Loader2, MapPin } from "lucide-react";
import { BaseMap, type MapMarker, type MapPolygon, type ZonesStatus } from "@/components/map/base-map";
import { ANGOLA_CENTER, ANGOLA_LOCATIONS } from "@/lib/angola";
import { cn } from "@/lib/utils";

type Props = {
  markers?: MapMarker[];
  polygons?: MapPolygon[];
  height?: string;
  className?: string;
  fitToData?: boolean;
};

export function SatelliteMapCard({
  markers = [],
  polygons = [],
  height = "h-[360px]",
  className,
  fitToData = true,
}: Props) {
  const [center, setCenter] = useState<[number, number]>(ANGOLA_CENTER);
  const [zoom, setZoom] = useState(5.2);
  const [locality, setLocality] = useState("");
  const [locating, setLocating] = useState(false);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);
  const [myPos, setMyPos] = useState<[number, number] | null>(null);
  const [zones, setZones] = useState(false);
  const [zonesStatus, setZonesStatus] = useState<ZonesStatus>({ loading: false });

  const mergedMarkers = useMemo<MapMarker[]>(() => {
    if (!myPos) return markers;
    return [
      ...markers,
      { id: "__my_location", lng: myPos[0], lat: myPos[1], label: "A minha localização", sublabel: "Posição actual do dispositivo", tone: "blue" },
    ];
  }, [markers, myPos]);

  function selectLocality(value: string) {
    setLocality(value);
    setGeoMsg(null);
    if (!value) {
      setCenter(ANGOLA_CENTER);
      setZoom(5.2);
      return;
    }
    const loc = ANGOLA_LOCATIONS.find((l) => l.name === value);
    if (loc) {
      setCenter([loc.lng, loc.lat]);
      setZoom(loc.zoom);
    }
  }

  function locateMe() {
    if (!navigator.geolocation) {
      setGeoMsg("Este dispositivo não suporta geolocalização.");
      return;
    }
    setLocating(true);
    setGeoMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setMyPos([longitude, latitude]);
        setCenter([longitude, latitude]);
        setZoom(14);
        setLocality("");
        setLocating(false);
        setGeoMsg(`Localização obtida (±${Math.round(pos.coords.accuracy)} m).`);
      },
      (err) => {
        setLocating(false);
        setGeoMsg(
          err.code === 1
            ? "Permissão de localização negada. Active o GPS nas definições do navegador."
            : "Não foi possível obter a localização actual."
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  }

  return (
    <div className={cn("overflow-hidden rounded-2xl border border-white/10 bg-[#08190f]", className)}>
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 bg-black/20 px-3 py-2.5">
        <div className="relative">
          <MapPin size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#A5D66F]" />
          <select
            aria-label="Escolher localidade em Angola"
            value={locality}
            onChange={(e) => selectLocality(e.target.value)}
            className="h-9 rounded-lg border border-white/12 bg-white/[0.06] pl-8 pr-3 text-xs text-white focus:border-[#A5D66F]/60 focus:outline-none"
          >
            <option value="">Angola (todo o país)</option>
            {ANGOLA_LOCATIONS.map((l) => (
              <option key={`${l.name}-${l.province}`} value={l.name}>
                {l.name} · {l.province}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={locateMe}
          disabled={locating}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.06] px-3 text-xs text-white/80 transition-colors hover:bg-white/[0.11] hover:text-white disabled:opacity-60"
        >
          {locating ? <Loader2 size={14} className="animate-spin" /> : <Crosshair size={14} />}
          A minha localização
        </button>

        <button
          type="button"
          onClick={() => setZones((v) => !v)}
          className={cn(
            "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs transition-colors",
            zones
              ? "border-[#A5D66F]/50 bg-[#A5D66F]/15 text-[#D7F29A]"
              : "border-white/12 bg-white/[0.06] text-white/80 hover:bg-white/[0.11] hover:text-white"
          )}
          aria-pressed={zones}
        >
          <Layers size={14} />
          Zonas verdes
        </button>

        <div className="ml-auto text-[11px] text-white/50">
          {geoMsg ? (
            <span>{geoMsg}</span>
          ) : zones ? (
            zonesStatus.loading ? (
              <span className="inline-flex items-center gap-1.5"><Loader2 size={12} className="animate-spin" /> A identificar zonas verdes...</span>
            ) : zonesStatus.error ? (
              <span className="text-amber-200">Zonas verdes indisponíveis: {zonesStatus.error}</span>
            ) : zonesStatus.count != null ? (
              <span className="text-[#CFEA9A]">{zonesStatus.count} zona(s) verde(s) identificada(s) (OpenStreetMap)</span>
            ) : null
          ) : (
            <span className="hidden sm:inline">Imagem de satélite real · Esri World Imagery</span>
          )}
        </div>
      </div>
      <BaseMap
        center={center}
        zoom={zoom}
        markers={mergedMarkers}
        polygons={polygons}
        showGreenZones={zones}
        onZonesStatus={setZonesStatus}
        fitToData={fitToData}
        className={cn("w-full", height)}
      />
    </div>
  );
}
