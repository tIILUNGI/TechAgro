"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Crosshair,
  Layers,
  Loader2,
  MapPin,
  Search,
  X,
} from "lucide-react";
import { BaseMap, type MapMarker, type MapPolygon, type NdviOverlay, type ZonesStatus } from "@/components/map/base-map";
import { ANGOLA_CENTER, ANGOLA_LOCATIONS } from "@/lib/angola";
import { api } from "@/lib/api";
import { useGeolocation } from "@/lib/geolocation";
import { cn } from "@/lib/utils";
import type { GeoPlace } from "@/types";

export type PickedLocation = {
  lng: number;
  lat: number;
  place?: string | null;
  accuracy?: number | null;
  source: string;
};

type Props = {
  markers?: MapMarker[];
  polygons?: MapPolygon[];
  height?: string;
  className?: string;
  fitToData?: boolean;
  ndviLayer?: NdviOverlay | null;
  /** Chamado sempre que o utilizador escolhe uma localização (GPS, pesquisa, mapa ou coordenadas). */
  onLocationChange?: (loc: PickedLocation) => void;
  /** Texto de ajuda opcional mostrado quando ainda não há localização escolhida. */
  hint?: string;
  /** Localização atual partilhada pela página (sincroniza marcador, círculo e centro do mapa). */
  focusLocation?: {
    lng: number;
    lat: number;
    label?: string | null;
    place?: string | null;
    accuracy?: number | null;
    source?: "gps" | "search" | "map" | "coords" | "city";
  } | null;
};

type SelectedLocation = {
  lng: number;
  lat: number;
  source: "gps" | "search" | "map" | "coords" | "city";
  label: string;
  place?: string | null;
  accuracy?: number | null;
};

function round6(n: number) {
  return Math.round(n * 1e6) / 1e6;
}

function fmtCoord(n: number) {
  return n.toFixed(5);
}

function accuracyHint(acc: number) {
  if (acc <= 15) return "precisão boa";
  if (acc <= 50) return "precisão razoável";
  if (acc <= 200) return "precisão fraca (rede/Wi-Fi)";
  return "precisão muito fraca (localização aproximada)";
}

function zoomForAccuracy(acc: number) {
  if (acc <= 30) return 16;
  if (acc <= 120) return 15;
  if (acc <= 500) return 14;
  return 12;
}

function placeLabelOf(result: GeoPlace | null | undefined): string | null {
  if (!result) return null;
  return result.context || result.short_name || result.display_name || null;
}

export function SatelliteMapCard({
  markers = [],
  polygons = [],
  height = "h-[360px]",
  className,
  fitToData = true,
  ndviLayer = null,
  onLocationChange,
  hint,
  focusLocation = null,
}: Props) {
  const [center, setCenter] = useState<[number, number]>(ANGOLA_CENTER);
  const [zoom, setZoom] = useState(5.2);
  const [focusNonce, setFocusNonce] = useState(0);
  const [selected, setSelected] = useState<SelectedLocation | null>(null);
  const [locality, setLocality] = useState("");
  const [zones, setZones] = useState(false);
  const [zonesStatus, setZonesStatus] = useState<ZonesStatus>({ loading: false });

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<GeoPlace[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [pickMode, setPickMode] = useState(false);
  const [coordOpen, setCoordOpen] = useState(false);
  const [coordLat, setCoordLat] = useState("");
  const [coordLon, setCoordLon] = useState("");
  const [coordError, setCoordError] = useState<string | null>(null);

  const [geoMsg, setGeoMsg] = useState<string | null>(null);
  const geo = useGeolocation();
  const reverseSeq = useRef(0);
  const onLocationChangeRef = useRef(onLocationChange);
  onLocationChangeRef.current = onLocationChange;
  const lastFlyKeyRef = useRef("");
  const focusKeyRef = useRef("");

  function flyTo(lng: number, lat: number, z: number) {
    lastFlyKeyRef.current = `${round6(lng)},${round6(lat)}`;
    setCenter([lng, lat]);
    setZoom(z);
    setFocusNonce((n) => n + 1);
  }

  // Sincroniza a localização vinda da página (ex.: parcela carregada) sem sobrepor escolhas do utilizador.
  useEffect(() => {
    if (!focusLocation) return;
    const lng = round6(focusLocation.lng);
    const lat = round6(focusLocation.lat);
    const key = `${lng},${lat}`;
    if (focusKeyRef.current === key) return;
    focusKeyRef.current = key;
    setSelected((prev) => {
      if (prev && round6(prev.lng) === lng && round6(prev.lat) === lat) {
        if (prev.place || !focusLocation.place) return prev;
        return { ...prev, place: focusLocation.place };
      }
      return {
        lng,
        lat,
        source: focusLocation.source || "map",
        label: focusLocation.label || "Localização escolhida",
        place: focusLocation.place ?? null,
        accuracy: focusLocation.accuracy ?? null,
      };
    });
    if (lastFlyKeyRef.current !== key) {
      flyTo(lng, lat, focusLocation.accuracy ? zoomForAccuracy(focusLocation.accuracy) : 14);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusLocation]);

  function notify(sel: SelectedLocation) {
    onLocationChangeRef.current?.({
      lng: sel.lng,
      lat: sel.lat,
      // Só envia o nome do local quando é realmente conhecido; caso contrário a página
      // identifica-o por geocodificação inversa (nominatim) em vez de mostrar um rótulo genérico.
      place: sel.place ?? null,
      accuracy: sel.accuracy ?? null,
      source: sel.source,
    });
  }

  function reverseInto(sel: SelectedLocation) {
    const seq = ++reverseSeq.current;
    api
      .reverseGeocode(sel.lat, sel.lng)
      .then(({ result }) => {
        if (seq !== reverseSeq.current) return;
        const place = placeLabelOf(result);
        if (!place) return;
        setSelected((prev) => {
          if (!prev || prev.lng !== sel.lng || prev.lat !== sel.lat) return prev;
          const next = { ...prev, place };
          // Propaga o nome resolvido para a página (assistente/visão geral) sem disparar novo cálculo.
          onLocationChangeRef.current?.({
            lng: next.lng,
            lat: next.lat,
            place,
            accuracy: next.accuracy ?? null,
            source: next.source,
          });
          return next;
        });
      })
      .catch(() => {
        // Sem nome do local: as coordenadas continuam válidas e visíveis.
      });
  }

  function selectPoint(sel: SelectedLocation, z: number, message?: string) {
    setSelected(sel);
    setGeoMsg(message ?? null);
    setPickMode(false);
    notify(sel);
    flyTo(sel.lng, sel.lat, z);
  }

  function selectLocality(value: string) {
    setLocality(value);
    setGeoMsg(null);
    setSearchError(null);
    if (!value) {
      setCenter(ANGOLA_CENTER);
      setZoom(5.2);
      setFocusNonce((n) => n + 1);
      return;
    }
    const loc = ANGOLA_LOCATIONS.find((l) => l.name === value);
    if (!loc) return;
    selectPoint(
      {
        lng: loc.lng,
        lat: loc.lat,
        source: "city",
        label: `${loc.name} · ${loc.province}`,
        place: `${loc.name}, ${loc.province}, Angola`,
        accuracy: null,
      },
      loc.zoom
    );
  }

  async function locateMe() {
    setGeoMsg(null);
    geo.setError(null);
    setPickMode(false);
    setSearchError(null);
    const fix = await geo.locate();
    if (!fix) return;
    const sel: SelectedLocation = {
      lng: round6(fix.lng),
      lat: round6(fix.lat),
      source: "gps",
      label: "A minha localização",
      accuracy: fix.accuracy,
      place: null,
    };
    const extra =
      fix.accuracy > 200
        ? " O navegador devolveu uma posição aproximada (rede/Wi-Fi). Use 'Escolher no mapa' ou as coordenadas para a ajustar."
        : "";
    selectPoint(sel, zoomForAccuracy(fix.accuracy), `Localização do dispositivo obtida (±${Math.round(fix.accuracy)} m).${extra}`);
    reverseInto(sel);
  }

  async function runSearch(e?: React.FormEvent) {
    e?.preventDefault();
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchError("Escreva pelo menos 2 letras (ex.: Huambo, Caconda, Luanda).");
      return;
    }
    setSearching(true);
    setSearchError(null);
    setSearchResults([]);
    try {
      const { results } = await api.geocode(q, 6);
      if (!results || results.length === 0) {
        setSearchError("Nenhum local encontrado em Angola. Tente outro nome ou marque o ponto no mapa.");
      } else {
        setSearchResults(results);
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "Não foi possível pesquisar o local.");
    } finally {
      setSearching(false);
    }
  }

  function applySearchResult(place: GeoPlace) {
    const sel: SelectedLocation = {
      lng: round6(place.lon),
      lat: round6(place.lat),
      source: "search",
      label: place.short_name || place.name || "Local pesquisado",
      place: placeLabelOf(place),
      accuracy: null,
    };
    setSearchResults([]);
    setSearchError(null);
    setLocality("");
    selectPoint(sel, 14);
  }

  function handleMapClick(lng: number, lat: number) {
    if (!pickMode) return;
    const sel: SelectedLocation = {
      lng: round6(lng),
      lat: round6(lat),
      source: "map",
      label: "Ponto marcado no mapa",
      accuracy: null,
      place: null,
    };
    selectPoint(sel, Math.max(zoom, 15), "Ponto marcado no mapa. A identificar o local...");
    reverseInto(sel);
  }

  function togglePickMode() {
    setPickMode((v) => {
      const next = !v;
      if (next) {
        setGeoMsg("Clique no ponto exato do mapa para marcar a localização.");
        setCoordOpen(false);
      } else if (geoMsg?.startsWith("Clique no ponto")) {
        setGeoMsg(null);
      }
      return next;
    });
  }

  function openCoords() {
    const base = selected || { lng: center[0], lat: center[1] };
    setCoordLat(base.lat.toFixed(6));
    setCoordLon(base.lng.toFixed(6));
    setCoordError(null);
    setCoordOpen((v) => {
      const next = !v;
      if (next) {
        setPickMode(false);
        setGeoMsg(null);
      }
      return next;
    });
  }

  function applyCoords(e: React.FormEvent) {
    e.preventDefault();
    const lat = Number(coordLat.replace(",", "."));
    const lon = Number(coordLon.replace(",", "."));
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      setCoordError("Indique latitude entre -90 e 90 e longitude entre -180 e 180 (ex.: -12.7761 e 15.7392).");
      return;
    }
    const sel: SelectedLocation = {
      lng: round6(lon),
      lat: round6(lat),
      source: "coords",
      label: "Coordenadas introduzidas",
      accuracy: null,
      place: null,
    };
    setCoordError(null);
    setCoordOpen(false);
    setLocality("");
    selectPoint(sel, 15, "Localização definida pelas coordenadas.");
    reverseInto(sel);
  }

  const mergedMarkers = useMemo<MapMarker[]>(() => {
    const base = markers.filter((m) => m.id !== "__selected_location");
    if (!selected) return base;
    const coords = `${fmtCoord(selected.lat)}, ${fmtCoord(selected.lng)}`;
    const sublabel = [selected.place || selected.label, coords].filter(Boolean).join(" · ");
    return [
      ...base,
      {
        id: "__selected_location",
        lng: selected.lng,
        lat: selected.lat,
        label: selected.source === "gps" ? "A minha localização" : "Localização selecionada",
        sublabel,
        tone: selected.source === "gps" ? "blue" : "gold",
      },
    ];
  }, [markers, selected]);

  const accuracyCircle = useMemo(() => {
    if (!selected || selected.source !== "gps" || !selected.accuracy) return null;
    return { lng: selected.lng, lat: selected.lat, radiusM: selected.accuracy };
  }, [selected]);

  const assistantHref = selected
    ? `/intelligence?lat=${selected.lat}&lon=${selected.lng}${selected.place ? `&place=${encodeURIComponent(selected.place)}` : ""}`
    : null;

  const statusLine = geo.locating
    ? `A obter a localização do dispositivo...${geo.live ? ` precisão atual ±${Math.round(geo.live.accuracy)} m` : ""}`
    : zones
    ? zonesStatus.loading
      ? "A identificar zonas verdes..."
      : zonesStatus.error
      ? `Zonas verdes indisponíveis: ${zonesStatus.error}`
      : zonesStatus.count != null
      ? `${zonesStatus.count} zona(s) verde(s) identificada(s) (OpenStreetMap)`
      : null
    : null;

  return (
    <div className={cn("overflow-hidden rounded-2xl border border-white/10 bg-[#08190f]", className)}>
      {/* Barra de ferramentas */}
      <div className="space-y-2.5 border-b border-white/10 bg-black/20 px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Pesquisa de local (Nominatim/OSM via backend) */}
          <form onSubmit={runSearch} className="relative min-w-[190px] flex-1 sm:max-w-[260px]">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#A5D66F]" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar local em Angola..."
              aria-label="Pesquisar local em Angola"
              className="h-9 w-full rounded-lg border border-white/12 bg-white/[0.06] pl-8 pr-8 text-xs text-white placeholder:text-white/35 focus:border-[#A5D66F]/60 focus:outline-none"
            />
            {searching && <Loader2 size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 animate-spin text-white/50" />}
            {searchResults.length > 0 && (
              <div className="glass absolute left-0 right-0 top-[42px] z-30 max-h-[240px] overflow-y-auto rounded-xl p-1.5">
                {searchResults.map((r, idx) => (
                  <button
                    key={`${r.lat}-${r.lon}-${idx}`}
                    type="button"
                    onClick={() => applySearchResult(r)}
                    className="flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/[0.08]"
                  >
                    <MapPin size={13} className="mt-0.5 shrink-0 text-[#A5D66F]" />
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-medium text-white">{r.short_name || r.name}</span>
                      <span className="block truncate text-[10px] text-white/50">{r.display_name}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </form>

          {/* Cidades principais (offline) */}
          <div className="relative">
            <MapPin size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#A5D66F]" />
            <select
              aria-label="Escolher cidade principal de Angola"
              value={locality}
              onChange={(e) => selectLocality(e.target.value)}
              className="h-9 max-w-[170px] rounded-lg border border-white/12 bg-white/[0.06] pl-8 pr-2.5 text-xs text-white focus:border-[#A5D66F]/60 focus:outline-none"
            >
              <option value="">Cidades de Angola</option>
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
            disabled={geo.locating}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#A5D66F]/15 px-3 text-xs font-medium text-[#D7F29A] ring-1 ring-[#A5D66F]/30 transition-colors hover:bg-[#A5D66F]/25 disabled:opacity-60"
          >
            {geo.locating ? <Loader2 size={14} className="animate-spin" /> : <Crosshair size={14} />}
            {geo.locating ? "A localizar..." : "A minha localização"}
          </button>

          <button
            type="button"
            onClick={togglePickMode}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs transition-colors",
              pickMode
                ? "border-amber-300/50 bg-amber-400/15 text-amber-100"
                : "border-white/12 bg-white/[0.06] text-white/80 hover:bg-white/[0.11] hover:text-white"
            )}
            aria-pressed={pickMode}
          >
            <MapPin size={14} />
            {pickMode ? "Clique no mapa..." : "Escolher no mapa"}
          </button>

          <button
            type="button"
            onClick={openCoords}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs transition-colors",
              coordOpen
                ? "border-[#A5D66F]/50 bg-[#A5D66F]/15 text-[#D7F29A]"
                : "border-white/12 bg-white/[0.06] text-white/80 hover:bg-white/[0.11] hover:text-white"
            )}
            aria-expanded={coordOpen}
          >
            Coordenadas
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
        </div>

        {searchError && (
          <p className="rounded-lg border border-amber-300/25 bg-amber-400/10 px-2.5 py-1.5 text-[11px] text-amber-100">{searchError}</p>
        )}

        {coordOpen && (
          <form onSubmit={applyCoords} className="flex flex-wrap items-end gap-2 rounded-xl border border-white/10 bg-white/[0.04] p-2.5">
            <label className="text-[11px] text-white/55">
              Latitude
              <input
                value={coordLat}
                onChange={(e) => setCoordLat(e.target.value)}
                inputMode="decimal"
                placeholder="-12.7761"
                aria-label="Latitude em graus decimais"
                className="mt-1 block h-8 w-[120px] rounded-lg border border-white/12 bg-white/[0.06] px-2 text-xs text-white focus:border-[#A5D66F]/60 focus:outline-none"
              />
            </label>
            <label className="text-[11px] text-white/55">
              Longitude
              <input
                value={coordLon}
                onChange={(e) => setCoordLon(e.target.value)}
                inputMode="decimal"
                placeholder="15.7392"
                aria-label="Longitude em graus decimais"
                className="mt-1 block h-8 w-[120px] rounded-lg border border-white/12 bg-white/[0.06] px-2 text-xs text-white focus:border-[#A5D66F]/60 focus:outline-none"
              />
            </label>
            <button type="submit" className="h-8 rounded-lg bg-[#A5D66F] px-3 text-xs font-semibold text-[#0b2616] hover:bg-[#AED97A]">
              Ir para o ponto
            </button>
            <span className="text-[10px] text-white/40">Graus decimais (WGS84). Ex.: Huambo -12.7761, 15.7392</span>
            {coordError && <p className="w-full text-[11px] text-amber-200">{coordError}</p>}
          </form>
        )}
      </div>

      {/* Faixa de estado / localização escolhida */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-white/10 bg-black/10 px-3 py-2 text-[11px]">
        {selected ? (
          <>
            <span className="inline-flex min-w-0 items-center gap-1.5 text-white/85">
              <MapPin size={13} className={selected.source === "gps" ? "shrink-0 text-sky-300" : "shrink-0 text-amber-300"} />
              <span className="truncate font-medium">
                {selected.place || selected.label}
              </span>
            </span>
            <span className="font-mono text-white/55">
              {fmtCoord(selected.lat)}, {fmtCoord(selected.lng)}
            </span>
            {selected.source === "gps" && selected.accuracy ? (
              <span className="text-sky-200/80">
                ± {Math.round(selected.accuracy)} m · {accuracyHint(selected.accuracy)}
              </span>
            ) : null}
            <button
              type="button"
              onClick={locateMe}
              disabled={geo.locating}
              className="text-[#A5D66F] underline-offset-2 hover:underline disabled:opacity-50"
            >
              {selected.source === "gps" ? "Atualizar GPS" : "Usar GPS"}
            </button>
            {selected.source !== "map" && (
              <button type="button" onClick={togglePickMode} className="text-amber-200 underline-offset-2 hover:underline">
                Ajustar no mapa
              </button>
            )}
            {assistantHref && (
              <Link href={assistantHref} className="ml-auto inline-flex items-center gap-1 font-medium text-[#D7F29A] hover:text-white">
                Assistente agronómico <ArrowUpRight size={12} />
              </Link>
            )}
          </>
        ) : (
          <span className="leading-relaxed text-white/50">
            {pickMode ? (
              <span className="font-medium text-amber-200">Clique no mapa para marcar o ponto exato.</span>
            ) : (
              hint || "Use a sua localização (GPS), pesquise um local, indique coordenadas ou marque um ponto no mapa."
            )}
          </span>
        )}
      </div>

      {(geo.error || geoMsg || statusLine) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2 text-[11px]">
          {geo.error ? (
            <span className="flex items-start gap-1.5 leading-relaxed text-amber-100">
              <X size={13} className="mt-0.5 shrink-0" /> {geo.error}
            </span>
          ) : geoMsg ? (
            <span className="leading-relaxed text-[#CFEA9A]">{geoMsg}</span>
          ) : statusLine ? (
            <span className="inline-flex items-center gap-1.5 text-white/60">
              {geo.locating || zonesStatus.loading ? <Loader2 size={12} className="animate-spin" /> : null}
              {statusLine}
            </span>
          ) : null}
        </div>
      )}

      <BaseMap
        center={center}
        zoom={zoom}
        markers={mergedMarkers}
        polygons={polygons}
        showGreenZones={zones}
        onZonesStatus={setZonesStatus}
        fitToData={fitToData}
        focusNonce={focusNonce}
        accuracyCircle={accuracyCircle}
        onMapClick={handleMapClick}
        ndviLayer={ndviLayer}
        className={cn("w-full", height, pickMode && "cursor-crosshair")}
      />
    </div>
  );
}
