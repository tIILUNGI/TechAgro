"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  CalendarDays,
  CloudSun,
  Layers,
  Loader2,
  MapPin,
  RefreshCw,
  Satellite,
} from "lucide-react";
import { api } from "@/lib/api";
import type { ClimateObservation, Parcel, SatelliteLayer, SatelliteObservation } from "@/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import { SatelliteMapCard, type PickedLocation } from "@/components/map/satellite-map-card";
import type { MapMarker, MapPolygon, NdviOverlay } from "@/components/map/base-map";
import { centroidFromGeometry, polygonFromGeometry } from "@/lib/geo";

function toNum(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmtLayerDate(d: string): string {
  const dt = new Date(`${d}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export default function SatellitePage() {
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [sat, setSat] = useState<SatelliteObservation[]>([]);
  const [climate, setClimate] = useState<ClimateObservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [layers, setLayers] = useState<SatelliteLayer[]>([]);
  const [layersLoading, setLayersLoading] = useState(true);
  const [layersError, setLayersError] = useState<string | null>(null);
  const [layerSel, setLayerSel] = useState({ key: "", date: "" });
  const [opacity, setOpacity] = useState(0.78);
  const [picked, setPicked] = useState<PickedLocation | null>(null);

  const [form, setForm] = useState({ parcel_id: "", acquisition_date: "", provider: "sample", source_reference: "sample-sentinel-like", cloud_coverage: "10", ndvi: "", ndmi: "", evi: "", nir: "", red: "", blue: "", swir: "" });
  const [cform, setCform] = useState({ parcel_id: "", observation_date: "", provider: "sample", source_reference: "sample-manual", temp_min_c: "", temp_max_c: "", precipitation_mm: "", humidity_pct: "" });
  const [npStart, setNpStart] = useState("");
  const [npEnd, setNpEnd] = useState("");
  const [npLoading, setNpLoading] = useState(false);

  async function loadLayers() {
    setLayersLoading(true);
    setLayersError(null);
    try {
      const { layers: fetched } = await api.getSatelliteLayers();
      setLayers(fetched);
      if (fetched.length > 0) {
        setLayerSel((prev) => {
          const chosen = fetched.find((l) => l.key === prev.key) || fetched.find((l) => l.key === "viirs_ndvi") || fetched[0];
          const date = prev.date && chosen.dates.includes(prev.date) ? prev.date : chosen.default_date;
          return { key: chosen.key, date };
        });
      }
    } catch (e) {
      setLayersError(e instanceof Error ? e.message : "Não foi possível obter as camadas oficiais da NASA GIBS.");
    } finally {
      setLayersLoading(false);
    }
  }

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [p, s, c] = await Promise.all([api.listParcels(), api.listSatelliteObservations(), api.listClimateObservations()]);
      setParcels(p);
      setSat(s);
      setClimate(c);
      setForm((prev) => ({ ...prev, parcel_id: prev.parcel_id || p[0]?.id || "" }));
      setCform((prev) => ({ ...prev, parcel_id: prev.parcel_id || p[0]?.id || "" }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao carregar.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    loadLayers();
  }, []);

  const activeLayer = layers.find((l) => l.key === layerSel.key) || null;

  function changeLayer(key: string) {
    const chosen = layers.find((l) => l.key === key);
    if (chosen) setLayerSel({ key: chosen.key, date: chosen.default_date });
  }

  const ndviOverlay = useMemo<NdviOverlay | null>(() => {
    if (!activeLayer || !layerSel.date) return null;
    return {
      tiles: activeLayer.tile_template.replace("{date}", layerSel.date),
      maxzoom: activeLayer.maxzoom,
      opacity,
      attribution: activeLayer.attribution || "NASA GIBS",
    };
  }, [activeLayer, layerSel.date, opacity]);

  async function createSat(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      const rawBands: Record<string, number> = {};
      if (form.nir) rawBands.nir = Number(form.nir);
      if (form.red) rawBands.red = Number(form.red);
      if (form.blue) rawBands.blue = Number(form.blue);
      if (form.swir) rawBands.swir = Number(form.swir);
      await api.createSatelliteObservation({
        parcel_id: form.parcel_id,
        provider: form.provider,
        source_reference: form.source_reference,
        acquisition_date: form.acquisition_date,
        cloud_coverage: form.cloud_coverage ? Number(form.cloud_coverage) : undefined,
        spatial_resolution_m: 10,
        ndvi: form.ndvi ? Number(form.ndvi) : undefined,
        ndmi: form.ndmi ? Number(form.ndmi) : undefined,
        evi: form.evi ? Number(form.evi) : undefined,
        raw_bands: Object.keys(rawBands).length ? rawBands : undefined,
        quality_metadata: { note: "Registo manual/amostra (não live)" },
      });
      setMsg("Observação satélite registada.");
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Erro");
    }
  }

  async function createClimate(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await api.createClimateObservation({
        parcel_id: cform.parcel_id,
        provider: cform.provider,
        source_reference: cform.source_reference,
        observation_date: cform.observation_date,
        temp_min_c: cform.temp_min_c ? Number(cform.temp_min_c) : undefined,
        temp_max_c: cform.temp_max_c ? Number(cform.temp_max_c) : undefined,
        precipitation_mm: cform.precipitation_mm ? Number(cform.precipitation_mm) : undefined,
        humidity_pct: cform.humidity_pct ? Number(cform.humidity_pct) : undefined,
      });
      setMsg("Observação climática registada.");
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Erro");
    }
  }

  async function fetchNasaPower() {
    setNpLoading(true);
    setMsg(null);
    try {
      const rows = await api.fetchNasaPower({ parcel_id: cform.parcel_id, start: npStart, end: npEnd });
      setMsg(`NASA POWER: ${rows.length} observação(ões) importadas.`);
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Falha NASA POWER.");
    } finally {
      setNpLoading(false);
    }
  }

  const parcelName = (id: string) => parcels.find((p) => p.id === id)?.name || id.slice(0, 8);

  const latestByParcel = useMemo(() => {
    const map = new Map<string, SatelliteObservation>();
    for (const o of sat) {
      const prev = map.get(o.parcel_id);
      if (!prev || new Date(o.acquisition_date || o.created_at).getTime() > new Date(prev.acquisition_date || prev.created_at).getTime()) {
        map.set(o.parcel_id, o);
      }
    }
    return map;
  }, [sat]);

  const markers = useMemo<MapMarker[]>(() => {
    const out: MapMarker[] = [];
    for (const p of parcels) {
      const c = centroidFromGeometry(p.geometry);
      if (!c) continue;
      const ndvi = toNum(latestByParcel.get(p.id)?.ndvi);
      const tone: MapMarker["tone"] = ndvi == null ? "lime" : ndvi >= 0.55 ? "green" : ndvi >= 0.35 ? "gold" : "red";
      const sub = [p.area_ha ? `${Number(p.area_ha).toLocaleString("pt-PT")} ha` : null, ndvi != null ? `NDVI registado ${ndvi.toFixed(2)}` : null]
        .filter(Boolean)
        .join(" · ");
      out.push({ id: p.id, lng: c[0], lat: c[1], label: p.name, sublabel: sub || undefined, tone });
    }
    return out;
  }, [parcels, latestByParcel]);

  const polygons = useMemo<MapPolygon[]>(
    () => parcels.filter((p) => polygonFromGeometry(p.geometry)).map((p) => ({ id: p.id, name: p.name, geometry: p.geometry })),
    [parcels]
  );

  const assistantHref = picked
    ? `/intelligence?lat=${picked.lat}&lon=${picked.lng}${picked.place ? `&place=${encodeURIComponent(picked.place)}` : ""}`
    : null;

  const dateOptions = activeLayer ? activeLayer.dates : [];

  return (
    <div className="space-y-5 text-white">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A5D66F]">Observação da Terra</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-[28px]">Satélite e NDVI da vegetação</h1>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-white/55">
            Imagem de satélite real (Esri World Imagery) e camadas oficiais de NDVI da NASA GIBS (MODIS e VIIRS).
            Localize a sua parcela, escolha a data do compósito e compare o vigor da vegetação ao longo do tempo.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/intelligence"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#A5D66F]/30 bg-[#A5D66F]/12 px-3.5 py-2.5 text-xs font-medium text-[#D7F29A] transition-colors hover:bg-[#A5D66F]/20"
          >
            Assistente agronómico <ArrowUpRight size={13} />
          </Link>
          <button
            type="button"
            onClick={() => {
              load();
              loadLayers();
            }}
            disabled={loading || layersLoading}
            className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.06] px-4 py-2.5 text-sm text-white/80 transition-colors hover:bg-white/[0.11] hover:text-white disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading || layersLoading ? "animate-spin" : ""} />
            Atualizar
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-sm text-red-100">
          <AlertCircle size={16} /> {error}
        </div>
      )}
      {msg && (
        <div className="flex items-center gap-2 rounded-xl border border-[#A5D66F]/25 bg-[#A5D66F]/10 px-4 py-3 text-sm text-[#D7F29A]">
          <AlertCircle size={16} /> {msg}
        </div>
      )}

      {/* Mapa principal com NDVI */}
      <div className="dash-card overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-white/10 px-4 py-4 sm:px-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-semibold text-white">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#A5D66F]/15 text-[#A5D66F]">
                <Satellite size={16} />
              </span>
              Mapa de satélite e vigor da vegetação
            </p>
            <p className="mt-1.5 max-w-2xl text-[11px] leading-relaxed text-white/45">
              Use os controlos do mapa para localizar-se (GPS, pesquisa, coordenadas ou clique), ver zonas verdes do OpenStreetMap
              e as suas parcelas. A camada NDVI escolhida é desenhada por cima da imagem de satélite.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-white/50">
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#A5D66F]" /> Parcela saudável (NDVI registado)</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-400" /> Atenção</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-red-400" /> Crítico</span>
          </div>
        </div>

        {/* Controlos NDVI */}
        <div className="border-b border-white/10 bg-black/15 px-4 py-3.5 sm:px-5">
          {layersError ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/25 bg-amber-400/10 px-3.5 py-2.5 text-xs text-amber-100">
              <span className="flex items-start gap-2">
                <AlertCircle size={15} className="mt-0.5 shrink-0" />
                {layersError} O mapa de satélite e a localização continuam disponíveis.
              </span>
              <button
                type="button"
                onClick={loadLayers}
                className="rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-white/[0.1]"
              >
                Tentar novamente
              </button>
            </div>
          ) : layersLoading ? (
            <div className="flex items-center gap-2 text-xs text-white/50">
              <Loader2 size={14} className="animate-spin text-[#A5D66F]" /> A obter camadas e datas oficiais da NASA GIBS...
            </div>
          ) : layers.length === 0 ? (
            <p className="text-xs text-white/50">Sem camadas NDVI disponíveis de momento.</p>
          ) : (
            <div className="flex flex-wrap items-end gap-3">
              <label className="block text-[11px] text-white/50">
                <span className="mb-1 flex items-center gap-1.5 font-medium uppercase tracking-wide text-white/45">
                  <Layers size={12} /> Camada oficial
                </span>
                <select
                  aria-label="Camada de NDVI"
                  value={layerSel.key}
                  onChange={(e) => changeLayer(e.target.value)}
                  className="h-9 w-full min-w-[240px] rounded-lg border border-white/12 bg-white/[0.06] px-2.5 text-xs text-white focus:border-[#A5D66F]/60 focus:outline-none"
                >
                  {layers.map((l) => (
                    <option key={l.key} value={l.key} className="bg-[#0b2417] text-white">
                      {l.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-[11px] text-white/50">
                <span className="mb-1 flex items-center gap-1.5 font-medium uppercase tracking-wide text-white/45">
                  <CalendarDays size={12} /> Data do compósito
                </span>
                <select
                  aria-label="Data do compósito NDVI"
                  value={layerSel.date}
                  onChange={(e) => setLayerSel((prev) => ({ ...prev, date: e.target.value }))}
                  className="h-9 w-full min-w-[180px] rounded-lg border border-white/12 bg-white/[0.06] px-2.5 text-xs text-white focus:border-[#A5D66F]/60 focus:outline-none"
                >
                  {dateOptions.map((d, i) => (
                    <option key={d} value={d} className="bg-[#0b2417] text-white">
                      {fmtLayerDate(d)}{i === 0 ? " (mais recente)" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block min-w-[160px] flex-1 text-[11px] text-white/50 sm:max-w-[220px]">
                <span className="mb-1 flex items-center justify-between font-medium uppercase tracking-wide text-white/45">
                  <span>Opacidade</span>
                  <span className="font-mono text-white/60">{Math.round(opacity * 100)}%</span>
                </span>
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.02}
                  value={opacity}
                  onChange={(e) => setOpacity(Number(e.target.value))}
                  aria-label="Opacidade da camada NDVI"
                  className="h-9 w-full accent-[#A5D66F]"
                />
              </label>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setOpacity(0.78)}
                  className="h-8 rounded-lg border border-white/12 bg-white/[0.06] px-2.5 text-[11px] text-white/75 hover:bg-white/[0.11] hover:text-white"
                >
                  Equilíbrio
                </button>
                <button
                  type="button"
                  onClick={() => setOpacity(1)}
                  className="h-8 rounded-lg border border-white/12 bg-white/[0.06] px-2.5 text-[11px] text-white/75 hover:bg-white/[0.11] hover:text-white"
                >
                  Só NDVI
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="p-3 sm:p-4">
          <SatelliteMapCard
            markers={markers}
            polygons={polygons}
            ndviLayer={ndviOverlay}
            height="h-[400px] sm:h-[500px]"
            className="rounded-2xl border-white/10"
            onLocationChange={setPicked}
            hint="Localize a sua parcela com GPS, pesquisa, coordenadas ou clique no mapa para ver o NDVI nesse ponto."
          />

          {/* Legenda e descrição da camada */}
          <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-white/45">Legenda visual do NDVI (aprox.)</p>
              <div
                className="mt-2.5 h-3 w-full rounded-full border border-white/10"
                style={{ background: "linear-gradient(90deg, #7a4a1e 0%, #c9a24b 25%, #d9d47a 45%, #8fbf4d 65%, #3f8f3a 85%, #1f6b2c 100%)" }}
              />
              <div className="mt-1.5 flex justify-between text-[10px] text-white/45">
                <span>Solo seco / pouca vegetação</span>
                <span>Vegetação moderada</span>
                <span>Vigor elevado</span>
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-white/35">
                Escala qualitativa da paleta oficial; não representa uma medição de NDVI no ponto. O NDVI real depende da
                composição espectral e do compósito.
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3.5 text-xs leading-relaxed text-white/55">
              {activeLayer ? (
                <>
                  <p className="font-medium text-white/85">
                    {activeLayer.label} · compósito de {fmtLayerDate(layerSel.date)}
                  </p>
                  <p className="mt-1.5">{activeLayer.description}</p>
                  <p className="mt-1.5 text-[11px] text-white/40">
                    Datas disponíveis: as datas oficiais publicadas pela NASA GIBS para esta camada (até {dateOptions.length} compósitos
                    recentes). Clicar em actualizar obtém a lista mais recente. Fonte: NASA GIBS / EOSDIS.
                  </p>
                </>
              ) : (
                <p className="text-white/45">
                  A camada NDVI oficial não está disponível neste momento. O mapa de satélite e a localização continuam a funcionar.
                </p>
              )}
            </div>
          </div>

          {assistantHref && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#A5D66F]/20 bg-[#A5D66F]/[0.07] px-3.5 py-2.5 text-xs text-[#CFEA9A]">
              <span className="flex items-center gap-1.5">
                <MapPin size={14} />
                Localização escolhida no mapa: {picked?.place || `${picked?.lat.toFixed(5)}, ${picked?.lng.toFixed(5)}`}
              </span>
              <Link href={assistantHref} className="inline-flex items-center gap-1 font-medium text-white hover:underline">
                Calcular rega e riscos para este ponto <ArrowUpRight size={12} />
              </Link>
            </div>
          )}

          {markers.length === 0 && (
            <p className="mt-3 text-xs leading-relaxed text-white/40">
              Ainda sem parcelas com geometria registada. Pode localizar-se e explorar o NDVI em qualquer ponto de Angola; para
              delimitar a sua parcela use{" "}
              <Link href="/farms" className="font-medium text-[#A5D66F] hover:underline">Mapa e localização</Link>.
            </p>
          )}
        </div>
      </div>

      {/* Explicação e passos */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="dash-card p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#A5D66F]/15 text-[#A5D66F]">
              <Satellite size={16} />
            </span>
            O que o NDVI mostra (e o que não mostra)
          </p>
          <div className="mt-3 space-y-2 text-xs leading-relaxed text-white/55">
            <p>
              O NDVI (Índice de Vegetação por Diferença Normalizada) compara a luz vermelha absorvida com a radiação
              infravermelha próxima reflectida pelas plantas. Valores mais altos indicam geralmente vegetação mais densa,
              verde e activa; valores mais baixos indicam solo exposto, vegetação seca ou pouco desenvolvida.
            </p>
            <p>
              Os compósitos MODIS (16 dias) e VIIRS (8 dias) têm cerca de 250 m de resolução: cada pixel mistura a parcela com a
              vegetação e o solo em redor. Servem para detectar tendências e zonas a visitar, não para medir uma planta.
            </p>
            <p className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-white/50">
              Limitações: nuvens e sombras podem reduzir a qualidade do compósito; a resolução de 250 m é demasiado grosseira para
              parcelas pequenas; áreas queimadas, colhidas e pastagens podem ter valores semelhantes. Confirme sempre no campo e use
              o assistente agronómico para decisões de rega e pulverização.
            </p>
          </div>
        </div>

        <div className="dash-card p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-400/15 text-amber-200">
              <Layers size={16} />
            </span>
            Como usar em 3 passos
          </p>
          <ol className="mt-3 space-y-3">
            <li className="flex items-start gap-3 text-xs leading-relaxed text-white/60">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#A5D66F]/15 text-[11px] font-bold text-[#D7F29A]">1</span>
              <span>
                <strong className="text-white/85">Localize a parcela.</strong> Use o GPS, a pesquisa de locais de Angola, coordenadas
                ou marque um ponto no mapa. Guarde as coordenadas ou associe a uma parcela registada.
              </span>
            </li>
            <li className="flex items-start gap-3 text-xs leading-relaxed text-white/60">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#A5D66F]/15 text-[11px] font-bold text-[#D7F29A]">2</span>
              <span>
                <strong className="text-white/85">Compare datas.</strong> Escolha MODIS (16 dias, série mais longa) ou VIIRS (8 dias,
                mais recente) e alterne entre datas para ver se o vigor está a aumentar ou a diminuir. Ajuste a opacidade para
                distinguir a imagem de satélite por baixo.
              </span>
            </li>
            <li className="flex items-start gap-3 text-xs leading-relaxed text-white/60">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#A5D66F]/15 text-[11px] font-bold text-[#D7F29A]">3</span>
              <span>
                <strong className="text-white/85">Transforme em decisão.</strong> Leve as coordenadas para o{" "}
                <Link href="/intelligence" className="text-[#A5D66F] hover:underline">Assistente agronómico</Link> para calcular a
                necessidade de rega, o risco de calor, a janela de pulverização e o risco fúngico com base na previsão real.
              </span>
            </li>
          </ol>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/intelligence"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#A5D66F]/15 px-3 py-2 text-xs font-medium text-[#D7F29A] ring-1 ring-[#A5D66F]/25 transition-colors hover:bg-[#A5D66F]/25"
            >
              Abrir assistente agronómico <ArrowUpRight size={13} />
            </Link>
            <Link
              href="/farms"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.06] px-3 py-2 text-xs text-white/75 transition-colors hover:bg-white/[0.11] hover:text-white"
            >
              Registar parcela no mapa <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>
      </div>

      {/* Registos legados opcionais */}
      <details className="dash-card group p-5">
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2">
          <span>
            <span className="block text-sm font-semibold text-white">Registos históricos e importação de clima (opcional)</span>
            <span className="mt-0.5 block text-[11px] leading-relaxed text-white/45">
              Observações NDVI/NDMI/EVI registadas manualmente (identificadas como amostra/manual) e importação NASA POWER para
              parcelas já delimitadas. Não são usadas para calcular as recomendações do assistente.
            </span>
          </span>
          <span className="rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[10px] text-white/55 group-open:hidden">
            Mostrar
          </span>
          <span className="hidden rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[10px] text-white/55 group-open:inline">
            Ocultar
          </span>
        </summary>

        <div className="mt-5 grid gap-5 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#A5D66F]/15 text-[#A5D66F]">
                  <Satellite size={16} />
                </span>
                Nova observação satélite (registo manual/amostra)
              </CardTitle>
              <CardDescription>Forneça índices ou bandas (NIR/RED/BLUE/SWIR) para cálculo real a partir dos valores introduzidos.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={createSat} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Parcela</Label>
                    <Select value={form.parcel_id} onChange={(e) => setForm({ ...form, parcel_id: e.target.value })} required>
                      <option value="">Seleccionar</option>
                      {parcels.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Data aquisição</Label>
                    <Input type="date" value={form.acquisition_date} onChange={(e) => setForm({ ...form, acquisition_date: e.target.value })} required />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Provider</Label>
                    <Input value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Nuvens (%)</Label>
                    <Input type="number" step="0.1" value={form.cloud_coverage} onChange={(e) => setForm({ ...form, cloud_coverage: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>NDVI</Label>
                    <Input type="number" step="0.001" value={form.ndvi} onChange={(e) => setForm({ ...form, ndvi: e.target.value })} placeholder="0.62" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>NDMI</Label>
                    <Input type="number" step="0.001" value={form.ndmi} onChange={(e) => setForm({ ...form, ndmi: e.target.value })} placeholder="0.28" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>EVI</Label>
                    <Input type="number" step="0.001" value={form.evi} onChange={(e) => setForm({ ...form, evi: e.target.value })} placeholder="0.45" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>NIR</Label>
                    <Input type="number" step="0.001" value={form.nir} onChange={(e) => setForm({ ...form, nir: e.target.value })} placeholder="0.52" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>RED</Label>
                    <Input type="number" step="0.001" value={form.red} onChange={(e) => setForm({ ...form, red: e.target.value })} placeholder="0.12" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>BLUE</Label>
                    <Input type="number" step="0.001" value={form.blue} onChange={(e) => setForm({ ...form, blue: e.target.value })} placeholder="0.08" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>SWIR</Label>
                    <Input type="number" step="0.001" value={form.swir} onChange={(e) => setForm({ ...form, swir: e.target.value })} placeholder="0.21" />
                  </div>
                </div>
                <Button type="submit" disabled={!form.parcel_id}>
                  Registar observação
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-400/15 text-sky-200">
                  <CloudSun size={16} />
                </span>
                Nova observação climática
              </CardTitle>
              <CardDescription>Registo manual/amostra (provider sample) ou importação real NASA POWER.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={createClimate} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Parcela</Label>
                    <Select value={cform.parcel_id} onChange={(e) => setCform({ ...cform, parcel_id: e.target.value })} required>
                      <option value="">Seleccionar</option>
                      {parcels.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Data</Label>
                    <Input type="date" value={cform.observation_date} onChange={(e) => setCform({ ...cform, observation_date: e.target.value })} required />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Temp min (°C)</Label>
                    <Input type="number" step="0.1" value={cform.temp_min_c} onChange={(e) => setCform({ ...cform, temp_min_c: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Temp max (°C)</Label>
                    <Input type="number" step="0.1" value={cform.temp_max_c} onChange={(e) => setCform({ ...cform, temp_max_c: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Precipitação (mm)</Label>
                    <Input type="number" step="0.1" value={cform.precipitation_mm} onChange={(e) => setCform({ ...cform, precipitation_mm: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Humidade (%)</Label>
                    <Input type="number" step="0.1" value={cform.humidity_pct} onChange={(e) => setCform({ ...cform, humidity_pct: e.target.value })} />
                  </div>
                </div>
                <Button type="submit" disabled={!cform.parcel_id}>
                  Registar clima
                </Button>
              </form>
              <div className="mt-4 space-y-2.5 border-t border-white/10 pt-4">
                <p className="text-xs font-medium text-white/75">Importar NASA POWER (real, por centróide da parcela)</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input type="date" aria-label="Início" value={npStart} onChange={(e) => setNpStart(e.target.value)} />
                  <Input type="date" aria-label="Fim" value={npEnd} onChange={(e) => setNpEnd(e.target.value)} />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="button" variant="secondary" disabled={npLoading || !cform.parcel_id || !npStart || !npEnd} onClick={fetchNasaPower}>
                    {npLoading ? "A importar..." : "Importar NASA POWER"}
                  </Button>
                  <p className="text-xs text-white/40">Requer geometria da parcela. Fonte: NASA POWER Daily (AG).</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="mt-5 space-y-5">
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-3">
              <div>
                <CardTitle>Observações satélite registadas</CardTitle>
                <CardDescription>Dados guardados na base de dados (manual/amostra). Não confundir com a camada NDVI oficial por cima.</CardDescription>
              </div>
              <Badge tone="green">{sat.length} registos</Badge>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="py-6 text-center text-sm text-white/45">A carregar...</p>
              ) : sat.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/12 bg-white/[0.02] px-6 py-8 text-center text-sm text-white/45">
                  Sem observações de satélite registadas.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead>
                      <tr className="border-b border-white/10 text-left text-[11px] uppercase tracking-wide text-white/40">
                        <th className="py-2.5 pr-3 font-medium">Data</th>
                        <th className="py-2.5 pr-3 font-medium">Parcela</th>
                        <th className="py-2.5 pr-3 font-medium">Provider</th>
                        <th className="py-2.5 pr-3 font-medium">NDVI</th>
                        <th className="py-2.5 pr-3 font-medium">NDMI</th>
                        <th className="py-2.5 pr-3 font-medium">EVI</th>
                        <th className="py-2.5 pr-3 font-medium">Nuvens</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sat.map((o) => (
                        <tr key={o.id} className="border-b border-white/[0.06] last:border-0">
                          <td className="whitespace-nowrap py-2.5 pr-3 text-white/65">{formatDate(o.acquisition_date)}</td>
                          <td className="py-2.5 pr-3 text-white/75">{parcelName(o.parcel_id)}</td>
                          <td className="py-2.5 pr-3"><Badge tone={o.provider === "sample" ? "gold" : "green"}>{o.provider}</Badge></td>
                          <td className="py-2.5 pr-3 font-medium text-white">{o.ndvi ?? "-"}</td>
                          <td className="py-2.5 pr-3 text-white/65">{o.ndmi ?? "-"}</td>
                          <td className="py-2.5 pr-3 text-white/65">{o.evi ?? "-"}</td>
                          <td className="py-2.5 pr-3 text-white/65">{o.cloud_coverage ?? "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-3">
              <div>
                <CardTitle>Observações climáticas registadas</CardTitle>
                <CardDescription>Dados guardados na base de dados (manual/amostra ou NASA POWER).</CardDescription>
              </div>
              <Badge tone="gold">{climate.length} registos</Badge>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="py-6 text-center text-sm text-white/45">A carregar...</p>
              ) : climate.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/12 bg-white/[0.02] px-6 py-8 text-center text-sm text-white/45">
                  Sem observações climáticas registadas.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead>
                      <tr className="border-b border-white/10 text-left text-[11px] uppercase tracking-wide text-white/40">
                        <th className="py-2.5 pr-3 font-medium">Data</th>
                        <th className="py-2.5 pr-3 font-medium">Parcela</th>
                        <th className="py-2.5 pr-3 font-medium">Min/Max °C</th>
                        <th className="py-2.5 pr-3 font-medium">Chuva mm</th>
                        <th className="py-2.5 pr-3 font-medium">Humidade %</th>
                        <th className="py-2.5 pr-3 font-medium">Provider</th>
                      </tr>
                    </thead>
                    <tbody>
                      {climate.map((o) => (
                        <tr key={o.id} className="border-b border-white/[0.06] last:border-0">
                          <td className="whitespace-nowrap py-2.5 pr-3 text-white/65">{formatDate(o.observation_date)}</td>
                          <td className="py-2.5 pr-3 text-white/75">{parcelName(o.parcel_id)}</td>
                          <td className="py-2.5 pr-3 text-white/65">{o.temp_min_c ?? "-"} / {o.temp_max_c ?? "-"}</td>
                          <td className="py-2.5 pr-3 text-white/65">{o.precipitation_mm ?? "-"}</td>
                          <td className="py-2.5 pr-3 text-white/65">{o.humidity_pct ?? "-"}</td>
                          <td className="py-2.5 pr-3"><Badge tone={o.provider === "sample" ? "gold" : "green"}>{o.provider}</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </details>
    </div>
  );
}
