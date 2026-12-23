"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  BrainCircuit,
  CalendarDays,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  Leaf,
  Loader2,
  MapPin,
  RefreshCw,
  Sprout,
  Sun,
  ThermometerSun,
  TriangleAlert,
  Wind,
} from "lucide-react";
import { api } from "@/lib/api";
import type {
  Advisory,
  AdvisoryDay,
  AdvisorySprayWindow,
  CropCycle,
  Farm,
  Parcel,
} from "@/types";
import { SatelliteMapCard, type PickedLocation } from "@/components/map/satellite-map-card";
import type { MapMarker, MapPolygon } from "@/components/map/base-map";
import { centroidFromGeometry, polygonFromGeometry } from "@/lib/geo";
import { CROP_OPTIONS, matchCropKey } from "@/lib/crops";
import { cn } from "@/lib/utils";

type SelectedLoc = { lng: number; lat: number; label: string; place?: string | null };

type ParcelChoice = { parcel: Parcel; centroid: [number, number] };

const CATEGORY_LABEL: Record<string, string> = {
  irrigation: "Rega",
  rain: "Chuva",
  heat: "Calor",
  disease: "Doenças fúngicas",
  spray: "Pulverização",
  soil: "Solo",
  general: "Geral",
};

const SEVERITY_META: Record<string, { label: string; box: string; dot: string; icon: typeof TriangleAlert }> = {
  critical: { label: "Crítico", box: "border-red-400/30 bg-red-500/10", dot: "text-red-300", icon: TriangleAlert },
  warning: { label: "Atenção", box: "border-amber-300/30 bg-amber-400/10", dot: "text-amber-200", icon: TriangleAlert },
  info: { label: "Informação", box: "border-white/10 bg-white/[0.03]", dot: "text-[#A5D66F]", icon: BrainCircuit },
};

function fmtNum(v: number | null | undefined, nd = 1): string {
  if (v == null || !Number.isFinite(Number(v))) return "n/d";
  return Number(v).toLocaleString("pt-PT", { minimumFractionDigits: nd, maximumFractionDigits: nd });
}

function fmtDay(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("pt-PT", { weekday: "short", day: "2-digit", month: "2-digit" });
}

function fmtDateTime(value: string | null | undefined): string {
  if (!value) return "n/d";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function fmtWindow(win: AdvisorySprayWindow): string {
  return `${fmtDateTime(win.start)} a ${fmtDateTime(win.end)}`;
}

function WeatherIcon({ code, size = 30 }: { code: number | null | undefined; size?: number }) {
  if (code == null) return <CloudSun size={size} />;
  if (code === 0) return <Sun size={size} />;
  if (code <= 2) return <CloudSun size={size} />;
  if (code === 3 || code === 45 || code === 48) return <Cloud size={size} />;
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return <CloudRain size={size} />;
  if (code >= 95) return <CloudLightning size={size} />;
  return <CloudSun size={size} />;
}

function seedForParcel(parcel: Parcel, centroid: [number, number], cycles: CropCycle[]): { loc: SelectedLoc; crop: string; areaHa: string; plantingDate: string } {
  const linked = cycles.filter((c) => c.parcel_id === parcel.id);
  const cycle =
    linked.find((c) => c.status === "active") ||
    linked.find((c) => c.status === "planned") ||
    linked.find((c) => c.start_date) ||
    linked[0];
  const areaHa = parcel.area_ha != null && Number.isFinite(Number(parcel.area_ha)) ? String(Number(parcel.area_ha)) : "";
  const plantingDate = cycle?.start_date ? String(cycle.start_date).slice(0, 10) : "";
  const crop = matchCropKey(cycle?.crop_name) || "milho";
  return {
    loc: { lng: centroid[0], lat: centroid[1], label: parcel.name, place: null },
    crop,
    areaHa,
    plantingDate,
  };
}

export default function IntelligencePage() {
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [cycles, setCycles] = useState<CropCycle[]>([]);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [initLoading, setInitLoading] = useState(true);

  const [parcelId, setParcelId] = useState("");
  const [location, setLocation] = useState<SelectedLoc | null>(null);
  const [placeName, setPlaceName] = useState<string | null>(null);
  const [crop, setCrop] = useState("milho");
  const [plantingDate, setPlantingDate] = useState("");
  const [areaHa, setAreaHa] = useState("");

  const [advisory, setAdvisory] = useState<Advisory | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reqSeq = useRef(0);
  const loadedOnce = useRef(false);

  const parcelChoices = useMemo<ParcelChoice[]>(() => {
    const out: ParcelChoice[] = [];
    for (const p of parcels) {
      const c = centroidFromGeometry(p.geometry);
      if (c) out.push({ parcel: p, centroid: c });
    }
    return out;
  }, [parcels]);

  const parcelsWithoutGeometry = parcels.length - parcelChoices.length;

  const markers = useMemo<MapMarker[]>(
    () =>
      parcelChoices.map(({ parcel, centroid }) => ({
        id: parcel.id,
        lng: centroid[0],
        lat: centroid[1],
        label: parcel.name,
        sublabel: parcel.area_ha != null ? `${fmtNum(Number(parcel.area_ha), 1)} ha` : undefined,
        tone: parcel.id === parcelId ? "green" : "lime",
      })),
    [parcelChoices, parcelId]
  );

  const polygons = useMemo<MapPolygon[]>(
    () =>
      parcels
        .filter((p) => polygonFromGeometry(p.geometry))
        .map((p) => ({ id: p.id, name: p.name, geometry: p.geometry })),
    [parcels]
  );

  async function computeAdvice(loc: SelectedLoc, cropKey: string, planting: string, area: string) {
    const seq = ++reqSeq.current;
    setLoading(true);
    setError(null);
    setNotice(null);
    const cleanedArea = area.trim().replace(",", ".");
    const areaNum = cleanedArea === "" ? null : Number(cleanedArea);
    const validArea = areaNum != null && Number.isFinite(areaNum) && areaNum > 0 ? areaNum : null;
    if (cleanedArea !== "" && validArea == null) {
      setNotice("A área indicada não é válida. Os volumes de rega foram calculados apenas por hectare.");
    }
    try {
      const data = await api.getAdvisory({
        lat: loc.lat,
        lon: loc.lng,
        crop: cropKey,
        plantingDate: planting || undefined,
        areaHa: validArea,
      });
      if (seq !== reqSeq.current) return;
      setAdvisory(data);
      setPlaceName(loc.place || null);
      if (!loc.place) {
        api
          .reverseGeocode(loc.lat, loc.lng)
          .then(({ result }) => {
            if (seq !== reqSeq.current) return;
            if (result) setPlaceName(result.context || result.short_name || result.display_name);
          })
          .catch(() => {
            // O nome do local é complementar; as coordenadas continuam visíveis.
          });
      }
    } catch (e) {
      if (seq !== reqSeq.current) return;
      setAdvisory(null);
      setError(e instanceof Error ? e.message : "Não foi possível calcular as recomendações.");
    } finally {
      if (seq === reqSeq.current) setLoading(false);
    }
  }

  useEffect(() => {
    if (loadedOnce.current) return;
    loadedOnce.current = true;
    let active = true;
    (async () => {
      setInitLoading(true);
      try {
        const [p, c, f] = await Promise.all([
          api.listParcels(),
          api.listCropCycles().catch(() => [] as CropCycle[]),
          api.listFarms().catch(() => [] as Farm[]),
        ]);
        if (!active) return;
        setParcels(p);
        setCycles(c);
        setFarms(f);

        const params = new URLSearchParams(window.location.search);
        const rawLat = params.get("lat");
        const rawLon = params.get("lon");
        const qLat = rawLat != null ? Number(rawLat) : NaN;
        const qLon = rawLon != null ? Number(rawLon) : NaN;
        const validQueryLoc =
          rawLat != null &&
          rawLon != null &&
          Number.isFinite(qLat) &&
          Number.isFinite(qLon) &&
          Math.abs(qLat) <= 90 &&
          Math.abs(qLon) <= 180;
        const qCropRaw = params.get("crop");
        const qCrop = qCropRaw && CROP_OPTIONS.some((o) => o.key === qCropRaw) ? qCropRaw : null;

        const choices: ParcelChoice[] = [];
        for (const parcel of p) {
          const centroid = centroidFromGeometry(parcel.geometry);
          if (centroid) choices.push({ parcel, centroid });
        }
        const qParcel = params.get("parcel");
        const chosen =
          (qParcel ? choices.find((x) => x.parcel.id === qParcel) : null) ||
          choices.find((x) => x.parcel.id === choices[0]?.parcel.id) ||
          null;

        if (validQueryLoc) {
          const place = params.get("place");
          const loc: SelectedLoc = { lng: qLon, lat: qLat, label: place || "Localização indicada", place: place || null };
          const useCrop = qCrop || "milho";
          const useArea = params.get("area") || "";
          const usePlanting = params.get("planting_date") || "";
          setParcelId("");
          setCrop(useCrop);
          setAreaHa(useArea);
          setPlantingDate(usePlanting);
          setLocation(loc);
          await computeAdvice(loc, useCrop, usePlanting, useArea);
        } else if (chosen) {
          const seed = seedForParcel(chosen.parcel, chosen.centroid, c);
          const useCrop = qCrop || seed.crop;
          setParcelId(chosen.parcel.id);
          setCrop(useCrop);
          setAreaHa(seed.areaHa);
          setPlantingDate(seed.plantingDate);
          setLocation(seed.loc);
          await computeAdvice(seed.loc, useCrop, seed.plantingDate, seed.areaHa);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Falha ao carregar os dados iniciais.");
      } finally {
        if (active) setInitLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applyParcel(id: string) {
    setParcelId(id);
    setPlaceName(null);
    if (!id) return;
    const entry = parcelChoices.find((x) => x.parcel.id === id);
    if (!entry) return;
    const seed = seedForParcel(entry.parcel, entry.centroid, cycles);
    setCrop(seed.crop);
    setAreaHa(seed.areaHa);
    setPlantingDate(seed.plantingDate);
    setLocation(seed.loc);
    void computeAdvice(seed.loc, seed.crop, seed.plantingDate, seed.areaHa);
  }

  function handleMapLocation(picked: PickedLocation) {
    const samePoint =
      location && Math.abs(location.lat - picked.lat) < 0.00002 && Math.abs(location.lng - picked.lng) < 0.00002;
    // Se só chegou o nome do local (reverse geocode) para o mesmo ponto, actualiza o rótulo sem recalcular.
    if (samePoint) {
      if (picked.place) setPlaceName(picked.place);
      setLocation((prev) =>
        prev ? { ...prev, place: picked.place || prev.place, label: picked.place || prev.label } : prev
      );
      return;
    }

    const wasParcel = Boolean(parcelId);
    const loc: SelectedLoc = {
      lng: picked.lng,
      lat: picked.lat,
      label: picked.source === "gps" ? "A minha localização" : picked.place || "Localização escolhida",
      place: picked.place || null,
    };
    setParcelId("");
    setLocation(loc);
    setPlaceName(picked.place || null);
    if (wasParcel) {
      // Área e data de plantio vinham da parcela anterior: não faz sentido aplicá-las a outro ponto.
      setAreaHa("");
      setPlantingDate("");
      void computeAdvice(loc, crop, "", "");
    } else {
      void computeAdvice(loc, crop, plantingDate, areaHa);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!location) {
      setError("Escolha primeiro uma localização: use a sua localização, pesquise um local, marque no mapa ou seleccione uma parcela.");
      return;
    }
    void computeAdvice(location, crop, plantingDate, areaHa);
  }

  function refresh() {
    if (!location) return;
    void computeAdvice(location, crop, plantingDate, areaHa);
  }

  const locationLine = location
    ? `${fmtNum(location.lat, 5)}, ${fmtNum(location.lng, 5)}`
    : "Sem localização seleccionada";
  const parsedArea = areaHa.trim() === "" ? null : Number(areaHa.trim().replace(",", "."));
  const validAreaHa = parsedArea != null && Number.isFinite(parsedArea) && parsedArea > 0 ? parsedArea : null;

  return (
    <div className="space-y-5 text-white">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A5D66F]">Inteligência agronómica</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-[28px]">Assistente agronómico</h1>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-white/55">
            Escolha o local e a cultura. O assistente calcula a necessidade de rega, as janelas de pulverização e os riscos
            de calor e de doenças fúngicas com previsão meteorológica real (Open-Meteo) e coeficientes de cultura FAO-56.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2.5 text-xs text-white/65">
            <Leaf size={14} className="text-[#A5D66F]" /> Dados meteorológicos ao vivo
          </span>
          <button
            type="button"
            onClick={refresh}
            disabled={loading || !location}
            className="inline-flex items-center gap-2 rounded-xl bg-[#9CCC65] px-4 py-2.5 text-sm font-semibold text-[#0b2616] transition-colors hover:bg-[#AED97A] disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Recalcular
          </button>
        </div>
      </div>

      {(notice || (error && advisory)) && (
        <div className="rounded-xl border border-amber-300/25 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
          {notice || error}
        </div>
      )}

      {/* Passo 1 e 2 */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
        <div className="dash-card p-4 sm:p-5">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold text-white">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#A5D66F]/15 text-[11px] font-bold text-[#A5D66F]">1</span>
                Localização exata
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-white/45">
                GPS de alta precisão, pesquisa de locais em Angola, coordenadas ou clique no mapa. A localização é partilhada
                por todas as ferramentas.
              </p>
            </div>
            <Link href="/farms" className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#A5D66F] hover:text-[#c8ea98]">
              Mapa completo <ArrowUpRight size={13} />
            </Link>
          </div>
          <SatelliteMapCard
            markers={markers}
            polygons={polygons}
            height="h-[300px] sm:h-[330px]"
            className="rounded-xl border-white/10"
            onLocationChange={handleMapLocation}
            focusLocation={location}
            hint="Use 'A minha localização', pesquise um local, indique coordenadas ou marque o ponto no mapa."
          />
        </div>

        <form onSubmit={handleSubmit} className="dash-card flex flex-col p-4 sm:p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-white">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#A5D66F]/15 text-[11px] font-bold text-[#A5D66F]">2</span>
            Cultura e terreno
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-white/45">
            A cultura define o coeficiente (Kc), o limiar de calor e a duração das fases. A data de plantio ajusta o Kc à fase actual.
          </p>

          <div className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="intel-parcel" className="mb-1.5 block text-[11px] font-medium uppercase tracking-wide text-white/45">
                Parcela registada (opcional)
              </label>
              <select
                id="intel-parcel"
                value={parcelId}
                onChange={(e) => applyParcel(e.target.value)}
                className="h-10 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3 text-sm text-white focus:border-[#A5D66F]/60 focus:outline-none"
              >
                <option value="" className="bg-[#0b2417] text-white">
                  {location ? "Localização escolhida no mapa" : "Escolher parcela..."}
                </option>
                {parcelChoices.map(({ parcel }) => {
                  const farm = farms.find((f) => f.id === parcel.farm_id);
                  return (
                    <option key={parcel.id} value={parcel.id} className="bg-[#0b2417] text-white">
                      {parcel.name}
                      {farm ? ` · ${farm.name}` : ""}
                      {parcel.area_ha != null ? ` · ${fmtNum(Number(parcel.area_ha), 1)} ha` : ""}
                    </option>
                  );
                })}
              </select>
              {initLoading && <p className="mt-1.5 text-[11px] text-white/40">A carregar parcelas...</p>}
              {!initLoading && parcelChoices.length === 0 && (
                <p className="mt-1.5 text-[11px] leading-relaxed text-white/40">
                  Sem parcelas com limites no mapa. Use a localização acima ou{" "}
                  <Link href="/farms" className="text-[#A5D66F] hover:underline">desenhe uma parcela</Link>.
                </p>
              )}
              {!initLoading && parcelsWithoutGeometry > 0 && (
                <p className="mt-1.5 text-[11px] leading-relaxed text-white/40">
                  {parcelsWithoutGeometry} parcela(s) sem limites no mapa não podem ser localizadas automaticamente.
                </p>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="intel-crop" className="mb-1.5 block text-[11px] font-medium uppercase tracking-wide text-white/45">
                  Cultura
                </label>
                <select
                  id="intel-crop"
                  value={crop}
                  onChange={(e) => setCrop(e.target.value)}
                  className="h-10 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3 text-sm text-white focus:border-[#A5D66F]/60 focus:outline-none"
                >
                  {CROP_OPTIONS.map((c) => (
                    <option key={c.key} value={c.key} className="bg-[#0b2417] text-white">
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="intel-planting" className="mb-1.5 block text-[11px] font-medium uppercase tracking-wide text-white/45">
                  Data de plantio (opcional)
                </label>
                <input
                  id="intel-planting"
                  type="date"
                  value={plantingDate}
                  onChange={(e) => setPlantingDate(e.target.value)}
                  className="h-10 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3 text-sm text-white focus:border-[#A5D66F]/60 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="intel-area" className="mb-1.5 block text-[11px] font-medium uppercase tracking-wide text-white/45">
                  Área (ha, opcional)
                </label>
                <input
                  id="intel-area"
                  type="number"
                  min={0}
                  step="0.01"
                  inputMode="decimal"
                  value={areaHa}
                  onChange={(e) => setAreaHa(e.target.value)}
                  placeholder="Ex.: 12"
                  className="h-10 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3 text-sm text-white placeholder:text-white/30 focus:border-[#A5D66F]/60 focus:outline-none"
                />
              </div>
              <div>
                <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-white/45">Localização usada</p>
                <div className="flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 text-xs text-white/70">
                  <MapPin size={13} className="shrink-0 text-[#A5D66F]" />
                  <span className="truncate">{location ? (placeName || location.label) : "Escolha no mapa"}</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5 text-[11px] leading-relaxed text-white/50">
              <span className="font-mono text-white/70">{locationLine}</span>
              {location && placeName && location.label !== placeName ? <span> · {location.label}</span> : null}
              {!location && (
                <span className="block text-amber-200/80">
                  Sem localização: use o mapa à esquerda (GPS, pesquisa, coordenadas ou clique) ou escolha uma parcela.
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || !location}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#9CCC65] px-4 text-sm font-semibold text-[#0b2616] transition-colors hover:bg-[#AED97A] disabled:opacity-50"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : <BrainCircuit size={16} />}
              {loading ? "A calcular com dados reais..." : "Calcular recomendações"}
            </button>
            <p className="text-[10px] leading-relaxed text-white/35">
              Fontes: Open-Meteo (previsão, ET0), FAO-56 (Kc de referência), OpenStreetMap/Nominatim (locais). Os resultados
              são estimativas de apoio à decisão, não substituem observação no campo nem parecer técnico.
            </p>
          </div>
        </form>
      </div>

      {/* Resultados */}
      {initLoading && !advisory && (
        <div className="dash-card flex items-center gap-3 p-5 text-sm text-white/55">
          <Loader2 size={16} className="animate-spin text-[#A5D66F]" /> A preparar o assistente...
        </div>
      )}

      {loading && !advisory && (
        <div className="dash-card flex items-center gap-3 p-5 text-sm text-white/55">
          <Loader2 size={16} className="animate-spin text-[#A5D66F]" /> A obter previsão meteorológica e a calcular recomendações para o local...
        </div>
      )}

      {error && !advisory && (
        <div className="dash-card flex items-start gap-3 border-red-400/25 bg-red-500/10 p-5 text-sm text-red-100">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">Não foi possível calcular as recomendações</p>
            <p className="mt-1 text-red-100/80">{error}</p>
            <p className="mt-2 text-xs text-red-100/60">
              Nenhum dado foi inventado. Verifique a ligação ao serviço meteorológico e tente novamente.
            </p>
            {location && (
              <button
                type="button"
                onClick={refresh}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-white hover:bg-white/[0.1]"
              >
                <RefreshCw size={13} /> Tentar novamente
              </button>
            )}
          </div>
        </div>
      )}

      {!location && !initLoading && !advisory && (
        <div className="dash-card flex flex-col items-start gap-2 p-5 text-sm text-white/60">
          <p className="font-medium text-white">Escolha um local para começar</p>
          <p className="max-w-2xl text-xs leading-relaxed text-white/50">
            Use o mapa acima: toque em <span className="text-[#D7F29A]">A minha localização</span> para usar o GPS do dispositivo,
            pesquise uma localidade de Angola, introduza coordenadas ou active <span className="text-amber-200">Escolher no mapa</span> e
            clique no ponto exato. Se tiver parcelas registadas, seleccione uma para usar o centro e a área automaticamente.
          </p>
        </div>
      )}

      {advisory && <AdvisoryView advisory={advisory} placeName={placeName} location={location} areaHa={validAreaHa} onRefresh={refresh} loading={loading} />}
    </div>
  );
}

function AdvisoryView({
  advisory,
  placeName,
  location,
  areaHa,
  onRefresh,
  loading,
}: {
  advisory: Advisory;
  placeName: string | null;
  location: SelectedLoc | null;
  areaHa: number | null;
  onRefresh: () => void;
  loading: boolean;
}) {
  const today = advisory.today;
  const week = advisory.week;
  const current = advisory.current;
  const hasArea = areaHa != null && Number.isFinite(areaHa) && areaHa > 0;
  const areaLabel = hasArea ? `${fmtNum(areaHa, 2)} ha` : null;

  const firstSpray = advisory.spray_windows[0] || null;
  const diseaseTone =
    advisory.disease.level === "high"
      ? "text-red-300"
      : advisory.disease.level === "moderate"
      ? "text-amber-200"
      : advisory.disease.level === "low"
      ? "text-[#CFEA9A]"
      : "text-white/60";
  const heatTone =
    advisory.heat.label === "Elevado" ? "text-red-300" : advisory.heat.label === "Moderado" ? "text-amber-200" : "text-[#CFEA9A]";

  const warnings = advisory.alerts.filter((a) => a.severity === "critical" || a.severity === "warning");
  const placeLine = placeName || location?.label || advisory.location.timezone;

  const m3Header = areaLabel ? `Rega (m³ · ${areaLabel})` : "Rega (m³/ha)";

  return (
    <div className="space-y-5">
      {/* Identificação do resultado */}
      <div className="dash-card p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A5D66F]">Recomendação para o local</p>
            <h2 className="mt-1 flex flex-wrap items-center gap-2 text-xl font-semibold tracking-tight text-white">
              <MapPin size={18} className="text-[#A5D66F]" />
              <span className="truncate">{placeLine}</span>
            </h2>
            <p className="mt-1 text-xs text-white/50">
              {fmtNum(advisory.location.lat, 5)}, {fmtNum(advisory.location.lon, 5)}
              {location?.label && location.label !== placeLine ? ` · ${location.label}` : ""}
              {advisory.location.elevation_m != null ? ` · altitude do modelo ${fmtNum(advisory.location.elevation_m, 0)} m` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A5D66F]/30 bg-[#A5D66F]/12 px-3 py-1.5 text-xs font-medium text-[#D7F29A]">
              <Sprout size={13} /> {advisory.crop.label} · {advisory.crop.stage_label}
            </span>
            <span className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-white/65">
              Kc {fmtNum(advisory.crop.kc, 2)}
              {advisory.crop.days_after_planting != null ? ` · ${advisory.crop.days_after_planting} dias após plantio` : ""}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-[11px] text-white/45">
              <CalendarDays size={12} /> Gerado em {fmtDateTime(advisory.generated_at)}
            </span>
          </div>
        </div>

        {warnings.length > 0 ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-300/25 bg-amber-400/10 px-3.5 py-2.5 text-xs leading-relaxed text-amber-100">
            <TriangleAlert size={15} className="mt-0.5 shrink-0" />
            <span>
              <strong className="font-semibold">{warnings.length} alerta(s) requerem atenção:</strong>{" "}
              {warnings.map((w) => w.title).join(" · ")}. Veja o plano de ação abaixo.
            </span>
          </div>
        ) : (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#A5D66F]/20 bg-[#A5D66F]/[0.07] px-3.5 py-2.5 text-xs leading-relaxed text-[#CFEA9A]">
            <Leaf size={15} className="mt-0.5 shrink-0" />
            <span>Sem alertas críticos ou de atenção para os próximos dias. Mantenha a monitorização e confirme no campo.</span>
          </div>
        )}
      </div>

      {/* Métricas-chave */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
        <div className="dash-card flex items-start gap-3.5 p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-400/15 text-sky-200">
            <WeatherIcon code={current.weather_code} size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium uppercase tracking-wide text-white/45">Agora</p>
            <p className="mt-0.5 text-2xl font-semibold tracking-tight text-white">
              {current.temperature_c != null ? `${fmtNum(current.temperature_c, 1)}°C` : "n/d"}
            </p>
            <p className="truncate text-xs text-white/60">{current.weather_label}</p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-white/45">
              Humidade {current.humidity_pct != null ? `${fmtNum(current.humidity_pct, 0)}%` : "n/d"} · vento{" "}
              {current.wind_speed_kmh != null ? `${fmtNum(current.wind_speed_kmh, 0)} km/h` : "n/d"}
              <br />
              Solo 0-7 cm (modelo): {current.soil_moisture_model_pct != null ? `${fmtNum(current.soil_moisture_model_pct, 1)}%` : "n/d"}
            </p>
          </div>
        </div>

        <div className="dash-card flex items-start gap-3.5 p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#38bdf8]/15 text-sky-200">
            <Droplets size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium uppercase tracking-wide text-white/45">Rega hoje</p>
            <p className="mt-0.5 text-2xl font-semibold tracking-tight text-white">
              {fmtNum(today.irrigation_need_mm, 1)} <span className="text-sm font-medium text-white/55">mm</span>
            </p>
            <p className="text-xs text-white/60">
              {hasArea ? `${fmtNum(today.irrigation_need_m3, 1)} m³ na área (${areaLabel})` : `${fmtNum(today.irrigation_need_m3_ha, 1)} m³/ha`}
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-white/45">
              ETc {fmtNum(today.etc_mm, 1)} mm · chuva prevista {fmtNum(today.rain_mm, 1)} mm ({today.rain_prob_pct != null ? `${fmtNum(today.rain_prob_pct, 0)}%` : "n/d"})
            </p>
          </div>
        </div>

        <div className="dash-card flex items-start gap-3.5 p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#A5D66F]/15 text-[#A5D66F]">
            <CalendarDays size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium uppercase tracking-wide text-white/45">Próximos 7 dias</p>
            <p className="mt-0.5 text-2xl font-semibold tracking-tight text-white">
              {fmtNum(week.irrigation_need_mm, 1)} <span className="text-sm font-medium text-white/55">mm</span>
            </p>
            <p className="text-xs text-white/60">
              {hasArea ? `${fmtNum(week.irrigation_need_m3, 1)} m³ de rega estimada` : `${fmtNum(week.irrigation_need_m3_ha, 1)} m³/ha`}
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-white/45">
              Chuva prevista {fmtNum(week.rain_mm, 1)} mm · ETc {fmtNum(week.etc_mm, 1)} mm
            </p>
          </div>
        </div>

        <div className="dash-card flex items-start gap-3.5 p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-200">
            <Wind size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium uppercase tracking-wide text-white/45">Pulverização (48 h)</p>
            {firstSpray ? (
              <>
                <p className="mt-0.5 text-lg font-semibold leading-tight tracking-tight text-white">{fmtWindow(firstSpray)}</p>
                <p className="mt-0.5 text-xs text-white/60">
                  {firstSpray.hours} h · vento médio {fmtNum(firstSpray.avg_wind_kmh, 1)} km/h · rajadas até {fmtNum(firstSpray.max_gust_kmh, 1)} km/h
                </p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-white/45">
                  {fmtNum(firstSpray.avg_temp_c, 1)}°C · HR {fmtNum(firstSpray.avg_humidity_pct, 0)}% · chuva até {fmtNum(firstSpray.max_rain_prob_pct, 0)}%
                </p>
              </>
            ) : (
              <>
                <p className="mt-0.5 text-lg font-semibold text-white">Sem janela ideal</p>
                <p className="mt-1 text-[11px] leading-relaxed text-white/45">
                  Vento, chuva ou temperatura fora dos limites nas próximas {advisory.spray_hours_analyzed || 48} h analisadas. Evite pulverizar; confirme o rótulo do produto.
                </p>
              </>
            )}
          </div>
        </div>

        <div className="dash-card flex items-start gap-3.5 p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-200">
            <TriangleAlert size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium uppercase tracking-wide text-white/45">Risco fúngico (72 h)</p>
            <p className={cn("mt-0.5 text-2xl font-semibold tracking-tight", diseaseTone)}>{advisory.disease.label}</p>
            <p className="text-xs text-white/60">
              {advisory.disease.max_consecutive_hours > 0
                ? `Até ${advisory.disease.max_consecutive_hours} h consecutivas favoráveis`
                : "Sem condições prolongadas de humidade elevada"}
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-white/45">
              {advisory.disease.favorable_hours} h favoráveis no total ({(advisory.disease.hours_analyzed ?? 72)} h analisadas)
            </p>
          </div>
        </div>

        <div className="dash-card flex items-start gap-3.5 p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-400/15 text-orange-200">
            <ThermometerSun size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium uppercase tracking-wide text-white/45">Calor ({advisory.crop.label})</p>
            <p className={cn("mt-0.5 text-2xl font-semibold tracking-tight", heatTone)}>{advisory.heat.label}</p>
            <p className="text-xs text-white/60">
              {advisory.heat.days_over_threshold} dia(s) com Tmax ≥ {fmtNum(advisory.heat.threshold_c, 0)}°C
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-white/45">
              Máxima prevista {advisory.heat.max_tmax_c != null ? `${fmtNum(advisory.heat.max_tmax_c, 1)}°C` : "n/d"} nos próximos 7 dias
            </p>
          </div>
        </div>
      </div>

      {/* Plano de acção + previsão */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
        <div className="min-w-0 space-y-5">
          <div className="dash-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-white">Plano de ação</p>
                <p className="mt-0.5 text-[11px] text-white/45">O que fazer, por ordem de prioridade, para {advisory.crop.label.toLowerCase()}</p>
              </div>
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-[11px] text-white/70 hover:bg-white/[0.1] hover:text-white disabled:opacity-50"
              >
                <RefreshCw size={12} className={loading ? "animate-spin" : ""} /> Atualizar
              </button>
            </div>
            <div className="mt-4 space-y-2.5">
              {advisory.actions.length === 0 ? (
                <p className="rounded-xl border border-dashed border-white/12 bg-white/[0.02] p-4 text-xs leading-relaxed text-white/45">
                  Sem acções prioritárias para as próximas 48 a 72 h. Mantenha a monitorização.
                </p>
              ) : (
                advisory.actions.map((action, idx) => (
                  <div key={`${action.category}-${idx}`} className="flex items-start gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#A5D66F]/15 text-xs font-bold text-[#D7F29A]">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-white">{action.title}</p>
                        <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-white/50">
                          {CATEGORY_LABEL[action.category] || action.category}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-white/55">{action.detail}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Previsão diária */}
          <div className="dash-card overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-3 pt-4">
              <div>
                <p className="text-sm font-semibold text-white">Previsão diária e balanço hídrico (7 dias)</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-white/45">
                  ETc = ET0 × Kc; chuva efetiva = 80% da chuva prevista, limitada à ETc; rega = ETc menos chuva efetiva.
                  {hasArea ? ` Volumes calculados para ${areaLabel}.` : " Sem área indicada, os volumes são por hectare."}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-[11px] text-white/50">
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1">
                  Chuva 7 d: <strong className="text-white">{fmtNum(week.rain_mm, 1)} mm</strong>
                </span>
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1">
                  ETc 7 d: <strong className="text-white">{fmtNum(week.etc_mm, 1)} mm</strong>
                </span>
              </div>
            </div>
            <div className="overflow-x-auto px-5 pb-4">
              <table className="min-w-full text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-left text-[10px] uppercase tracking-wide text-white/40">
                    <th className="py-2.5 pr-3 font-medium">Dia</th>
                    <th className="py-2.5 pr-3 font-medium">Tempo</th>
                    <th className="py-2.5 pr-3 font-medium">Tmax / Tmin</th>
                    <th className="py-2.5 pr-3 font-medium">Chuva</th>
                    <th className="py-2.5 pr-3 font-medium">ET0</th>
                    <th className="py-2.5 pr-3 font-medium">Kc</th>
                    <th className="py-2.5 pr-3 font-medium">ETc</th>
                    <th className="py-2.5 pr-3 font-medium">Chuva ef.</th>
                    <th className="py-2.5 pr-3 font-medium">Rega</th>
                    <th className="py-2.5 pr-3 font-medium">{m3Header}</th>
                    <th className="py-2.5 pr-3 font-medium">Vento máx.</th>
                  </tr>
                </thead>
                <tbody>
                  {week.days.map((d, idx) => (
                    <tr key={d.date} className={cn("border-b border-white/[0.06] last:border-0", idx === 0 && "bg-[#A5D66F]/[0.06]")}>
                      <td className="whitespace-nowrap py-2.5 pr-3 font-medium text-white">
                        {fmtDay(d.date)}
                        {idx === 0 && <span className="ml-1.5 rounded-full bg-[#A5D66F]/20 px-1.5 py-0.5 text-[9px] text-[#D7F29A]">hoje</span>}
                      </td>
                      <td className="py-2.5 pr-3 text-white/60">
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          <WeatherIcon code={d.weather_code} size={14} /> {d.weather_label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap py-2.5 pr-3 text-white/65">
                        {fmtNum(d.tmax_c, 1)}° / {fmtNum(d.tmin_c, 1)}°
                      </td>
                      <td className="whitespace-nowrap py-2.5 pr-3 text-sky-200/85">
                        {fmtNum(d.rain_mm, 1)} mm
                        <span className="ml-1 text-white/35">({d.rain_prob_pct != null ? `${fmtNum(d.rain_prob_pct, 0)}%` : "n/d"})</span>
                      </td>
                      <td className="whitespace-nowrap py-2.5 pr-3 text-white/60">{fmtNum(d.et0_mm, 1)} mm</td>
                      <td className="whitespace-nowrap py-2.5 pr-3 text-white/60">{fmtNum(d.kc, 2)}</td>
                      <td className="whitespace-nowrap py-2.5 pr-3 text-white/65">{fmtNum(d.etc_mm, 1)} mm</td>
                      <td className="whitespace-nowrap py-2.5 pr-3 text-sky-200/70">{fmtNum(d.effective_rain_mm, 1)} mm</td>
                      <td className="whitespace-nowrap py-2.5 pr-3 font-semibold text-[#D7F29A]">{fmtNum(d.irrigation_need_mm, 1)} mm</td>
                      <td className="whitespace-nowrap py-2.5 pr-3 font-semibold text-white">
                        {hasArea ? `${fmtNum(d.irrigation_need_m3, 1)} m³` : `${fmtNum(d.irrigation_need_m3_ha, 1)} m³/ha`}
                      </td>
                      <td className="whitespace-nowrap py-2.5 pr-3 text-white/55">{d.wind_max_kmh != null ? `${fmtNum(d.wind_max_kmh, 0)} km/h` : "n/d"}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="text-[11px] font-semibold text-white">
                    <td className="pt-3 pr-3" colSpan={3}>Total 7 dias</td>
                    <td className="whitespace-nowrap pt-3 pr-3 text-sky-200">{fmtNum(week.rain_mm, 1)} mm</td>
                    <td className="whitespace-nowrap pt-3 pr-3 text-white/70">{fmtNum(week.et0_mm, 1)} mm</td>
                    <td className="pt-3 pr-3" />
                    <td className="whitespace-nowrap pt-3 pr-3 text-white/70">{fmtNum(week.etc_mm, 1)} mm</td>
                    <td className="whitespace-nowrap pt-3 pr-3 text-sky-200/80">{fmtNum(week.effective_rain_mm, 1)} mm</td>
                    <td className="whitespace-nowrap pt-3 pr-3 text-[#D7F29A]">{fmtNum(week.irrigation_need_mm, 1)} mm</td>
                    <td className="whitespace-nowrap pt-3 pr-3">
                      {hasArea ? `${fmtNum(week.irrigation_need_m3, 1)} m³` : `${fmtNum(week.irrigation_need_m3_ha, 1)} m³/ha`}
                    </td>
                    <td className="pt-3 pr-3" />
                  </tr>
                </tfoot>
              </table>
            </div>
            <div className="grid gap-2 border-t border-white/[0.07] px-5 py-3 text-[11px] text-white/50 sm:grid-cols-4">
              <span>Últimos 7 dias: chuva <strong className="text-white/80">{fmtNum(advisory.history.rain_mm, 1)} mm</strong></span>
              <span>ETc <strong className="text-white/80">{fmtNum(advisory.history.etc_mm, 1)} mm</strong></span>
              <span>Rega estimada <strong className="text-white/80">{fmtNum(advisory.history.irrigation_need_mm, 1)} mm</strong></span>
              <span>Graus-dia acumulados <strong className="text-white/80">{fmtNum(week.gdd, 1)}</strong></span>
            </div>
          </div>
        </div>

        {/* Coluna lateral: alertas, pulverização, doença */}
        <div className="min-w-0 space-y-5">
          <div className="dash-card p-5">
            <p className="text-sm font-semibold text-white">Alertas</p>
            <p className="mt-0.5 text-[11px] text-white/45">Gerados a partir da previsão e dos limiares da cultura</p>
            <div className="mt-3.5 space-y-2.5">
              {advisory.alerts.map((alert, idx) => {
                const meta = SEVERITY_META[alert.severity] || SEVERITY_META.info;
                const Icon = meta.icon;
                return (
                  <div key={idx} className={cn("rounded-xl border p-3", meta.box)}>
                    <div className="flex items-start gap-2.5">
                      <Icon size={15} className={cn("mt-0.5 shrink-0", meta.dot)} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-xs font-semibold text-white">{alert.title}</p>
                          <span className="rounded-full border border-white/10 bg-black/20 px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-white/50">
                            {meta.label}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-white/60">{alert.message}</p>
                        {alert.recommendation && (
                          <p className="mt-1.5 text-[11px] leading-relaxed text-white/75">
                            <span className="font-medium text-white/85">Recomendação:</span> {alert.recommendation}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="dash-card p-5">
            <p className="text-sm font-semibold text-white">Janelas de pulverização (próximas 48 h)</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-white/45">
              Critérios: vento ≤ 12 km/h, rajadas ≤ 22 km/h, probabilidade de chuva ≤ 30%, chuva &lt; 0,2 mm, temperatura 8 a 30°C e
              humidade 30 a 95%.
            </p>
            {advisory.spray_windows.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-white/12 bg-white/[0.02] p-3.5 text-xs leading-relaxed text-white/50">
                Não foram encontradas pelo menos 2 horas consecutivas dentro destes limites nas próximas 48 h. Adie a aplicação e
                confirme sempre o rótulo do produto.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {advisory.spray_windows.map((w, idx) => (
                  <div key={`${w.start}-${idx}`} className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-white">{fmtWindow(w)}</p>
                      <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-medium text-emerald-200">{w.hours} h</span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-white/50">
                      Vento médio {fmtNum(w.avg_wind_kmh, 1)} km/h (rajadas {fmtNum(w.max_gust_kmh, 1)}) · {fmtNum(w.avg_temp_c, 1)}°C · HR{" "}
                      {fmtNum(w.avg_humidity_pct, 0)}% · chuva até {fmtNum(w.max_rain_prob_pct, 0)}% (máx. {fmtNum(w.max_precip_mm, 2)} mm/h)
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="dash-card p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-white">Doenças fúngicas: indicador meteorológico</p>
              <span className={cn("rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-medium", diseaseTone)}>
                {advisory.disease.label}
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-white/60">{advisory.disease.message}</p>
            {advisory.disease.window_start && advisory.disease.window_end && (
              <p className="mt-2 text-[11px] text-white/45">
                Janela mais longa: {fmtDateTime(advisory.disease.window_start)} a {fmtDateTime(advisory.disease.window_end)}
              </p>
            )}
            <p className="mt-2 text-[11px] leading-relaxed text-white/40">
              {advisory.disease.criteria ||
                "Horas consecutivas com humidade relativa elevada ou chuva e temperatura amena."}{" "}
              Não é um diagnóstico: confirme por inspecção no campo antes de qualquer tratamento.
            </p>
          </div>
        </div>
      </div>

      {/* Fontes e limitações */}
      <div className="dash-card p-5">
        <p className="text-sm font-semibold text-white">Fontes e limitações</p>
        <div className="mt-3 grid gap-5 lg:grid-cols-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-white/40">Fontes dos dados</p>
            <ul className="mt-2 space-y-2">
              {advisory.sources.map((s) => (
                <li key={s.name} className="text-xs leading-relaxed text-white/60">
                  <a href={s.url} target="_blank" rel="noreferrer" className="font-medium text-[#D7F29A] hover:underline">
                    {s.name}
                  </a>{" "}
                  {s.detail}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-white/40">Limitações importantes</p>
            <ul className="mt-2 space-y-1.5">
              {advisory.limitations.map((l, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs leading-relaxed text-white/55">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-white/35" />
                  <span>{l}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
