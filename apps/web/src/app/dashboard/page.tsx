"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Bell,
  BrainCircuit,
  CalendarDays,
  ChevronRight,
  CloudSun,
  Droplets,
  Leaf,
  MapPinned,
  PackageCheck,
  RefreshCw,
  Ruler,
  ScanEye,
  Sprout,
  ThermometerSun,
  Tractor,
  TriangleAlert,
  Wind,
} from "lucide-react";
import { api } from "@/lib/api";
import type {
  ClimateObservation,
  CropCycle,
  Farm,
  FieldActivity,
  HarvestBatch,
  Parcel,
  PostHarvestLot,
  SatelliteObservation,
  StockItem,
  VisionAnalysis,
} from "@/types";
import { DonutChart, TrendChart } from "@/components/dashboard/charts";
import { SatelliteMapCard } from "@/components/map/satellite-map-card";
import type { MapMarker, MapPolygon } from "@/components/map/base-map";
import { useAuth } from "@/components/auth/auth-provider";
import { centroidFromGeometry, polygonFromGeometry } from "@/lib/geo";

type NotificationItem = { id: string; title: string; message: string; severity: string; is_read: boolean; created_at: string };
type IntelSummary = {
  generated_at?: string;
  metrics?: Record<string, number>;
  insights?: Array<{ severity: string; title: string; message: string; source: string }>;
  rules?: string[];
};

function toNum(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}
function fmtDate(v?: string | null) {
  if (!v) return "-";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleDateString("pt-PT", { day: "2-digit", month: "short" });
}
function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Bom dia";
  if (h < 19) return "Boa tarde";
  return "Boa noite";
}
function severityTone(sev: string) {
  if (sev === "critical") return { chip: "bg-red-500/15 text-red-200 border-red-400/25", dot: "#f87171" };
  if (sev === "warning") return { chip: "bg-amber-400/15 text-amber-100 border-amber-300/25", dot: "#fbbf24" };
  return { chip: "bg-[#A5D66F]/15 text-[#CFEA9A] border-[#A5D66F]/25", dot: "#A5D66F" };
}

const STATUS_META: Record<string, { label: string; color: string }> = {
  planned: { label: "Planeado", color: "#D4A84B" },
  active: { label: "Activo", color: "#A5D66F" },
  completed: { label: "Concluído", color: "#5FAF72" },
  harvested: { label: "Colhido", color: "#5FAF72" },
  closed: { label: "Encerrado", color: "#94a3b8" },
  cancelled: { label: "Cancelado", color: "#94a3b8" },
};

const TASK_ICON: Record<string, any> = {
  planting: Sprout,
  irrigation: Droplets,
  fertilization: Leaf,
  pest_control: TriangleAlert,
  harvest: Tractor,
  general: CalendarDays,
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [cycles, setCycles] = useState<CropCycle[]>([]);
  const [harvests, setHarvests] = useState<HarvestBatch[]>([]);
  const [lots, setLots] = useState<PostHarvestLot[]>([]);
  const [stock, setStock] = useState<StockItem[]>([]);
  const [sat, setSat] = useState<SatelliteObservation[]>([]);
  const [climate, setClimate] = useState<ClimateObservation[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [intel, setIntel] = useState<IntelSummary | null>(null);
  const [activities, setActivities] = useState<FieldActivity[]>([]);
  const [analyses, setAnalyses] = useState<VisionAnalysis[]>([]);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [f, p, c, h, l, s, so, co, n, i, a, v] = await Promise.all([
        api.listFarms(),
        api.listParcels(),
        api.listCropCycles(),
        api.listHarvestBatches(),
        api.listPostHarvestLots(),
        api.listStockItems(),
        api.listSatelliteObservations(),
        api.listClimateObservations(),
        api.listNotifications().catch(() => []),
        api.intelligenceSummary().catch(() => null),
        api.listFieldActivities().catch(() => []),
        api.listVisionAnalyses().catch(() => []),
      ]);
      setFarms(f);
      setParcels(p);
      setCycles(c);
      setHarvests(h);
      setLots(l);
      setStock(s);
      setSat(so);
      setClimate(co);
      setNotifications(Array.isArray(n) ? n : []);
      setIntel(i as IntelSummary | null);
      setActivities(a);
      setAnalyses(v);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao carregar o painel.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const firstName = (user?.full_name || "Utilizador").trim().split(/\s+/)[0];

  const latestSatByParcel = useMemo(() => {
    const map = new Map<string, SatelliteObservation>();
    for (const o of sat) {
      const prev = map.get(o.parcel_id);
      if (!prev || new Date(o.acquisition_date || o.created_at).getTime() > new Date(prev.acquisition_date || prev.created_at).getTime()) {
        map.set(o.parcel_id, o);
      }
    }
    return map;
  }, [sat]);

  const ndviValues = Array.from(latestSatByParcel.values())
    .map((o) => (o.ndvi == null ? null : toNum(o.ndvi)))
    .filter((v): v is number => v != null && Number.isFinite(v));
  const avgNdvi = ndviValues.length ? ndviValues.reduce((a, b) => a + b, 0) / ndviValues.length : null;
  const healthPct = avgNdvi == null ? null : Math.max(0, Math.min(100, Math.round(avgNdvi * 100)));

  const activeCycles = cycles.filter((c) => c.status === "active");
  const plannedCycles = cycles.filter((c) => c.status === "planned");
  const completedCycles = cycles.filter((c) => c.status === "completed" || c.status === "harvested");
  const totalHarvestQty = harvests.reduce((acc, h) => acc + toNum(h.quantity), 0);
  const harvestUnit = harvests.find((h) => h.unit)?.unit || "kg";
  const unread = notifications.filter((n) => !n.is_read).length;

  const totalAreaHa = useMemo(() => {
    const fromParcels = parcels.reduce((acc, p) => acc + toNum(p.area_ha), 0);
    if (fromParcels > 0) return fromParcels;
    return farms.reduce((acc, f) => acc + toNum(f.area_ha), 0);
  }, [parcels, farms]);

  const ndviTrend = useMemo(() => {
    const sorted = [...sat]
      .filter((o) => o.ndvi != null)
      .sort((a, b) => new Date(a.acquisition_date || a.created_at).getTime() - new Date(b.acquisition_date || b.created_at).getTime())
      .slice(-8);
    return sorted.map((o) => ({ label: fmtDate(o.acquisition_date || o.created_at), value: toNum(o.ndvi) }));
  }, [sat]);

  const harvestTrend = useMemo(() => {
    const sorted = [...harvests]
      .sort((a, b) => new Date(a.harvest_date || a.created_at).getTime() - new Date(b.harvest_date || b.created_at).getTime())
      .slice(-8);
    return sorted.map((h, idx) => ({ label: fmtDate(h.harvest_date || h.created_at) || "L" + (idx + 1), value: toNum(h.quantity) }));
  }, [harvests]);

  const cropSegments = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of cycles) {
      const name = c.crop_name || "Outra";
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    const palette = ["#A5D66F", "#5FAF72", "#D4A84B", "#7DD3A7", "#93C5A0", "#E7C96A"];
    return Array.from(counts.entries()).slice(0, 6).map(([label, value], i) => ({ label, value, color: palette[i % palette.length] }));
  }, [cycles]);

  const statusSegments = [
    { label: "Activos", value: activeCycles.length, color: "#A5D66F" },
    { label: "Planeados", value: plannedCycles.length, color: "#D4A84B" },
    { label: "Concluídos", value: completedCycles.length, color: "#5FAF72" },
  ].filter((s) => s.value > 0);

  const hasNdvi = ndviValues.length > 0;
  const healthSegments = useMemo(() => {
    if (!hasNdvi) return [];
    let good = 0;
    let warn = 0;
    let bad = 0;
    for (const v of ndviValues) {
      if (v >= 0.55) good += 1;
      else if (v >= 0.35) warn += 1;
      else bad += 1;
    }
    return [
      { label: "Saudável", value: good, color: "#A5D66F" },
      { label: "Atenção", value: warn, color: "#D4A84B" },
      { label: "Crítico", value: bad, color: "#f87171" },
    ].filter((s) => s.value > 0);
  }, [hasNdvi, ndviValues]);

  const donutSegments = hasNdvi ? healthSegments : statusSegments;
  const healthLabel = healthPct == null ? null : healthPct >= 65 ? "Bom" : healthPct >= 40 ? "Razoável" : "Fraco";

  const mapMarkers = useMemo<MapMarker[]>(() => {
    const out: MapMarker[] = [];
    for (const p of parcels) {
      const c = centroidFromGeometry(p.geometry);
      if (!c) continue;
      const obs = latestSatByParcel.get(p.id);
      const ndvi = obs?.ndvi == null ? null : toNum(obs.ndvi);
      const tone: MapMarker["tone"] = ndvi == null ? "lime" : ndvi >= 0.55 ? "green" : ndvi >= 0.35 ? "gold" : "red";
      const sub = [p.area_ha ? `${toNum(p.area_ha).toLocaleString("pt-PT")} ha` : null, ndvi != null ? `NDVI ${ndvi.toFixed(2)}` : null]
        .filter(Boolean)
        .join(" · ");
      out.push({ id: p.id, lng: c[0], lat: c[1], label: p.name, sublabel: sub || undefined, tone });
    }
    return out;
  }, [parcels, latestSatByParcel]);

  const mapPolygons = useMemo<MapPolygon[]>(
    () => parcels.filter((p) => polygonFromGeometry(p.geometry)).map((p) => ({ id: p.id, name: p.name, geometry: p.geometry })),
    [parcels]
  );

  const latestClimate = useMemo(
    () => [...climate].sort((a, b) => new Date(b.observation_date || b.created_at).getTime() - new Date(a.observation_date || a.created_at).getTime())[0] || null,
    [climate]
  );

  const upcomingTasks = useMemo(() => {
    return activities
      .filter((a) => a.status !== "done" && a.status !== "cancelled")
      .sort((a, b) => String(a.scheduled_date || "9999").localeCompare(String(b.scheduled_date || "9999")))
      .slice(0, 4);
  }, [activities]);

  const insights = (intel?.insights || []).filter((i) => i.severity !== "info").slice(0, 3);
  const parcelName = (id: string) => parcels.find((p) => p.id === id)?.name || "-";

  return (
    <div className="space-y-5 text-white">
      {/* Saudação */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-[30px]">
            {greeting()}, {firstName} <span aria-hidden>👋</span>
          </h2>
          <p className="mt-1 text-sm text-white/55">Veja o que está a acontecer na sua exploração hoje.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-4 py-2.5 text-sm text-white/70 backdrop-blur">
            <CalendarDays size={15} className="text-[#A5D66F]" />
            {new Date().toLocaleDateString("pt-PT", { day: "2-digit", month: "long", year: "numeric" })}
          </span>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-2 rounded-xl bg-[#9CCC65] px-4 py-2.5 text-sm font-semibold text-[#0b2616] transition-colors hover:bg-[#AED97A]"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Atualizar
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-sm text-red-100">{error}</div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_336px]">
        {/* Coluna principal */}
        <div className="min-w-0 space-y-5">
          {/* KPIs */}
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <Kpi
              icon={MapPinned}
              label="Explorações"
              value={String(farms.length)}
              note={`${parcels.length} parcela(s) registada(s)`}
              accent="#A5D66F"
            />
            <Kpi
              icon={Ruler}
              label="Área total"
              value={totalAreaHa > 0 ? `${totalAreaHa.toLocaleString("pt-PT", { maximumFractionDigits: 1 })} ha` : "-"}
              note={totalAreaHa > 0 ? "Somatório das áreas registadas" : "Sem áreas registadas"}
              accent="#7DD3A7"
            />
            <Kpi
              icon={Sprout}
              label="Culturas em curso"
              value={String(activeCycles.length)}
              note={`${cycles.length} ciclo(s) no total`}
              accent="#D4A84B"
            />
            <Kpi
              icon={Activity}
              label="Saúde do campo"
              value={healthPct != null ? `${healthPct}/100` : "-"}
              note={avgNdvi != null ? `NDVI médio ${avgNdvi.toFixed(2)}` : "Sem observações satélite"}
              accent="#93C5FD"
            />
          </div>

          {/* Saúde + Mapa */}
          <div className="grid gap-5 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
            <div className="dash-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">Saúde do campo</p>
                  <p className="mt-0.5 text-[11px] text-white/45">
                    {hasNdvi ? "Distribuição por NDVI mais recente" : cropSegments.length ? "Estado dos ciclos de cultura" : "Sem dados de satélite"}
                  </p>
                </div>
                <span className="rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[10px] text-white/55">NDVI</span>
              </div>
              <div className="mt-5 flex items-center gap-5">
                <DonutChart
                  segments={
                    donutSegments.length
                      ? donutSegments
                      : [{ label: "Sem dados", value: 1, color: "rgba(255,255,255,0.10)" }]
                  }
                  centerValue={healthPct != null ? String(healthPct) : String(activeCycles.length + plannedCycles.length + completedCycles.length)}
                  centerLabel={healthPct != null ? (healthLabel || "Saúde") : "Ciclos"}
                  size={136}
                  thickness={14}
                  trackColor="rgba(255,255,255,0.07)"
                />
                <div className="min-w-0 flex-1 space-y-2.5">
                  {donutSegments.length === 0 ? (
                    <p className="text-xs leading-relaxed text-white/45">Sem dados suficientes. Registe observações de satélite ou ciclos de cultura.</p>
                  ) : (
                    donutSegments.map((s) => (
                      <div key={s.label} className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex items-center gap-2 text-white/65">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
                          {s.label}
                        </span>
                        <span className="font-semibold text-white">
                          {cycles.length > 0 || hasNdvi ? s.value : s.value}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
              <Link href="/satellite" className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#A5D66F] hover:text-[#c8ea98]">
                Monitorização por satélite <ArrowUpRight size={13} />
              </Link>
            </div>

            <div className="dash-card overflow-hidden">
              <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-4">
                <div>
                  <p className="text-sm font-semibold text-white">Mapa das explorações</p>
                  <p className="mt-0.5 text-[11px] text-white/45">Imagem de satélite real · parcelas, explorações e zonas verdes de Angola</p>
                </div>
                <Link href="/farms" className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#A5D66F] hover:text-[#c8ea98]">
                  Ver mapa <ArrowUpRight size={13} />
                </Link>
              </div>
              <div className="px-3 pb-3">
                <SatelliteMapCard
                  markers={mapMarkers}
                  polygons={mapPolygons}
                  height="h-[300px] sm:h-[318px]"
                  className="rounded-xl border-white/10"
                />
              </div>
            </div>
          </div>

          {/* Tarefas + Tendência */}
          <div className="grid gap-5 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
            <div className="dash-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">Próximas actividades</p>
                  <p className="mt-0.5 text-[11px] text-white/45">Planeamento real das suas parcelas</p>
                </div>
                <Link href="/farms" className="inline-flex items-center gap-1 text-xs font-medium text-[#A5D66F] hover:text-[#c8ea98]">
                  Ver todas <ChevronRight size={13} />
                </Link>
              </div>
              <div className="mt-4 space-y-2.5">
                {loading && activities.length === 0 ? (
                  <p className="text-xs text-white/45">A carregar...</p>
                ) : upcomingTasks.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/12 bg-white/[0.02] p-4 text-xs leading-relaxed text-white/45">
                    Sem actividades planeadas. Registe irrigação, fertilização ou colheita em{" "}
                    <Link href="/farms" className="text-[#A5D66F] hover:underline">Explorações</Link>.
                  </div>
                ) : (
                  upcomingTasks.map((a) => {
                    const Icon = TASK_ICON[a.activity_type] || CalendarDays;
                    return (
                      <div key={a.id} className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#A5D66F]/12 text-[#A5D66F]">
                          <Icon size={16} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-white/90">{a.title}</p>
                          <p className="truncate text-[11px] text-white/40">
                            {parcelName(a.parcel_id)} · {a.scheduled_date ? fmtDate(a.scheduled_date) : "Sem data"}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-medium text-amber-200">Planeada</span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="dash-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">Análise de produção</p>
                  <p className="mt-0.5 text-[11px] text-white/45">
                    {ndviTrend.length > 0 ? "Evolução real do NDVI (observações satélite)" : harvestTrend.length > 0 ? "Evolução real das quantidades colhidas" : "Sem dados suficientes para gráfico"}
                  </p>
                </div>
                <span className="rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[10px] text-white/55">
                  {ndviTrend.length > 0 ? "NDVI" : "Colheita"}
                </span>
              </div>
              <div className="mt-3">
                {ndviTrend.length > 0 ? (
                  <TrendChart points={ndviTrend} color="#A5D66F" />
                ) : harvestTrend.length > 0 ? (
                  <TrendChart points={harvestTrend} unit={` ${harvestUnit}`} color="#D4A84B" integerTicks />
                ) : (
                  <div className="flex h-[190px] flex-col items-center justify-center rounded-xl border border-dashed border-white/12 bg-white/[0.02] px-6 text-center">
                    <Activity size={22} className="text-white/25" />
                    <p className="mt-3 max-w-sm text-xs leading-relaxed text-white/45">
                      Registe observações de satélite ou colheitas para ver a evolução aqui.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Coluna lateral */}
        <div className="min-w-0 space-y-5">
          {/* Clima */}
          <div className="dash-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-white">Clima</p>
                <p className="mt-0.5 text-[11px] text-white/45">
                  {latestClimate ? `Último registo · ${fmtDate(latestClimate.observation_date || latestClimate.created_at)}` : "Sem registos climáticos"}
                </p>
              </div>
              <Link href="/satellite" className="text-[11px] font-medium text-[#A5D66F] hover:text-[#c8ea98]">Registar</Link>
            </div>

            {latestClimate ? (
              <>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-3xl font-semibold tracking-tight text-white">
                      {latestClimate.temp_max_c != null ? `${toNum(latestClimate.temp_max_c).toFixed(0)}°C` : latestClimate.temp_min_c != null ? `${toNum(latestClimate.temp_min_c).toFixed(0)}°C` : "-"}
                    </p>
                    <p className="mt-0.5 text-xs text-white/55">
                      {latestClimate.temp_max_c != null ? "Temp. máxima" : "Temp. mínima"}
                      {latestClimate.temp_min_c != null && latestClimate.temp_max_c != null ? ` · mín. ${toNum(latestClimate.temp_min_c).toFixed(0)}°C` : ""}
                    </p>
                  </div>
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400/25 to-[#A5D66F]/15 text-sky-200 ring-1 ring-white/10">
                    <CloudSun size={28} />
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  <MiniStat icon={Droplets} label="Humidade" value={latestClimate.humidity_pct != null ? `${toNum(latestClimate.humidity_pct).toFixed(0)}%` : "-"} />
                  <MiniStat icon={Wind} label="Vento" value={latestClimate.wind_speed_ms != null ? `${toNum(latestClimate.wind_speed_ms).toFixed(1)} m/s` : "-"} />
                  <MiniStat icon={ThermometerSun} label="Chuva" value={latestClimate.precipitation_mm != null ? `${toNum(latestClimate.precipitation_mm).toFixed(1)} mm` : "-"} />
                </div>
              </>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-white/12 bg-white/[0.02] p-4 text-xs leading-relaxed text-white/45">
                Ainda sem dados climáticos. Registe uma observação ou importe dados NASA POWER na página de monitorização.
              </div>
            )}
          </div>

          {/* Resumo operacional */}
          <div className="dash-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-white">Resumo operacional</p>
                <p className="mt-0.5 text-[11px] text-white/45">Indicadores reais da operação</p>
              </div>
              <Link href="/harvest" className="text-[11px] font-medium text-[#A5D66F] hover:text-[#c8ea98]">Ver tudo</Link>
            </div>
            <div className="mt-4 space-y-2.5">
              <SummaryRow
                icon={Tractor}
                label="Colheita registada"
                value={totalHarvestQty > 0 ? `${totalHarvestQty.toLocaleString("pt-PT")} ${harvestUnit}` : "0"}
                hint={`${harvests.length} lote(s)`}
              />
              <SummaryRow icon={PackageCheck} label="Pós-colheita" value={String(lots.length)} hint="lote(s)" />
              <SummaryRow icon={PackageCheck} label="Stock disponível" value={String(stock.length)} hint="item(ns)" />
              <SummaryRow icon={ScanEye} label="Análises de visão" value={String(analyses.length)} hint="análise(s)" />
            </div>
          </div>

          {/* Distribuição de culturas */}
          <div className="dash-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-white">Distribuição de culturas</p>
                <p className="mt-0.5 text-[11px] text-white/45">Ciclos de cultura registados</p>
              </div>
              <Link href="/farms" className="text-[11px] font-medium text-[#A5D66F] hover:text-[#c8ea98]">Detalhes</Link>
            </div>
            {cropSegments.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-white/12 bg-white/[0.02] p-4 text-xs leading-relaxed text-white/45">
                Sem ciclos de cultura registados. Crie o primeiro em{" "}
                <Link href="/farms" className="text-[#A5D66F] hover:underline">Explorações</Link>.
              </div>
            ) : (
              <div className="mt-4 flex items-center gap-4">
                <DonutChart
                  segments={cropSegments}
                  centerValue={String(cycles.length)}
                  centerLabel="Ciclos"
                  size={118}
                  thickness={12}
                  trackColor="rgba(255,255,255,0.07)"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  {cropSegments.map((s) => (
                    <div key={s.label} className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex min-w-0 items-center gap-2 text-white/65">
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                        <span className="truncate">{s.label}</span>
                      </span>
                      <span className="shrink-0 font-medium text-white">{s.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Alertas */}
          {insights.length > 0 && (
            <div className="dash-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">Alertas</p>
                  <p className="mt-0.5 text-[11px] text-white/45">{unread} notificação(ões) por ler</p>
                </div>
                <Link href="/intelligence" className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A5D66F] hover:text-[#c8ea98]">
                  Centro <ArrowUpRight size={12} />
                </Link>
              </div>
              <div className="mt-3 space-y-2">
                {insights.map((ins, idx) => {
                  const t = severityTone(ins.severity);
                  return (
                    <div key={idx} className="flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `${t.dot}22`, color: t.dot }}>
                        {ins.severity === "critical" || ins.severity === "warning" ? <TriangleAlert size={13} /> : <BrainCircuit size={13} />}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-white/90">{ins.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-white/45">{ins.message}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {insights.length === 0 && (
            <div className="dash-card flex items-center gap-3 p-4 text-xs text-white/50">
              <Bell size={15} className="shrink-0 text-[#A5D66F]" />
              <span>Sem alertas críticos no momento.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, note, accent }: { icon: any; label: string; value: string; note: string; accent: string }) {
  return (
    <div className="dash-card p-4 sm:p-5">
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `${accent}1f`, color: accent }}>
          <Icon size={16} />
        </span>
        <p className="truncate text-[12px] text-white/60">{label}</p>
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-[28px]">{value}</p>
      <p className="mt-1 text-[11px] leading-relaxed text-white/40">{note}</p>
    </div>
  );
}

function MiniStat({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-2.5 text-center">
      <Icon size={14} className="mx-auto text-[#A5D66F]" />
      <p className="mt-1.5 text-xs font-semibold text-white">{value}</p>
      <p className="text-[10px] text-white/40">{label}</p>
    </div>
  );
}

function SummaryRow({ icon: Icon, label, value, hint }: { icon: any; label: string; value: string; hint: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#A5D66F]/12 text-[#A5D66F]">
        <Icon size={15} />
      </span>
      <span className="min-w-0 flex-1 truncate text-xs text-white/65">{label}</span>
      <span className="shrink-0 text-right">
        <span className="block text-sm font-semibold text-white">{value}</span>
        <span className="block text-[10px] text-white/35">{hint}</span>
      </span>
    </div>
  );
}
