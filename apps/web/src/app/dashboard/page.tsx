"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bell,
  BrainCircuit,
  CloudSun,
  Droplets,
  Leaf,
  MapPinned,
  RefreshCw,
  Satellite,
  Sprout,
  ThermometerSun,
  Tractor,
  TriangleAlert,
  Wind,
  ChevronRight,
} from "lucide-react";
import { api } from "@/lib/api";
import type {
  ClimateObservation,
  CropCycle,
  Farm,
  HarvestBatch,
  Parcel,
  PostHarvestLot,
  SatelliteObservation,
  StockItem,
} from "@/types";
import { DonutChart, TrendChart } from "@/components/dashboard/charts";
import { BaseMap } from "@/components/map/base-map";
import { useAuth } from "@/components/auth/auth-provider";

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  severity: string;
  is_read: boolean;
  created_at: string;
};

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

function fmtDateTime(v?: string | null) {
  if (!v) return "-";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleString("pt-PT", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Bom dia";
  if (h < 19) return "Boa tarde";
  return "Boa noite";
}

function severityTone(sev: string) {
  if (sev === "critical") return { pill: "bg-red-500/15 text-red-200 border-red-400/20", dot: "#f87171" };
  if (sev === "warning") return { pill: "bg-amber-500/15 text-amber-100 border-amber-400/20", dot: "#fbbf24" };
  return { pill: "bg-emerald-500/15 text-emerald-100 border-emerald-400/20", dot: "#86efac" };
}

const STATUS_META: Record<string, { label: string; color: string; bar: string }> = {
  planned: { label: "Planeado", color: "#D4A84B", bar: "bg-[#D4A84B]" },
  active: { label: "Activo", color: "#A5D66F", bar: "bg-[#A5D66F]" },
  completed: { label: "Concluído", color: "#5FAF72", bar: "bg-[#5FAF72]" },
  harvested: { label: "Colhido", color: "#5FAF72", bar: "bg-[#5FAF72]" },
  cancelled: { label: "Cancelado", color: "#94a3b8", bar: "bg-slate-400" },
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

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [f, p, c, h, l, s, so, co, n, i] = await Promise.all([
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
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao carregar o painel.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const farmName = (id: string) => farms.find((f) => f.id === id)?.name || "-";
  const parcelName = (id: string) => parcels.find((p) => p.id === id)?.name || "-";

  const activeCycles = cycles.filter((c) => c.status === "active").length;
  const plannedCycles = cycles.filter((c) => c.status === "planned").length;
  const completedCycles = cycles.filter((c) => c.status === "completed" || c.status === "harvested").length;
  const totalHarvestQty = harvests.reduce((acc, h) => acc + toNum(h.quantity), 0);
  const harvestUnit = harvests.find((h) => h.unit)?.unit || "kg";
  const unread = notifications.filter((n) => !n.is_read).length;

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
    .map((o) => (typeof o.ndvi === "number" ? o.ndvi : o.ndvi == null ? null : Number(o.ndvi)))
    .filter((v): v is number => v != null && Number.isFinite(v));
  const avgNdvi = ndviValues.length ? ndviValues.reduce((a, b) => a + b, 0) / ndviValues.length : null;
  const healthPct = avgNdvi == null ? null : Math.max(0, Math.min(100, Math.round(avgNdvi * 100)));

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
    return sorted.map((h, idx) => ({
      label: fmtDate(h.harvest_date || h.created_at) || ("L" + (idx + 1)),
      value: toNum(h.quantity),
    }));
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
    { label: "Activos", value: activeCycles, color: "#A5D66F" },
    { label: "Planeados", value: plannedCycles, color: "#D4A84B" },
    { label: "Concluídos", value: completedCycles, color: "#5FAF72" },
  ].filter((s) => s.value > 0);

  const mapMarkers = useMemo(() => {
    const markers: Array<{ id: string; lng: number; lat: number; label: string }> = [];
    for (const p of parcels) {
      const g: any = p.geometry;
      const coords = g?.type === "Polygon" ? g.coordinates?.[0] : g?.type === "Point" ? [g.coordinates] : null;
      if (!coords || !Array.isArray(coords) || coords.length === 0) continue;
      let lng = 0; let lat = 0; let n = 0;
      for (const c of coords) {
        if (Array.isArray(c) && typeof c[0] === "number" && typeof c[1] === "number") { lng += c[0]; lat += c[1]; n++; }
      }
      if (n === 0 && g?.type === "Point" && typeof g.coordinates?.[0] === "number") {
        markers.push({ id: p.id, lng: g.coordinates[0], lat: g.coordinates[1], label: p.name });
      } else if (n > 0) {
        markers.push({ id: p.id, lng: lng / n, lat: lat / n, label: p.name });
      }
    }
    return markers;
  }, [parcels]);
  const mapCenter = useMemo(() => {
    if (mapMarkers.length === 0) return [17.5, -12.5] as [number, number];
    const lng = mapMarkers.reduce((a, m) => a + m.lng, 0) / mapMarkers.length;
    const lat = mapMarkers.reduce((a, m) => a + m.lat, 0) / mapMarkers.length;
    return [lng, lat] as [number, number];
  }, [mapMarkers]);

  const parcelRows = useMemo(() => {
    return parcels.slice(0, 6).map((p) => {
      const obs = latestSatByParcel.get(p.id);
      const ndvi = obs?.ndvi == null ? null : toNum(obs.ndvi);
      const status = ndvi == null ? "Sem dados" : ndvi >= 0.55 ? "Saudável" : ndvi >= 0.35 ? "Atenção" : "Crítico";
      const tone = ndvi == null ? "text-white/45" : ndvi >= 0.55 ? "text-[#A5D66F]" : ndvi >= 0.35 ? "text-amber-300" : "text-red-300";
      return { ...p, farm: farmName(p.farm_id), ndvi, status, tone };
    });
  }, [parcels, latestSatByParcel, farms]);

  const latestClimate = [...climate].sort((a, b) => new Date(b.observation_date || b.created_at).getTime() - new Date(a.observation_date || a.created_at).getTime())[0] || null;
  const insights = (intel?.insights || []).slice(0, 3);
  const firstName = (user?.full_name || "Utilizador").trim().split(/\s+/)[0];

  return (
    <div className="space-y-6 text-white">
      {/* Greeting */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-sm text-[#A5D66F]">Painel operacional</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            {greeting()}, {firstName}
          </h2>
          <p className="mt-1 text-sm text-white/50">
            Acompanhe o estado real das suas explorações, culturas e operações.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white/70">
            {new Date().toLocaleDateString("pt-PT", { day: "2-digit", month: "long", year: "numeric" })}
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-2 rounded-xl bg-[#9CCC65] px-4 py-2.5 text-sm font-semibold text-[#0b2616] hover:bg-[#AED97A] transition-colors"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Atualizar
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-sm text-red-100">{error}</div>
      )}

      {/* KPI cards */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={Satellite}
          label="Saúde média (NDVI)"
          value={avgNdvi == null ? "-" : avgNdvi.toFixed(2)}
          note={avgNdvi == null ? "Sem observações satélite" : "Baseado na última observação por parcela"}
          accent="#A5D66F"
          extra={healthPct != null ? <MiniGauge pct={healthPct} color="#A5D66F" /> : undefined}
        />
        <KpiCard
          icon={Sprout}
          label="Ciclos activos"
          value={String(activeCycles)}
          note={`${cycles.length} ciclos no total`}
          accent="#7DD3A7"
          extra={<MiniBars values={[plannedCycles, activeCycles, completedCycles]} colors={["#D4A84B", "#A5D66F", "#5FAF72"]} />}
        />
        <KpiCard
          icon={Tractor}
          label="Produção colhida"
          value={totalHarvestQty > 0 ? `${totalHarvestQty.toLocaleString("pt-PT")}` : "-"}
          note={totalHarvestQty > 0 ? `${harvestUnit} registados (${harvests.length} lotes)` : "Sem registos de colheita"}
          accent="#D4A84B"
          extra={<div className="text-right"><span className="text-[11px] text-white/40">lotes</span><div className="text-lg font-semibold text-white/90">{harvests.length}</div></div>}
        />
        <KpiCard
          icon={MapPinned}
          label="Explorações"
          value={String(farms.length)}
          note={`${parcels.length} parcelas registadas`}
          accent="#93C5FD"
          extra={<div className="text-right"><span className="text-[11px] text-white/40">parcelas</span><div className="text-lg font-semibold text-white/90">{parcels.length}</div></div>}
        />
      </div>

      {/* Middle row */}
      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="dash-card p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-base font-semibold text-white">Visão dos campos</p>
              <p className="mt-1 text-xs text-white/45">
                {cropSegments.length > 0 ? "Distribuição real por cultura (ciclos registados)." : "Distribuição por estado dos ciclos."}
              </p>
            </div>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-white/60">
              {cropSegments.length > 0 ? "Culturas" : "Estados"}
            </span>
          </div>
          <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:justify-around">
            <DonutChart
              segments={(cropSegments.length ? cropSegments : statusSegments).length ? (cropSegments.length ? cropSegments : statusSegments) : [{ label: "Sem dados", value: 1, color: "rgba(255,255,255,0.12)" }]}
              centerValue={String(cropSegments.length ? cycles.length : activeCycles + plannedCycles + completedCycles)}
              centerLabel={cropSegments.length ? "Ciclos" : "Ciclos"}
              centerSub={activeCycles > 0 ? `${activeCycles} activos` : undefined}
              size={180}
              thickness={18}
            />
            <div className="w-full max-w-[240px] space-y-3">
              {(cropSegments.length ? cropSegments : statusSegments.length ? statusSegments : [
                { label: "Sem dados", value: 0, color: "rgba(255,255,255,0.2)" },
              ]).map((s) => (
                <div key={s.label} className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex items-center gap-2 text-white/70">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                    {s.label}
                  </span>
                  <span className="font-medium text-white">{s.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="dash-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-base font-semibold text-white">Análise de produção</p>
              <p className="mt-1 text-xs text-white/45">
                {ndviTrend.length > 0 ? "Evolução real do NDVI (observações satélite)." : harvestTrend.length > 0 ? "Evolução real das quantidades colhidas." : "Sem dados suficientes para gráfico."}
              </p>
            </div>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-white/60">
              {ndviTrend.length > 0 ? "NDVI" : "Colheita"}
            </span>
          </div>
          <div className="mt-5">
            {ndviTrend.length > 0 ? (
              <TrendChart points={ndviTrend} color="#A5D66F" />
            ) : harvestTrend.length > 0 ? (
              <TrendChart points={harvestTrend} unit={` ${harvestUnit}`} color="#A5D66F" integerTicks />
            ) : (
              <div className="flex h-[190px] flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/[0.02] px-6 text-center">
                <Satellite size={24} className="text-white/20" />
                <p className="mt-3 max-w-sm text-xs leading-relaxed text-white/45">
                  Registe observações de satélite ou colheitas para ver a evolução aqui.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom row */}
      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="dash-card overflow-hidden p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-base font-semibold text-white">Mapa do campo</p>
              <p className="mt-1 text-xs text-white/45">Localização das parcelas com geometria registada.</p>
            </div>
            <Link href="/farms" className="inline-flex items-center gap-1 text-xs font-medium text-[#A5D66F] hover:text-[#c8ea98]">
              Ver explorações <ArrowUpRight size={14} />
            </Link>
          </div>
          <div className="mt-4 overflow-hidden rounded-2xl border border-white/10 bg-[#0a2015]">
            {mapMarkers.length > 0 ? (
              <BaseMap markers={mapMarkers} center={mapCenter} zoom={mapMarkers.length === 1 ? 13 : 7} className="h-[340px] w-full" />
            ) : (
              <div className="flex h-[340px] flex-col items-center justify-center gap-3 px-6 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/5 text-[#A5D66F]">
                  <MapPinned size={24} />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">Sem geometrias registadas</p>
                  <p className="mt-1 max-w-sm text-xs leading-relaxed text-white/45">
                    Adicione a geometria das parcelas em Explorações para visualizar o mapa.
                  </p>
                </div>
                <Link href="/farms" className="rounded-xl bg-[#9CCC65] px-4 py-2 text-xs font-semibold text-[#0b2616]">Ir para Explorações</Link>
              </div>
            )}
          </div>
          {parcelRows.length > 0 && (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {parcelRows.slice(0, 4).map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white/90">{p.name}</p>
                    <p className="truncate text-[11px] text-white/40">{p.farm}{p.area_ha ? ` · ${toNum(p.area_ha).toLocaleString("pt-PT")} ha` : ""}</p>
                  </div>
                  <div className="ml-3 text-right">
                    <p className={`text-sm font-semibold ${p.tone}`}>{p.ndvi == null ? "-" : p.ndvi.toFixed(2)}</p>
                    <p className="text-[10px] text-white/35">NDVI</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="dash-card p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-base font-semibold text-white">Minhas culturas</p>
                <p className="mt-1 text-xs text-white/45">Ciclos de cultura registados nas parcelas.</p>
              </div>
              <Link href="/farms" className="inline-flex items-center gap-1 text-xs font-medium text-[#A5D66F] hover:text-[#c8ea98]">
                Ver tudo <ChevronRight size={14} />
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {cycles.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-5 text-sm text-white/50">
                  Sem ciclos de cultura. Registe o primeiro em <Link href="/farms" className="text-[#A5D66F] hover:underline">Explorações</Link>.
                </div>
              ) : cycles.slice(0, 4).map((c) => {
                const meta = STATUS_META[c.status] || { label: c.status, color: "#94a3b8", bar: "bg-slate-400" };
                const pct = c.status === "completed" || c.status === "harvested" ? 100 : c.status === "active" ? 65 : c.status === "planned" ? 20 : 45;
                return (
                  <div key={c.id} className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#A5D66F]/12 text-[#A5D66F]">
                          <Leaf size={18} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-white">{c.crop_name || "Cultura"}</p>
                          <p className="truncate text-[11px] text-white/40">{parcelName(c.parcel_id)}{c.variety ? ` · ${c.variety}` : ""}</p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ backgroundColor: `${meta.color}22`, color: meta.color }}>
                        {meta.label}
                      </span>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                        <div className={`h-full rounded-full ${meta.bar}`} style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-[11px] text-white/40">{pct}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="dash-card p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-base font-semibold text-white">Clima & alertas</p>
                <p className="mt-1 text-xs text-white/45">Último registo climático e alertas recentes.</p>
              </div>
              <Link href="/intelligence" className="inline-flex items-center gap-1 text-xs font-medium text-[#A5D66F] hover:text-[#c8ea98]">
                Centro <ArrowUpRight size={14} />
              </Link>
            </div>

            {latestClimate ? (
              <div className="mt-4 grid grid-cols-2 gap-3">
                <MiniMetric icon={ThermometerSun} label="Temp. máx." value={latestClimate.temp_max_c == null ? "-" : `${toNum(latestClimate.temp_max_c).toFixed(1)} °C`} />
                <MiniMetric icon={Droplets} label="Precipitação" value={latestClimate.precipitation_mm == null ? "-" : `${toNum(latestClimate.precipitation_mm).toFixed(1)} mm`} />
                <MiniMetric icon={CloudSun} label="Humidade" value={latestClimate.humidity_pct == null ? "-" : `${toNum(latestClimate.humidity_pct).toFixed(0)} %`} />
                <MiniMetric icon={Wind} label="Vento" value={latestClimate.wind_speed_ms == null ? "-" : `${toNum(latestClimate.wind_speed_ms).toFixed(1)} m/s`} />
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-4 text-xs text-white/45">
                Sem dados climáticos registados.
              </div>
            )}

            <div className="mt-4 space-y-2">
              {insights.length === 0 ? (
                <p className="text-xs text-white/40">Sem alertas no momento.</p>
              ) : insights.map((ins, idx) => {
                const t = severityTone(ins.severity);
                return (
                  <div key={idx} className="flex items-start gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `${t.dot}22`, color: t.dot }}>
                      {ins.severity === "critical" || ins.severity === "warning" ? <TriangleAlert size={14} /> : <BrainCircuit size={14} />}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-white/90">{ins.title}</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-white/45 line-clamp-2">{ins.message}</p>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex items-center justify-between text-[11px] text-white/35 border-t border-white/[0.07] pt-3">
              <span className="inline-flex items-center gap-1.5"><Bell size={12} /> {unread} notificação(ões) por ler</span>
              <span>{intel?.generated_at ? `Atualizado ${fmtDateTime(intel.generated_at)}` : ""}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiCard({ icon: Icon, label, value, note, accent, extra }: { icon: any; label: string; value: string; note: string; accent: string; extra?: React.ReactNode }) {
  return (
    <div className="dash-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-white/55">{label}</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-white">{value}</p>
          <p className="mt-2 text-[11px] leading-relaxed text-white/40">{note}</p>
        </div>
        <div className="flex flex-col items-end gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ backgroundColor: `${accent}1f`, color: accent }}>
            <Icon size={20} />
          </span>
          {extra}
        </div>
      </div>
    </div>
  );
}

function MiniGauge({ pct, color }: { pct: number; color: string }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  const dash = (pct / 100) * c;
  return (
    <div className="relative h-14 w-14">
      <svg viewBox="0 0 56 56" className="h-14 w-14 -rotate-90">
        <circle cx="28" cy="28" r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="5" />
        <circle cx="28" cy="28" r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${dash} ${c - dash}`} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[10px] font-semibold text-white">{pct}%</span>
    </div>
  );
}

function MiniBars({ values, colors }: { values: number[]; colors: string[] }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex items-end gap-1.5 h-12">
      {values.map((v, i) => (
        <div key={i} className="w-3 rounded-t-md" style={{ height: `${Math.max(10, (v / max) * 100)}%`, backgroundColor: colors[i] || "#A5D66F", opacity: 0.9 }} />
      ))}
    </div>
  );
}

function MiniMetric({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
      <div className="flex items-center gap-2 text-white/45">
        <Icon size={13} />
        <span className="text-[11px]">{label}</span>
      </div>
      <p className="mt-2 text-base font-semibold text-white">{value}</p>
    </div>
  );
}
