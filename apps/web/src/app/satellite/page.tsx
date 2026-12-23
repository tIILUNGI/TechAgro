"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CloudSun, RefreshCw, Satellite } from "lucide-react";
import { api } from "@/lib/api";
import type { ClimateObservation, Parcel, SatelliteObservation } from "@/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import { SatelliteMapCard } from "@/components/map/satellite-map-card";
import type { MapMarker, MapPolygon } from "@/components/map/base-map";
import { centroidFromGeometry, polygonFromGeometry } from "@/lib/geo";

function toNum(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export default function SatellitePage() {
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [sat, setSat] = useState<SatelliteObservation[]>([]);
  const [climate, setClimate] = useState<ClimateObservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [form, setForm] = useState({ parcel_id: "", acquisition_date: "", provider: "sample", source_reference: "sample-sentinel-like", cloud_coverage: "10", ndvi: "", ndmi: "", evi: "", nir: "", red: "", blue: "", swir: "" });
  const [cform, setCform] = useState({ parcel_id: "", observation_date: "", provider: "sample", source_reference: "sample-manual", temp_min_c: "", temp_max_c: "", precipitation_mm: "", humidity_pct: "" });
  const [npStart, setNpStart] = useState("");
  const [npEnd, setNpEnd] = useState("");
  const [npLoading, setNpLoading] = useState(false);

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
  }, []);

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
      const sub = [p.area_ha ? `${Number(p.area_ha).toLocaleString("pt-PT")} ha` : null, ndvi != null ? `NDVI ${ndvi.toFixed(2)}` : null]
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

  const latestNdvi = useMemo(() => {
    const rows = sat.filter((o) => toNum(o.ndvi) != null);
    if (rows.length === 0) return null;
    rows.sort((a, b) => new Date(b.acquisition_date || b.created_at).getTime() - new Date(a.acquisition_date || a.created_at).getTime());
    return toNum(rows[0].ndvi);
  }, [sat]);

  return (
    <div className="space-y-5 text-white">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A5D66F]">Monitorização</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-[28px]">Satélite, clima e vegetação</h1>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-white/55">
            Imagem de satélite real de Angola, localidades e zonas verdes, com registos de NDVI/NDMI/EVI e clima.
            Importação NASA POWER real por centróide da parcela. Sentinel/HLS: conector live pendente de credenciais/pipeline
            (dados manuais/amostra suportados e rotulados).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2.5 text-xs text-white/65">
            <Satellite size={14} className="text-[#A5D66F]" />
            NDVI mais recente: <strong className="font-semibold text-white">{latestNdvi != null ? latestNdvi.toFixed(2) : "-"}</strong>
          </span>
          <Button variant="secondary" onClick={load} disabled={loading}>
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Atualizar
          </Button>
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

      {/* Mapa satélite */}
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 pb-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#A5D66F]/15 text-[#A5D66F]">
                <Satellite size={16} />
              </span>
              Mapa de satélite das explorações
            </CardTitle>
            <CardDescription>
              Escolha uma localidade de Angola ou use a sua localização. Active "Zonas verdes" para identificar
              áreas agrícolas e florestais próximas (OpenStreetMap).
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-white/50">
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#A5D66F]" /> Saudável</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-400" /> Atenção</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-red-400" /> Crítico</span>
          </div>
        </CardHeader>
        <CardContent>
          <SatelliteMapCard markers={markers} polygons={polygons} height="h-[380px] sm:h-[420px]" className="rounded-2xl border-white/10" />
          {markers.length === 0 && (
            <p className="mt-3 text-xs leading-relaxed text-white/40">
              Ainda sem parcelas com geometria registada. Registe uma exploração e desenhe os limites da parcela em{" "}
              <a href="/farms" className="font-medium text-[#A5D66F] hover:underline">Explorações</a> para as ver aqui.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Formulários */}
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#A5D66F]/15 text-[#A5D66F]">
                <Satellite size={16} />
              </span>
              Nova observação satélite
            </CardTitle>
            <CardDescription>Forneça índices ou bandas (NIR/RED/BLUE/SWIR) para cálculo real.</CardDescription>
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

      {/* Tabelas */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Observações satélite</CardTitle>
            <CardDescription>Dados reais guardados na base de dados (podem ser manual/amostra).</CardDescription>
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
                      <td className="py-2.5 pr-3 whitespace-nowrap text-white/65">{formatDate(o.acquisition_date)}</td>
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
            <CardTitle>Observações climáticas</CardTitle>
            <CardDescription>Dados reais guardados na base de dados (manual/amostra ou NASA POWER).</CardDescription>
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
                      <td className="py-2.5 pr-3 whitespace-nowrap text-white/65">{formatDate(o.observation_date)}</td>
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
  );
}
