"use client";

import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Crosshair, Loader2, MapPin, Pencil, Redo2, Square, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { circlePolygon, polygonAreaHa, polygonFromGeometry, positionToPolygon, toPolygonGeometry, type PolygonGeometry } from "@/lib/geo";
import { useGeolocation } from "@/lib/geolocation";

type Props = {
  value?: PolygonGeometry | null;
  onChange: (geom: PolygonGeometry | null) => void;
  onAreaChange?: (ha: number | null) => void;
  height?: number;
};

const SATELLITE_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    satellite: {
      type: "raster",
      tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
      tileSize: 256,
      maxzoom: 19,
      attribution: "Tiles © Esri · Source: Esri, Maxar, Earthstar Geographics",
    },
  },
  layers: [{ id: "satellite", type: "raster", source: "satellite" }],
};

function featureCollection(value: PolygonGeometry | null, draft: number[][]) {
  const features: any[] = [];
  const ring = polygonFromGeometry(value);
  if (ring && ring.length >= 3) {
    const closed = [...ring];
    const first = closed[0];
    const last = closed[closed.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) closed.push([...first]);
    features.push({ type: "Feature", properties: { kind: "saved" }, geometry: { type: "Polygon", coordinates: [closed] } });
  }
  if (draft.length >= 3) {
    features.push({ type: "Feature", properties: { kind: "draft-poly" }, geometry: toPolygonGeometry(draft) });
  }
  if (draft.length >= 2) {
    features.push({ type: "Feature", properties: { kind: "draft-line" }, geometry: { type: "LineString", coordinates: draft } });
  }
  if (draft.length >= 1) {
    features.push({ type: "Feature", properties: { kind: "draft-points" }, geometry: { type: "MultiPoint", coordinates: draft } });
  }
  return { type: "FeatureCollection" as const, features };
}

export function ParcelGeometryEditor({ value, onChange, onAreaChange, height = 340 }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [draft, setDraft] = useState<number[][]>([]);
  const [drawing, setDrawing] = useState(false);
  const [myPos, setMyPos] = useState<{ lng: number; lat: number; accuracy: number } | null>(null);
  const { locating, live: liveFix, error: geoError, locate } = useGeolocation();
  const [msg, setMsg] = useState<string | null>(null);
  const [squareSide, setSquareSide] = useState("100");

  const draftRef = useRef<number[][]>([]);
  const drawingRef = useRef(false);
  const myPosRef = useRef<{ lng: number; lat: number } | null>(null);
  const finishRef = useRef<() => void>(() => {});

  useEffect(() => { draftRef.current = draft; }, [draft]);
  useEffect(() => { drawingRef.current = drawing; }, [drawing]);
  useEffect(() => { myPosRef.current = myPos ? { lng: myPos.lng, lat: myPos.lat } : null; }, [myPos]);

  const savedRing = polygonFromGeometry(value);
  const estimatedHa = savedRing ? polygonAreaHa(savedRing) : draft.length >= 3 ? polygonAreaHa(draft) : null;

  finishRef.current = () => {
    const pts = draftRef.current;
    if (pts.length < 3) {
      setMsg("Adicione pelo menos 3 pontos no mapa para fechar a área.");
      return;
    }
    const geom = toPolygonGeometry(pts);
    onChange(geom);
    const ha = polygonAreaHa(pts);
    if (onAreaChange) onAreaChange(Number(ha.toFixed(4)));
    setDraft([]);
    draftRef.current = [];
    setDrawing(false);
    drawingRef.current = false;
    setMsg("Área definida. Pode ajustar novamente se necessário.");
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: SATELLITE_STYLE,
      center: [17.5, -12.5],
      zoom: 5,
      attributionControl: false,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");

    map.on("load", () => {
      map.addSource("parcel-editor", { type: "geojson", data: featureCollection(value ?? null, []) as any });
      map.addLayer({ id: "editor-saved-fill", type: "fill", source: "parcel-editor", filter: ["==", ["get", "kind"], "saved"], paint: { "fill-color": "#A5D66F", "fill-opacity": 0.28 } });
      map.addLayer({ id: "editor-saved-line", type: "line", source: "parcel-editor", filter: ["==", ["get", "kind"], "saved"], paint: { "line-color": "#D7F29A", "line-width": 2.5 } });
      map.addLayer({ id: "editor-draft-fill", type: "fill", source: "parcel-editor", filter: ["==", ["get", "kind"], "draft-poly"], paint: { "fill-color": "#fbbf24", "fill-opacity": 0.22 } });
      map.addLayer({ id: "editor-draft-line", type: "line", source: "parcel-editor", filter: ["==", ["get", "kind"], "draft-line"], paint: { "line-color": "#fbbf24", "line-width": 2.5, "line-dasharray": [2, 1.5] } });
      map.addLayer({ id: "editor-draft-points", type: "circle", source: "parcel-editor", filter: ["==", ["get", "kind"], "draft-points"], paint: { "circle-radius": 6, "circle-color": "#fbbf24", "circle-stroke-color": "#fff", "circle-stroke-width": 2 } });

      map.addSource("editor-my-location", { type: "geojson", data: { type: "FeatureCollection", features: [] } as any });
      map.addSource("editor-accuracy", { type: "geojson", data: { type: "FeatureCollection", features: [] } as any });
      map.addLayer({ id: "editor-accuracy-fill", type: "fill", source: "editor-accuracy", paint: { "fill-color": "#38bdf8", "fill-opacity": 0.12 } });
      map.addLayer({ id: "editor-accuracy-line", type: "line", source: "editor-accuracy", paint: { "line-color": "#38bdf8", "line-width": 1.5, "line-opacity": 0.8 } });
      map.addLayer({ id: "editor-my-location-halo", type: "circle", source: "editor-my-location", paint: { "circle-radius": 16, "circle-color": "#38bdf8", "circle-opacity": 0.18 } });
      map.addLayer({ id: "editor-my-location-dot", type: "circle", source: "editor-my-location", paint: { "circle-radius": 6, "circle-color": "#38bdf8", "circle-stroke-color": "#fff", "circle-stroke-width": 2 } });

      if (savedRing && savedRing.length >= 3) {
        const bounds = savedRing.reduce((b, c) => b.extend(c as [number, number]), new maplibregl.LngLatBounds(savedRing[0] as [number, number], savedRing[0] as [number, number]));
        map.fitBounds(bounds, { padding: 40, maxZoom: 16 });
      }
    });

    map.on("click", (e) => {
      if (!drawingRef.current) return;
      const point = [Number(e.lngLat.lng.toFixed(6)), Number(e.lngLat.lat.toFixed(6))];
      setDraft((prev) => {
        const last = prev[prev.length - 1];
        if (last && Math.abs(last[0] - point[0]) < 1e-7 && Math.abs(last[1] - point[1]) < 1e-7) return prev;
        return [...prev, point];
      });
      setMsg("Ponto adicionado. Continue a tocar no mapa ou prima 'Concluir área'.");
    });

    map.on("dblclick", (e) => {
      if (!drawingRef.current) return;
      e.preventDefault();
      finishRef.current();
    });

    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep draft geometry in sync.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      const src = map.getSource("parcel-editor") as maplibregl.GeoJSONSource | undefined;
      if (src) src.setData(featureCollection(value ?? null, draft) as any);
      const cursor = drawing ? "crosshair" : "";
      if (map.getCanvas()) map.getCanvas().style.cursor = cursor;
    };
    if (map.isStyleLoaded()) apply();
    else map.once("load", apply);
  }, [value, draft, drawing]);

  // Fit to saved geometry when it changes (e.g. opening the editor).
  const ringKey = savedRing ? savedRing.map((c) => `${c[0]},${c[1]}`).join("|") : "";
  useEffect(() => {
    const map = mapRef.current;
    const ring = polygonFromGeometry(value);
    if (!map || !ring || ring.length < 3 || draftRef.current.length > 0) return;
    const run = () => {
      try {
        const bounds = ring.reduce((b, c) => b.extend(c as [number, number]), new maplibregl.LngLatBounds(ring[0] as [number, number], ring[0] as [number, number]));
        map.fitBounds(bounds, { padding: 40, maxZoom: 16, duration: 500 });
      } catch { /* ignore */ }
    };
    if (map.isStyleLoaded()) run();
    else map.once("load", run);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ringKey]);

  // Sync "my location" marker to the map.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      const src = map.getSource("editor-my-location") as maplibregl.GeoJSONSource | undefined;
      if (src) {
        src.setData({
          type: "FeatureCollection",
          features: myPos ? [{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [myPos.lng, myPos.lat] } }] : [],
        } as any);
      }
      const accSrc = map.getSource("editor-accuracy") as maplibregl.GeoJSONSource | undefined;
      if (accSrc) {
        accSrc.setData({
          type: "FeatureCollection",
          features: myPos
            ? [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [circlePolygon(myPos.lng, myPos.lat, Math.max(5, myPos.accuracy))] } }]
            : [],
        } as any);
      }
    };
    if (map.isStyleLoaded()) apply();
    else map.once("load", apply);
  }, [myPos]);

  function toggleDrawing() {
    if (!drawing) {
      setDraft([]);
      draftRef.current = [];
      setMsg("Modo de desenho activo: toque/clique no mapa para marcar os vértices da parcela.");
    } else if (draft.length >= 3) {
      finishRef.current();
      return;
    } else {
      setMsg(null);
    }
    setDrawing((d) => !d);
  }

  function undoPoint() {
    setDraft((prev) => prev.slice(0, -1));
  }

  function clearAll() {
    setDraft([]);
    draftRef.current = [];
    setDrawing(false);
    drawingRef.current = false;
    onChange(null);
    if (onAreaChange) onAreaChange(null);
    setMsg(null);
  }

  async function locateMe() {
    setMsg("A obter a sua localização com a máxima precisão disponível...");
    const fix = await locate();
    if (!fix) {
      setMsg(null);
      return;
    }
    const { lat, lng, accuracy } = fix;
    setMyPos({ lng, lat, accuracy });
    const zoom = accuracy <= 30 ? 17 : accuracy <= 120 ? 16 : accuracy <= 500 ? 14 : 12;
    const extra = accuracy > 200 ? " Posição aproximada (rede/Wi-Fi); use o mapa para ajustar." : "";
    setMsg(`Localização obtida (±${Math.round(accuracy)} m).${extra} Desenhe a área ou crie uma área em redor da sua posição.`);
    const map = mapRef.current;
    if (map) map.flyTo({ center: [lng, lat], zoom, duration: 900 });
  }

  function createSquareAtMyLocation() {
    const side = Number(squareSide);
    if (!myPos || !Number.isFinite(side) || side <= 0) {
      setMsg("Obtenha primeiro a sua localização e indique a dimensão do lado em metros.");
      return;
    }
    const fake = { coords: { latitude: myPos.lat, longitude: myPos.lng, accuracy: 25 } } as unknown as GeolocationPosition;
    const geom = positionToPolygon(fake, side);
    const ring = polygonFromGeometry(geom) || [];
    onChange(geom);
    if (onAreaChange) onAreaChange(Number(polygonAreaHa(ring).toFixed(4)));
    setDraft([]);
    draftRef.current = [];
    setDrawing(false);
    drawingRef.current = false;
    const map = mapRef.current;
    if (map && ring.length >= 3) {
      const bounds = ring.reduce((b, c) => b.extend(c as [number, number]), new maplibregl.LngLatBounds(ring[0] as [number, number], ring[0] as [number, number]));
      map.fitBounds(bounds, { padding: 60, maxZoom: 17, duration: 600 });
    }
    setMsg(`Área de ${side} × ${side} m criada em redor da sua localização (${polygonAreaHa(ring).toFixed(2)} ha).`);
  }

  function useDrawnAsValue() {
    finishRef.current();
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant={drawing ? "primary" : "secondary"} onClick={toggleDrawing}>
          <Pencil size={14} />
          {drawing ? (draft.length >= 3 ? "Concluir área" : "A desenhar...") : "Desenhar área"}
        </Button>
        {drawing && (
          <>
            <Button size="sm" variant="secondary" onClick={undoPoint} disabled={draft.length === 0}>
              <Undo2 size={14} /> Desfazer ponto
            </Button>
            <Button size="sm" onClick={useDrawnAsValue} disabled={draft.length < 3}>
              <Square size={14} /> Fechar área
            </Button>
          </>
        )}
        <Button size="sm" variant="secondary" onClick={locateMe} disabled={locating}>
          {locating ? <Loader2 size={14} className="animate-spin" /> : <Crosshair size={14} />}
          A minha localização
        </Button>
        {(value || draft.length > 0) && (
          <Button size="sm" variant="ghost" onClick={clearAll}>
            <Trash2 size={14} /> Limpar
          </Button>
        )}
      </div>

      {myPos && !drawing && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white/70">
          <MapPin size={14} className="text-sky-300" />
          <span>Área em redor da minha localização:</span>
          <input
            type="number"
            min={10}
            step={10}
            value={squareSide}
            onChange={(e) => setSquareSide(e.target.value)}
            aria-label="Dimensão do lado em metros"
            className="h-8 w-20 rounded-lg border border-white/12 bg-white/[0.06] px-2 text-xs text-white focus:border-[#A5D66F]/60 focus:outline-none"
          />
          <span>m de lado</span>
          <Button size="sm" variant="secondary" onClick={createSquareAtMyLocation}>
            <Redo2 size={14} /> Criar área
          </Button>
        </div>
      )}

      <div className="relative overflow-hidden rounded-2xl border border-white/12">
        <div ref={containerRef} style={{ height }} className="w-full" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-white/55">
          {estimatedHa != null
            ? `Área ${draft.length >= 3 && !savedRing ? "em desenho" : "da parcela"}: ${estimatedHa.toLocaleString("pt-PT", { maximumFractionDigits: 2 })} ha`
            : drawing
            ? "Toque no mapa para adicionar vértices (mínimo 3)."
            : "Use o satélite para localizar o terreno. Toque em 'Desenhar área' para marcar os limites."}
        </span>
        {myPos && (
          <span className="text-sky-300/80">
            GPS: {myPos.lat.toFixed(5)}, {myPos.lng.toFixed(5)} (±{Math.round(myPos.accuracy)} m)
          </span>
        )}
      </div>
      {geoError ? (
        <p className="rounded-xl border border-amber-300/25 bg-amber-400/10 px-3 py-2 text-xs leading-relaxed text-amber-100">{geoError}</p>
      ) : locating && liveFix ? (
        <p className="text-xs text-sky-200/80">A afinar GPS... precisão atual ±{Math.round(liveFix.accuracy)} m</p>
      ) : msg ? (
        <p className="text-xs leading-relaxed text-[#CFEA9A]">{msg}</p>
      ) : null}
    </div>
  );
}
