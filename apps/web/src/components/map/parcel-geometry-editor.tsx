"use client";

import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Button } from "@/components/ui/button";

type GeoJSONPolygon = { type: "Polygon"; coordinates: number[][][] };

type Props = {
  value?: GeoJSONPolygon | null;
  onChange: (geom: GeoJSONPolygon | null) => void;
};

function toFeatureCollection(polygon: GeoJSONPolygon | null, draft: number[][]) {
  const features: any[] = [];
  if (polygon?.coordinates?.[0]?.length) {
    features.push({ type: "Feature", properties: { kind: "saved" }, geometry: polygon });
  }
  if (draft.length > 0) {
    features.push({
      type: "Feature",
      properties: { kind: "draft-line" },
      geometry: { type: "LineString", coordinates: draft },
    });
    features.push({
      type: "Feature",
      properties: { kind: "draft-points" },
      geometry: { type: "MultiPoint", coordinates: draft },
    });
  }
  return { type: "FeatureCollection" as const, features };
}

export function ParcelGeometryEditor({ value, onChange }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [draft, setDraft] = useState<number[][]>([]);
  const [mode, setMode] = useState<"idle" | "drawing">("idle");
  const draftRef = useRef<number[][]>([]);
  const modeRef = useRef<"idle" | "drawing">("idle");

  useEffect(() => { draftRef.current = draft; }, [draft]);
  useEffect(() => { modeRef.current = mode; }, [mode]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: { osm: { type: "raster", tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"], tileSize: 256, attribution: "© OpenStreetMap contributors" } },
        layers: [{ id: "osm", type: "raster", source: "osm" }],
      },
      center: [17.5, -12.5],
      zoom: 5,
      attributionControl: false,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");

    map.on("load", () => {
      map.addSource("parcel-geom", { type: "geojson", data: toFeatureCollection(value ?? null, []) as any });
      map.addLayer({ id: "parcel-fill", type: "fill", source: "parcel-geom", filter: ["==", ["get", "kind"], "saved"], paint: { "fill-color": "#2F7D4A", "fill-opacity": 0.2 } });
      map.addLayer({ id: "parcel-line", type: "line", source: "parcel-geom", filter: ["==", ["get", "kind"], "saved"], paint: { "line-color": "#2F7D4A", "line-width": 2 } });
      map.addLayer({ id: "draft-line", type: "line", source: "parcel-geom", filter: ["==", ["get", "kind"], "draft-line"], paint: { "line-color": "#D4A84B", "line-width": 2, "line-dasharray": [2, 2] } });
      map.addLayer({ id: "draft-points", type: "circle", source: "parcel-geom", filter: ["==", ["get", "kind"], "draft-points"], paint: { "circle-radius": 4, "circle-color": "#D4A84B", "circle-stroke-color": "#fff", "circle-stroke-width": 1 } });

      if (value?.coordinates?.[0]?.length) {
        const coords = value.coordinates[0];
        const bounds = coords.reduce((b, c) => b.extend(c as [number, number]), new maplibregl.LngLatBounds(coords[0] as [number, number], coords[0] as [number, number]));
        map.fitBounds(bounds, { padding: 30, maxZoom: 16 });
      }
    });

    map.on("click", (e) => {
      if (modeRef.current !== "drawing") return;
      const point = [Number(e.lngLat.lng.toFixed(6)), Number(e.lngLat.lat.toFixed(6))];
      setDraft((prev) => [...prev, point]);
    });

    map.on("dblclick", (e) => {
      if (modeRef.current !== "drawing") return;
      e.preventDefault();
      const pts = [...draftRef.current, [Number(e.lngLat.lng.toFixed(6)), Number(e.lngLat.lat.toFixed(6))]];
      if (pts.length >= 3) {
        const closed = [...pts, pts[0]];
        onChange({ type: "Polygon", coordinates: [closed] });
        setDraft([]);
        setMode("idle");
      }
    });

    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const source = map?.getSource("parcel-geom") as maplibregl.GeoJSONSource | undefined;
    if (source) source.setData(toFeatureCollection(value ?? null, draft) as any);
    if (map && value?.coordinates?.[0]?.length && draft.length === 0) {
      const coords = value.coordinates[0];
      try {
        const bounds = coords.reduce((b, c) => b.extend(c as [number, number]), new maplibregl.LngLatBounds(coords[0] as [number, number], coords[0] as [number, number]));
        map.fitBounds(bounds, { padding: 30, maxZoom: 16, duration: 0 });
      } catch {}
    }
  }, [value, draft]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant={mode === "drawing" ? "primary" : "secondary"} onClick={() => setMode((m) => (m === "drawing" ? "idle" : "drawing"))}>
          {mode === "drawing" ? "A desenhar... (duplo clique para terminar)" : "Desenhar polígono"}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => { setDraft([]); setMode("idle"); }}>Limpar rascunho</Button>
        <Button size="sm" variant="secondary" onClick={() => { onChange(null); setDraft([]); setMode("idle"); }}>Remover geometria</Button>
      </div>
      <div ref={containerRef} className="h-[260px] w-full rounded-lg border border-brand-line overflow-hidden" />
      <p className="text-xs text-brand-muted">
        {mode === "drawing" ? "Clique para adicionar vértices. Duplo clique para fechar o polígono." : "Use “Desenhar polígono” para definir a geometria no mapa (GeoJSON/ PostGIS)."}
      </p>
    </div>
  );
}
