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
  MapPinned,
  RefreshCw,
  Satellite,
  Sprout,
  Sun,
  ThermometerSun,
  TriangleAlert,
  Wind,
} from "lucide-react";
import { api } from "@/lib/api";
import type { Advisory, AdvisoryDay, CropCycle, Farm, Parcel } from "@/types";
import { SatelliteMapCard, type PickedLocation } from "@/components/map/satellite-map-card";
import type { MapMarker, MapPolygon } from "@/components/map/base-map";
import { useAuth } from "@/components/auth/auth-provider";
import { centroidFromGeometry, polygonFromGeometry } from "@/lib/geo";
import { CROP_OPTIONS, cropLabel, matchCropKey } from "@/lib/crops";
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

function fmtNum(v: number | null | undefined, nd = 1): string {
  if (v == null || !Number.isFinite(Number(v))) return "n/d";
  return Number(v).toLocaleString("pt-PT", { minimumFractionDigits: nd, maximumFractionDigits: nd });
}

function fmtWindowShort(start: string, end: string): string {
  const opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" };
  const s = new Date(start);
  const e = new Date(end);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return `${start} a ${end}`;
  return `${s.toLocaleString("pt-PT", opts)} a ${e.toLocaleString("pt-PT", opts)}`;
}

function dayLabel(dateStr: string, index: number): string {
  if (index === 0) return "Hoje";
  if (index === 1) return "Amanhã";
  const d = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  const s = d.toLocaleDateString("pt-PT", { weekday: "short", day: "2-digit", month: "2-digit" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Bom dia";
  if (h < 19) return "Boa tarde";
  return "Boa noite";
}

function WeatherIcon({ code, size = 22 }: { code: number | null | undefined; size?: number }) {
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

export default function DashboardPage() {
  const { user } = useAuth();
  const [farms, setFarms] = useState<Farm[]>([]);
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [cycles, setCycles] = useState<CropCycle[]>([]);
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
    const cleanedArea = area.trim().replace(",", ".");
    const areaNum = cleanedArea === "" ? null : Number(cleanedArea);
    const validArea = areaNum != null && Number.isFinite(areaNum) && areaNum > 0 ? areaNum : null;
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
          .catch(() => {});
      }
    } catch (e) {
      if (seq !== reqSeq.current) return;
      setAdvisory(null);
      setError(e instanceof Error ? e.message : "Não foi possível obter a inteligência para este local.");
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
        const [f, p, c] = await Promise.all([
          api.listFarms().catch(() => [] as Farm[]),
          api.listParcels(),
          api.listCropCycles().catch(() => [] as CropCycle[]),
        ]);
        if (!active) return;
        setFarms(f);
        setParcels(p);
        setCycles(c);
        const first = p.map((parcel) => ({ parcel, centroid: centroidFromGeometry(parcel.geometry) })).find((x) => x.centroid);
        if (first && first.centroid) {
          const seed = seedForParcel(first.parcel, first.centroid, c);
          setParcelId(first.parcel.id);
          setCrop(seed.crop);
          setAreaHa(seed.areaHa);
          setPlantingDate(seed.plantingDate);
          setLocation(seed.loc);
          await computeAdvice(seed.loc, seed.crop, seed.plantingDate, seed.areaHa);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Falha ao carregar o painel.");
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
    if (!id) return;
    const entry = parcelChoices.find((x) => x.parcel.id === id);
    if (!entry) return;
    const seed = seedForParcel(entry.parcel, entry.centroid, cycles);
    setCrop(seed.crop);
    setAreaHa(seed.areaHa);
    setPlantingDate(seed.plantingDate);
    setLocation(seed.loc);
    setPlaceName(null);
    void computeAdvice(seed.loc, seed.crop, seed.plantingDate, seed.areaHa);
  }

  function handleCropChange(next: string) {
    setCrop(next);
    if (location) void computeAdvice(location, next, plantingDate, areaHa);
  }

  function handleMapLocation(picked: PickedLocation) {
    const samePoint =
      location && Math.abs(location.lat - picked.lat) < 0.00002 && Math.abs(location.lng - picked.lng) < 0.00002;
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
      setAreaHa("");
      setPlantingDate("");
      void computeAdvice(loc, crop, "", "");
    } else {
      void computeAdvice(loc, crop, plantingDate, areaHa);
    }
  }

  function refresh() {
    if (!location) {
      setError("Escolha um local no mapa para calcular as recomendações.");
      return;
    }
    void computeAdvice(location, crop, plantingDate, areaHa);
  }

  const firstName = (user?.full_name || "Utilizador").trim().split(/\s+/)[0];
  const todayStr = new Date().toLocaleDateString("pt-PT", { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
  const parcelFarm = (parcelId: string) => farms.find((f) => f.id === parcels.find((p) => p.id === parcelId)?.farm_id)?.name;

  return (
    <div className="space-y-5 text-white">
      {/* Saudação */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A5D66F]">Inteligência agrícola</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-[30px]">
            {greeting()}, {firstName}
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-white/55">
            O que precisa de saber hoje para {cropLabel(crop).toLowerCase()}: rega, pulverização, calor e risco de doenças,
            calculado com previsão meteorológica real.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-4 py-2.5 text-xs capitalize text-white/65 backdrop-blur">
            <CalendarDays size={14} className="text-[#A5D66F]" />
            {todayStr}
          </span>
          <button
            type="button"
            onClick={refresh}
            disabled={loading || !location}
            className="inline-flex items-center gap-2 rounded-xl bg-[#9CCC65] px-4 py-2.5 text-sm font-semibold text-[#0b2616] transition-colors hover:bg-[#AED97A] disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Atualizar
          </button>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_350px]">
        {/* Coluna principal */}
        <div className="min-w-0 space-y-5">
          {/* Contexto: parcela + cultura */}
          <div className="dash-card flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-end">
              <label className="block min-w-0 flex-1 text-[11px] font-medium uppercase tracking-wide text-white/45">
                Parcela
                <select
                  value={parcelId}
                  onChange={(e) => applyParcel(e.target.value)}
                  disabled={initLoading}
                  className="mt-1.5 h-10 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3 text-sm font-normal normal-case tracking-normal text-white focus:border-[#A5D66F]/60 focus:outline-none"
                >
                  <option value="" className="bg-[#0b2417] text-white">
                    {location && !parcelId ? "Localização escolhida no mapa" : "Sem parcela (usar mapa)"}
                  </option>
                  {parcelChoices.map(({ parcel }) => (
                    <option key={parcel.id} value={parcel.id} className="bg-[#0b2417] text-white">
                      {parcel.name}
                      {parcelFarm(parcel.id) ? ` · ${parcelFarm(parcel.id)}` : ""}
                      {parcel.area_ha != null ? ` · ${fmtNum(Number(parcel.area_ha), 1)} ha` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block min-w-0 flex-1 text-[11px] font-medium uppercase tracking-wide text-white/45">
                Cultura
                <select
                  value={crop}
                  onChange={(e) => handleCropChange(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-white/12 bg-white/[0.06] px-3 text-sm font-normal normal-case tracking-normal text-white focus:border-[#A5D66F]/60 focus:outline-none"
                >
                  {CROP_OPTIONS.map((c) => (
                    <option key={c.key} value={c.key} className="bg-[#0b2417] text-white">
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="min-w-0 sm:max-w-[230px]">
              <p className="text-[11px] font-medium uppercase tracking-wide text-white/45">Local em análise</p>
              <p className="mt-1.5 flex items-center gap-1.5 truncate text-xs text-white/75">
                <MapPin size={13} className="shrink-0 text-[#A5D66F]" />
                <span className="truncate">{location ? placeName || location.label : "Escolha no mapa"}</span>
              </p>
              {location && (
                <p className="mt-0.5 font-mono text-[10px] text-white/40">
                  {fmtNum(location.lat, 5)}, {fmtNum(location.lng, 5)}
                </p>
              )}
            </div>
          </div>

          {initLoading && !advisory && (
            <div className="dash-card flex items-center gap-3 p-5 text-sm text-white/55">
              <Loader2 size={16} className="animate-spin text-[#A5D66F]" /> A preparar a visão geral com dados reais...
            </div>
          )}

          {!initLoading && !location && !advisory && (
            <div className="dash-card p-6">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#A5D66F]/15 text-[#A5D66F]">
                  <MapPinned size={22} />
                </span>
                <div className="min-w-0">
                  <p className="text-base font-semibold text-white">Comece por indicar onde está o seu terreno</p>
                  <p className="mt-1 max-w-xl text-xs leading-relaxed text-white/55">
                    Ainda não há parcelas com limites no mapa. Use o mapa ao lado para usar a sua localização (GPS), pesquisar um
                    local em Angola, introduzir coordenadas ou marcar um ponto. Assim que indicar o local, calculamos a rega, a
                    janela de pulverização e os alertas para a cultura escolhida.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link
                      href="/farms"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#9CCC65] px-3.5 py-2 text-xs font-semibold text-[#0b2616] hover:bg-[#AED97A]"
                    >
                      Registar parcela no mapa <ArrowUpRight size={13} />
                    </Link>
                    <Link
                      href="/intelligence"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.06] px-3.5 py-2 text-xs text-white/80 hover:bg-white/[0.11] hover:text-white"
                    >
                      Abrir assistente agronómico <ArrowUpRight size={13} />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}

          {loading && !advisory && location && (
            <div className="dash-card flex items-center gap-3 p-5 text-sm text-white/55">
              <Loader2 size={16} className="animate-spin text-[#A5D66F]" /> A obter previsão real para {location.label}...
            </div>
          )}

          {error && !advisory && (
            <div className="dash-card flex items-start gap-3 border-red-400/25 bg-red-500/10 p-5 text-sm text-red-100">
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-medium">Não foi possível calcular a inteligência para hoje</p>
                <p className="mt-1 text-red-100/80">{error}</p>
                <p className="mt-1.5 text-xs text-red-100/60">Nenhum valor foi inventado. Verifique a ligação ao serviço meteorológico.</p>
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

          {advisory && (
            <>
              {/* Métricas-chave */}
              <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-3">
                <MetricCard
                  icon={<WeatherIcon code={advisory.current.weather_code} size={20} />}
                  accent="sky"
                  label="Agora"
                  value={`${advisory.current.temperature_c != null ? fmtNum(advisory.current.temperature_c, 1) : "n/d"}°C`}
                  note={`${advisory.current.weather_label} · humidade ${advisory.current.humidity_pct != null ? `${fmtNum(advisory.current.humidity_pct, 0)}%` : "n/d"}`}
                />
                <MetricCard
                  icon={<Droplets size={20} />}
                  accent="blue"
                  label="Rega hoje"
                  value={`${fmtNum(advisory.today.irrigation_need_mm, 1)} mm`}
                  note={
                    advisory.today.irrigation_need_m3 != null && areaHa
                      ? `${fmtNum(advisory.today.irrigation_need_m3, 1)} m³ para ${fmtNum(Number(areaHa.replace(",", ".")), 2)} ha`
                      : `${fmtNum(advisory.today.irrigation_need_m3_ha, 1)} m³/ha · chuva ${fmtNum(advisory.today.rain_mm, 1)} mm`
                  }
                />
                <MetricCard
                  icon={<CalendarDays size={20} />}
                  accent="lime"
                  label="Rega próximos 7 dias"
                  value={`${fmtNum(advisory.week.irrigation_need_mm, 1)} mm`}
                  note={
                    advisory.week.irrigation_need_m3 != null && areaHa
                      ? `${fmtNum(advisory.week.irrigation_need_m3, 1)} m³ estimados · chuva ${fmtNum(advisory.week.rain_mm, 1)} mm`
                      : `${fmtNum(advisory.week.irrigation_need_m3_ha, 1)} m³/ha · chuva ${fmtNum(advisory.week.rain_mm, 1)} mm`
                  }
                />
                <MetricCard
                  icon={<Wind size={20} />}
                  accent="emerald"
                  label="Pulverização (48 h)"
                  value={advisory.spray_windows[0] ? `${advisory.spray_windows[0].hours} h` : "Sem janela"}
                  note={
                    advisory.spray_windows[0]
                      ? fmtWindowShort(advisory.spray_windows[0].start, advisory.spray_windows[0].end)
                      : "Vento, chuva ou temperatura fora dos limites"
                  }
                />
                <MetricCard
                  icon={<TriangleAlert size={20} />}
                  accent={advisory.disease.level === "high" ? "red" : advisory.disease.level === "moderate" ? "amber" : "lime"}
                  label="Risco fúngico (72 h)"
                  value={advisory.disease.label}
                  note={
                    advisory.disease.max_consecutive_hours > 0
                      ? `Até ${advisory.disease.max_consecutive_hours} h consecutivas favoráveis`
                      : "Sem humidade prolongada prevista"
                  }
                />
                <MetricCard
                  icon={<ThermometerSun size={20} />}
                  accent={advisory.heat.label === "Elevado" ? "red" : advisory.heat.label === "Moderado" ? "amber" : "lime"}
                  label={`Calor (${advisory.crop.label})`}
                  value={advisory.heat.label}
                  note={`${advisory.heat.days_over_threshold} dia(s) com Tmax ≥ ${fmtNum(advisory.heat.threshold_c, 0)}°C · máx. ${advisory.heat.max_tmax_c != null ? `${fmtNum(advisory.heat.max_tmax_c, 1)}°C` : "n/d"}`}
                />
              </div>

              {/* Plano + alertas */}
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="dash-card p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="flex items-center gap-2 text-sm font-semibold text-white">
                        <BrainCircuit size={16} className="text-[#A5D66F]" /> Plano de ação
                      </p>
                      <p className="mt-0.5 text-[11px] text-white/45">Prioridades para {advisory.crop.label.toLowerCase()} · {advisory.crop.stage_label} (Kc {fmtNum(advisory.crop.kc, 2)})</p>
                    </div>
                    <Link href="/intelligence" className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#A5D66F] hover:text-[#c8ea98]">
                      Assistente <ArrowUpRight size={13} />
                    </Link>
                  </div>
                  <div className="mt-3.5 space-y-2.5">
                    {advisory.actions.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-white/12 bg-white/[0.02] p-4 text-xs leading-relaxed text-white/45">
                        Sem ações prioritárias para as próximas 48 a 72 h. Mantenha a monitorização.
                      </p>
                    ) : (
                      advisory.actions.slice(0, 4).map((action, idx) => (
                        <div key={`${action.category}-${idx}`} className="flex items-start gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#A5D66F]/15 text-[11px] font-bold text-[#D7F29A]">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-white">{action.title}</p>
                            <p className="mt-0.5 text-[11px] leading-relaxed text-white/50">{action.detail}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="dash-card p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="flex items-center gap-2 text-sm font-semibold text-white">
                        <TriangleAlert size={16} className="text-amber-300" /> Alertas
                      </p>
                      <p className="mt-0.5 text-[11px] text-white/45">Gerados a partir da previsão e dos limiares da cultura</p>
                    </div>
                    <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] text-white/55">
                      {advisory.alerts.length} alerta(s)
                    </span>
                  </div>
                  <div className="mt-3.5 space-y-2">
                    {advisory.alerts.slice(0, 4).map((alert, idx) => {
                      const critical = alert.severity === "critical";
                      const warning = alert.severity === "warning";
                      return (
                        <div
                          key={idx}
                          className={cn(
                            "rounded-xl border px-3 py-2.5",
                            critical
                              ? "border-red-400/30 bg-red-500/10"
                              : warning
                              ? "border-amber-300/25 bg-amber-400/10"
                              : "border-white/[0.07] bg-white/[0.03]"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-white">{alert.title}</p>
                            <span className={cn("shrink-0 text-[10px] uppercase tracking-wide", critical ? "text-red-200" : warning ? "text-amber-200" : "text-[#CFEA9A]")}>
                              {CATEGORY_LABEL[alert.category] || alert.category}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-white/55">{alert.message}</p>
                        </div>
                      );
                    })}
                  </div>
                  {advisory.alerts.length > 4 && (
                    <Link href="/intelligence" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#A5D66F] hover:text-[#c8ea98]">
                      Ver todos os alertas e recomendações <ArrowUpRight size={12} />
                    </Link>
                  )}
                </div>
              </div>

              {/* Previsão 7 dias */}
              <div className="dash-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-2 text-sm font-semibold text-white">
                      <CloudSun size={16} className="text-[#A5D66F]" /> Próximos 7 dias
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-white/45">
                      Chuva total {fmtNum(advisory.week.rain_mm, 1)} mm · ETc {fmtNum(advisory.week.etc_mm, 1)} mm · rega estimada{" "}
                      {fmtNum(advisory.week.irrigation_need_mm, 1)} mm ({fmtNum(advisory.week.irrigation_need_m3_ha, 1)} m³/ha)
                    </p>
                  </div>
                  <Link href="/intelligence" className="inline-flex items-center gap-1 text-xs font-medium text-[#A5D66F] hover:text-[#c8ea98]">
                    Tabela completa <ArrowUpRight size={13} />
                  </Link>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
                  {advisory.week.days.map((d: AdvisoryDay, idx: number) => (
                    <div
                      key={d.date}
                      className={cn(
                        "rounded-xl border p-3 text-center",
                        idx === 0 ? "border-[#A5D66F]/35 bg-[#A5D66F]/[0.08]" : "border-white/[0.07] bg-white/[0.03]"
                      )}
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-white/50">{dayLabel(d.date, idx)}</p>
                      <span className="mt-1.5 inline-flex text-sky-200/85">
                        <WeatherIcon code={d.weather_code} size={22} />
                      </span>
                      <p className="mt-1.5 text-xs font-semibold text-white">
                        {fmtNum(d.tmax_c, 0)}° <span className="font-normal text-white/45">/ {fmtNum(d.tmin_c, 0)}°</span>
                      </p>
                      <p className="mt-1 text-[10px] text-sky-200/75">Chuva {fmtNum(d.rain_mm, 1)} mm</p>
                      <p className="mt-0.5 text-[10px] font-medium text-[#CFEA9A]">Rega {fmtNum(d.irrigation_need_mm, 1)} mm</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Nota de transparência */}
              <div className="dash-card flex flex-col gap-2 p-4 text-[11px] leading-relaxed text-white/45 sm:flex-row sm:items-center sm:justify-between">
                <span>
                  Estimativas calculadas com Open-Meteo (previsão, ET0), coeficientes FAO-56 e identificação de locais
                  OpenStreetMap/Nominatim. Não substituem observação no campo nem parecer técnico.
                </span>
                <Link href="/intelligence" className="inline-flex shrink-0 items-center gap-1 font-medium text-[#D7F29A] hover:text-white">
                  Fontes e limitações <ArrowUpRight size={12} />
                </Link>
              </div>
            </>
          )}
        </div>

        {/* Coluna lateral */}
        <div className="min-w-0 space-y-5">
          <div className="dash-card overflow-hidden">
            <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-4">
              <div>
                <p className="flex items-center gap-2 text-sm font-semibold text-white">
                  <MapPinned size={15} className="text-[#A5D66F]" /> Mapa e localização
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-white/45">
                  Use o GPS, pesquise ou marque no mapa para mudar o local analisado.
                </p>
              </div>
              <Link href="/farms" className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#A5D66F] hover:text-[#c8ea98]">
                Abrir <ArrowUpRight size={13} />
              </Link>
            </div>
            <div className="px-3 pb-3">
              <SatelliteMapCard
                markers={markers}
                polygons={polygons}
                height="h-[300px]"
                className="rounded-xl border-white/10"
                onLocationChange={handleMapLocation}
                focusLocation={location}
                hint="A minha localização, pesquisa, coordenadas ou clique no mapa."
              />
            </div>
            {parcelChoices.length === 0 && !initLoading && (
              <div className="border-t border-white/[0.07] px-5 py-3 text-[11px] leading-relaxed text-white/45">
                Sem parcelas delimitadas. Pode usar o mapa ou{" "}
                <Link href="/farms" className="text-[#A5D66F] hover:underline">registar uma parcela</Link>.
              </div>
            )}
          </div>

          <Link href="/satellite" className="dash-card group block p-5 transition-colors hover:border-[#A5D66F]/30">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-200">
                <Satellite size={20} />
              </span>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-white">
                  Vigor da vegetação (NDVI) <ArrowUpRight size={13} className="text-[#A5D66F] transition-transform group-hover:translate-x-0.5" />
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-white/50">
                  Compare compósitos oficiais MODIS (16 dias) e VIIRS (8 dias) da NASA GIBS sobre a imagem de satélite, para
                  detectar zonas com menor vigor e decidir onde inspecionar.
                </p>
                <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#D7F29A]">
                  Abrir satélite e NDVI
                </span>
              </div>
            </div>
          </Link>

          <div className="dash-card p-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-white">
              <Leaf size={15} className="text-[#A5D66F]" /> O que está a ser analisado
            </p>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-white/45">Cultura</dt>
                <dd className="font-medium text-white/80">{cropLabel(crop)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-white/45">Fase / Kc</dt>
                <dd className="text-right font-medium text-white/80">
                  {advisory ? `${advisory.crop.stage_label} · ${fmtNum(advisory.crop.kc, 2)}` : "n/d"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-white/45">Área</dt>
                <dd className="font-medium text-white/80">
                  {areaHa.trim() !== "" && Number.isFinite(Number(areaHa.replace(",", "."))) ? `${fmtNum(Number(areaHa.replace(",", ".")), 2)} ha` : "Não indicada"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-white/45">Data de plantio</dt>
                <dd className="font-medium text-white/80">
                  {plantingDate ? new Date(`${plantingDate}T12:00:00`).toLocaleDateString("pt-PT") : "Não indicada"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-white/45">Solo 0-7 cm (modelo)</dt>
                <dd className="font-medium text-white/80">
                  {advisory?.current.soil_moisture_model_pct != null ? `${fmtNum(advisory.current.soil_moisture_model_pct, 1)}%` : "n/d"}
                </dd>
              </div>
            </dl>
            <Link
              href="/intelligence"
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#A5D66F]/15 px-3 py-2.5 text-xs font-medium text-[#D7F29A] ring-1 ring-[#A5D66F]/25 transition-colors hover:bg-[#A5D66F]/25"
            >
              <Sprout size={14} /> Ajustar cultura, data de plantio e área
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

const ACCENT: Record<string, { bg: string; text: string }> = {
  sky: { bg: "bg-sky-400/15", text: "text-sky-200" },
  blue: { bg: "bg-[#38bdf8]/15", text: "text-sky-200" },
  lime: { bg: "bg-[#A5D66F]/15", text: "text-[#A5D66F]" },
  emerald: { bg: "bg-emerald-400/15", text: "text-emerald-200" },
  amber: { bg: "bg-amber-400/15", text: "text-amber-200" },
  red: { bg: "bg-red-400/15", text: "text-red-200" },
};

function MetricCard({
  icon,
  accent,
  label,
  value,
  note,
}: {
  icon: React.ReactNode;
  accent: keyof typeof ACCENT;
  label: string;
  value: string;
  note: string;
}) {
  const a = ACCENT[accent] || ACCENT.lime;
  return (
    <div className="dash-card p-4">
      <div className="flex items-center gap-2.5">
        <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", a.bg, a.text)}>{icon}</span>
        <p className="truncate text-[11px] font-medium uppercase tracking-wide text-white/45">{label}</p>
      </div>
      <p className="mt-3 text-xl font-semibold tracking-tight text-white sm:text-2xl">{value}</p>
      <p className="mt-1 text-[11px] leading-relaxed text-white/45">{note}</p>
    </div>
  );
}
