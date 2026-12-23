"use client";

import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { polygonFromGeometry } from "@/lib/geo";

export type MapMarker = {
  id: string;
  lng: number;
  lat: number;
  label: string;
  sublabel?: string;
  tone?: "green" | "lime" | "blue" | "gold" | "red";
};

export type MapPolygon = {
  id: string;
  name: string;
  geometry: unknown;
};

export type ZonesStatus = { loading: boolean; count?: number; error?: string | null };

type Props = {
  center?: [number, number];
  zoom?: number;
  className?: string;
  markers?: MapMarker[];
  polygons?: MapPolygon[];
  showGreenZones?: boolean;
  onZonesStatus?: (status: ZonesStatus) => void;
  fitToData?: boolean;
  interactive?: boolean;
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

const TONE_COLORS: Record<string, string> = {
  green: "#2F7D4A",
  lime: "#A5D66F",
  blue: "#38bdf8",
  gold: "#fbbf24",
  red: "#f87171",
};

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

function buildZonesQuery(lat: number, lng: number, radius: number) {
  return `[out:json][timeout:20];
(
  way["landuse"~"farmland|forest|orchard|vineyard|meadow|grass"](around:${radius},${lat},${lng});
  way["natural"~"wood|grassland|scrub"](around:${radius},${lat},${lng});
);
out geom 80;`;
}

async function fetchGreenZones(lat: number, lng: number, radius: number): Promise<{ type: "FeatureCollection"; features: any[] }> {
  const query = buildZonesQuery(lat, lng, radius);
  let data: any = null;
  let lastError: unknown = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `data=${encodeURIComponent(query)}`,
      });
      if (!res.ok) throw new Error(`Overpass ${res.status}`);
      data = await res.json();
      break;
    } catch (err) {
      lastError = err;
    }
  }
  if (!data) throw lastError instanceof Error ? lastError : new Error("Falha ao consultar zonas verdes.");

  const features: any[] = [];
  for (const el of data.elements || []) {
    if (el.type !== "way" || !Array.isArray(el.geometry)) continue;
    const coords = el.geometry
      .filter((g: any) => typeof g?.lon === "number" && typeof g?.lat === "number")
      .map((g: any) => [g.lon, g.lat]);
    if (coords.length < 3) continue;
    const closed = coords[0][0] === coords[coords.length - 1][0] && coords[0][1] === coords[coords.length - 1][1];
    const name = el.tags?.name || el.tags?.landuse || el.tags?.natural || "Zona verde";
    if (closed && coords.length >= 4) {
      features.push({ type: "Feature", properties: { name }, geometry: { type: "Polygon", coordinates: [coords] } });
    } else {
      features.push({ type: "Feature", properties: { name }, geometry: { type: "LineString", coordinates: coords } });
    }
  }
  return { type: "FeatureCollection", features };
}

export function BaseMap({
  center = [17.5, -12.5],
  zoom = 4.6,
  className,
  markers = [],
  polygons = [],
  showGreenZones = false,
  onZonesStatus,
  fitToData = false,
  interactive = true,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const fittedRef = useRef(false);
  const zonesStatusRef = useRef(onZonesStatus);
  zonesStatusRef.current = onZonesStatus;

  // Create the map once.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: SATELLITE_STYLE,
      center,
      zoom,
      attributionControl: false,
      interactive,
    });
    if (interactive) {
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    }
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");

    map.on("load", () => {
      map.addSource("parcel-polys", { type: "geojson", data: { type: "FeatureCollection", features: [] } as any });
      map.addLayer({ id: "parcel-fill", type: "fill", source: "parcel-polys", paint: { "fill-color": "#A5D66F", "fill-opacity": 0.22 } });
      map.addLayer({ id: "parcel-line", type: "line", source: "parcel-polys", paint: { "line-color": "#D7F29A", "line-width": 2 } });
      map.addSource("green-zones", { type: "geojson", data: { type: "FeatureCollection", features: [] } as any });
      map.addLayer({ id: "green-zones-fill", type: "fill", source: "green-zones", filter: ["==", ["geometry-type"], "Polygon"], paint: { "fill-color": "#22C55E", "fill-opacity": 0.22 } });
      map.addLayer({ id: "green-zones-line", type: "line", source: "green-zones", filter: ["==", ["geometry-type"], "Polygon"], paint: { "line-color": "#86EFAC", "line-width": 1.4, "line-opacity": 0.85 } });
    });

    map.on("click", "parcel-fill", (e) => {
      const f = e.features?.[0];
      const name = f?.properties?.name;
      if (!name) return;
      new maplibregl.Popup({ offset: 6 }).setLngLat(e.lngLat).setText(String(name)).addTo(map);
    });
    map.on("mouseenter", "parcel-fill", () => { map.getCanvas().style.cursor = "pointer"; });
    map.on("mouseleave", "parcel-fill", () => { map.getCanvas().style.cursor = ""; });

    mapRef.current = map;

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fly to requested center/zoom.
  const centerKey = `${center[0]},${center[1]}`;
  const isFirstCenter = useRef(true);
  useEffect(() => {
    fittedRef.current = false;
    const map = mapRef.current;
    if (!map) return;
    if (isFirstCenter.current) {
      isFirstCenter.current = false;
      return;
    }
    map.flyTo({ center, zoom, duration: 900, essential: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centerKey, zoom]);

  // Parcel polygons.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      const source = map.getSource("parcel-polys") as maplibregl.GeoJSONSource | undefined;
      if (!source) return;
      const features = polygons
        .map((p) => {
          const ring = polygonFromGeometry(p.geometry);
          if (!ring) return null;
          const closed = [...ring];
          const first = closed[0];
          const last = closed[closed.length - 1];
          if (first[0] !== last[0] || first[1] !== last[1]) closed.push([...first]);
          return { type: "Feature" as const, properties: { name: p.name }, geometry: { type: "Polygon" as const, coordinates: [closed] } };
        })
        .filter(Boolean);
      source.setData({ type: "FeatureCollection", features } as any);
    };
    if (map.isStyleLoaded()) apply();
    else map.once("load", apply);
  }, [polygons]);

  // Markers.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      markers.forEach((marker) => {
        const color = TONE_COLORS[marker.tone || "lime"] || TONE_COLORS.lime;
        const el = document.createElement("button");
        el.type = "button";
        el.setAttribute("aria-label", marker.label);
        el.style.width = "30px";
        el.style.height = "30px";
        el.style.borderRadius = "9999px";
        el.style.background = color;
        el.style.border = "2px solid rgba(255,255,255,0.95)";
        el.style.boxShadow = `0 0 0 5px ${color}33, 0 8px 18px rgba(0,0,0,0.45)`;
        el.style.display = "grid";
        el.style.placeItems = "center";
        el.style.cursor = "pointer";
        const dot = document.createElement("span");
        dot.style.width = "8px";
        dot.style.height = "8px";
        dot.style.borderRadius = "9999px";
        dot.style.background = "#0b2616";
        el.appendChild(dot);

        const popupEl = document.createElement("div");
        const strong = document.createElement("strong");
        strong.textContent = marker.label;
        strong.style.display = "block";
        strong.style.marginBottom = marker.sublabel ? "2px" : "0";
        popupEl.appendChild(strong);
        if (marker.sublabel) {
          const span = document.createElement("span");
          span.textContent = marker.sublabel;
          span.style.opacity = "0.75";
          popupEl.appendChild(span);
        }

        const m = new maplibregl.Marker({ element: el })
          .setLngLat([marker.lng, marker.lat])
          .setPopup(new maplibregl.Popup({ offset: 16 }).setDOMContent(popupEl))
          .addTo(map);
        markersRef.current.push(m);
      });
    };
    if (map.isStyleLoaded()) apply();
    else map.once("load", apply);
  }, [markers]);

  // Auto-fit on data arrival (once per center).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !fitToData || fittedRef.current) return;
    const coords: [number, number][] = markers.map((m) => [m.lng, m.lat]);
    for (const p of polygons) {
      const ring = polygonFromGeometry(p.geometry);
      if (ring) ring.forEach((c) => coords.push([c[0], c[1]]));
    }
    if (coords.length === 0) return;
    const bounds = coords.reduce((b, c) => b.extend(c), new maplibregl.LngLatBounds(coords[0], coords[0]));
    const run = () => {
      try {
        map.fitBounds(bounds, { padding: 48, maxZoom: 15, duration: 700 });
        fittedRef.current = true;
      } catch { /* ignore */ }
    };
    if (map.isStyleLoaded()) run();
    else map.once("load", run);
  }, [markers, polygons, fitToData]);

  // Green zones (OpenStreetMap via Overpass) around center.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const clear = () => {
      const src = map.getSource("green-zones") as maplibregl.GeoJSONSource | undefined;
      if (src) src.setData({ type: "FeatureCollection", features: [] } as any);
    };
    if (!showGreenZones) {
      clear();
      zonesStatusRef.current?.({ loading: false, count: 0, error: null });
      return;
    }
    let cancelled = false;
    zonesStatusRef.current?.({ loading: true, error: null });
    const run = async () => {
      if (!map.isStyleLoaded()) {
        await new Promise<void>((resolve) => map.once("load", () => resolve()));
      }
      if (cancelled) return;
      try {
        const [lng, lat] = center;
        const fc = await fetchGreenZones(lat, lng, 7000);
        if (cancelled) return;
        const src = map.getSource("green-zones") as maplibregl.GeoJSONSource | undefined;
        if (src) src.setData(fc as any);
        zonesStatusRef.current?.({ loading: false, count: fc.features.length, error: null });
      } catch (err) {
        if (cancelled) return;
        zonesStatusRef.current?.({
          loading: false,
          count: 0,
          error: err instanceof Error ? err.message : "Falha ao consultar zonas verdes.",
        });
      }
    };
    run();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showGreenZones, centerKey]);

  return <div ref={containerRef} className={className} />;
}
