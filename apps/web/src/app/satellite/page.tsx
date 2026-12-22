"use client";

import { useEffect, useState } from "react";
import { AlertCircle, RefreshCw, Satellite, CloudSun } from "lucide-react";
import { api } from "@/lib/api";
import type { ClimateObservation, Parcel, SatelliteObservation } from "@/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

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
    setLoading(true); setError(null);
    try {
      const [p, s, c] = await Promise.all([api.listParcels(), api.listSatelliteObservations(), api.listClimateObservations()]);
      setParcels(p); setSat(s); setClimate(c);
      setForm((prev) => ({ ...prev, parcel_id: prev.parcel_id || p[0]?.id || "" }));
      setCform((prev) => ({ ...prev, parcel_id: prev.parcel_id || p[0]?.id || "" }));
    } catch (e) { setError(e instanceof Error ? e.message : "Falha ao carregar."); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function createSat(e: React.FormEvent) {
    e.preventDefault(); setMsg(null);
    try {
      const rawBands: Record<string, number> = {};
      if (form.nir) rawBands.nir = Number(form.nir);
      if (form.red) rawBands.red = Number(form.red);
      if (form.blue) rawBands.blue = Number(form.blue);
      if (form.swir) rawBands.swir = Number(form.swir);
      await api.createSatelliteObservation({
        parcel_id: form.parcel_id, provider: form.provider, source_reference: form.source_reference,
        acquisition_date: form.acquisition_date, cloud_coverage: form.cloud_coverage ? Number(form.cloud_coverage) : undefined,
        spatial_resolution_m: 10,
        ndvi: form.ndvi ? Number(form.ndvi) : undefined, ndmi: form.ndmi ? Number(form.ndmi) : undefined, evi: form.evi ? Number(form.evi) : undefined,
        raw_bands: Object.keys(rawBands).length ? rawBands : undefined,
        quality_metadata: { note: "Registo manual/amostra (não live)" },
      });
      setMsg("Observação satélite registada.");
      await load();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Erro"); }
  }

  async function createClimate(e: React.FormEvent) {
    e.preventDefault(); setMsg(null);
    try {
      await api.createClimateObservation({
        parcel_id: cform.parcel_id, provider: cform.provider, source_reference: cform.source_reference,
        observation_date: cform.observation_date,
        temp_min_c: cform.temp_min_c ? Number(cform.temp_min_c) : undefined,
        temp_max_c: cform.temp_max_c ? Number(cform.temp_max_c) : undefined,
        precipitation_mm: cform.precipitation_mm ? Number(cform.precipitation_mm) : undefined,
        humidity_pct: cform.humidity_pct ? Number(cform.humidity_pct) : undefined,
      });
      setMsg("Observação climática registada.");
      await load();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Erro"); }
  }

  async function fetchNasaPower() {
    setNpLoading(true); setMsg(null);
    try {
      const rows = await api.fetchNasaPower({ parcel_id: cform.parcel_id, start: npStart, end: npEnd });
      setMsg(`NASA POWER: ${rows.length} observação(ões) importadas.`);
      await load();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Falha NASA POWER."); }
    finally { setNpLoading(false); }
  }

  const parcelName = (id: string) => parcels.find((p) => p.id === id)?.name || id.slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-brand-green">Monitorização (Fase 4)</p>
          <h2 className="mt-1 text-2xl font-semibold text-brand-ink">Satélite e clima</h2>
          <p className="mt-1 text-sm text-brand-muted">Registos reais na BD. Índices NDVI/NDMI/EVI calculados quando bandas são fornecidas. NASA POWER: importação real por centróide da parcela. Sentinel/HLS: conector live pendente de credenciais/pipeline (dados sample/manual suportados e rotulados).</p>
        </div>
        <Button variant="secondary" onClick={load} disabled={loading}><RefreshCw size={16} className={loading ? "animate-spin" : ""} />Actualizar</Button>
      </div>
      {error && <div className="flex items-center gap-2 rounded-lg border border-[#f0d6d2] bg-[#fbefed] px-4 py-3 text-sm text-[#8f3d33]"><AlertCircle size={16} />{error}</div>}
      {msg && <div className="rounded-lg border border-brand-line bg-white px-4 py-3 text-sm text-brand-muted">{msg}</div>}

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Satellite size={18} className="text-brand-green" />Nova observação satélite</CardTitle><CardDescription>Forneça índices ou bandas (NIR/RED/BLUE/SWIR) para cálculo real.</CardDescription></CardHeader>
          <CardContent>
            <form onSubmit={createSat} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1"><Label>Parcela</Label><Select value={form.parcel_id} onChange={(e) => setForm({ ...form, parcel_id: e.target.value })} required><option value="">Seleccionar</option>{parcels.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></div>
                <div className="space-y-1"><Label>Data aquisição</Label><Input type="date" value={form.acquisition_date} onChange={(e) => setForm({ ...form, acquisition_date: e.target.value })} required /></div>
                <div className="space-y-1"><Label>Provider</Label><Input value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} /></div>
                <div className="space-y-1"><Label>Nuvens (%)</Label><Input type="number" step="0.1" value={form.cloud_coverage} onChange={(e) => setForm({ ...form, cloud_coverage: e.target.value })} /></div>
                <div className="space-y-1"><Label>NIR</Label><Input type="number" step="0.001" value={form.nir} onChange={(e) => setForm({ ...form, nir: e.target.value })} placeholder="0.52" /></div>
                <div className="space-y-1"><Label>RED</Label><Input type="number" step="0.001" value={form.red} onChange={(e) => setForm({ ...form, red: e.target.value })} placeholder="0.12" /></div>
                <div className="space-y-1"><Label>BLUE</Label><Input type="number" step="0.001" value={form.blue} onChange={(e) => setForm({ ...form, blue: e.target.value })} placeholder="0.08" /></div>
                <div className="space-y-1"><Label>SWIR</Label><Input type="number" step="0.001" value={form.swir} onChange={(e) => setForm({ ...form, swir: e.target.value })} placeholder="0.21" /></div>
              </div>
              <Button type="submit" disabled={!form.parcel_id}>Registar observação</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><CloudSun size={18} className="text-brand-green" />Nova observação climática</CardTitle><CardDescription>Registo manual/amostra (provider sample) ou integração futura.</CardDescription></CardHeader>
          <CardContent>
            <form onSubmit={createClimate} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1"><Label>Parcela</Label><Select value={cform.parcel_id} onChange={(e) => setCform({ ...cform, parcel_id: e.target.value })} required><option value="">Seleccionar</option>{parcels.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></div>
                <div className="space-y-1"><Label>Data</Label><Input type="date" value={cform.observation_date} onChange={(e) => setCform({ ...cform, observation_date: e.target.value })} required /></div>
                <div className="space-y-1"><Label>Temp min (°C)</Label><Input type="number" step="0.1" value={cform.temp_min_c} onChange={(e) => setCform({ ...cform, temp_min_c: e.target.value })} /></div>
                <div className="space-y-1"><Label>Temp max (°C)</Label><Input type="number" step="0.1" value={cform.temp_max_c} onChange={(e) => setCform({ ...cform, temp_max_c: e.target.value })} /></div>
                <div className="space-y-1"><Label>Precipitação (mm)</Label><Input type="number" step="0.1" value={cform.precipitation_mm} onChange={(e) => setCform({ ...cform, precipitation_mm: e.target.value })} /></div>
                <div className="space-y-1"><Label>Humidade (%)</Label><Input type="number" step="0.1" value={cform.humidity_pct} onChange={(e) => setCform({ ...cform, humidity_pct: e.target.value })} /></div>
              </div>
              <Button type="submit" disabled={!cform.parcel_id}>Registar clima</Button>
            </form>
            <div className="mt-4 border-t border-brand-line pt-4 space-y-2">
              <p className="text-xs font-medium text-brand-ink">Importar NASA POWER (real, por centróide da parcela)</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <Input type="date" value={npStart} onChange={(e) => setNpStart(e.target.value)} />
                <Input type="date" value={npEnd} onChange={(e) => setNpEnd(e.target.value)} />
              </div>
              <Button type="button" variant="secondary" disabled={npLoading || !cform.parcel_id || !npStart || !npEnd} onClick={fetchNasaPower}>
                {npLoading ? "A importar..." : "Importar NASA POWER"}
              </Button>
              <p className="text-xs text-brand-muted">Requer geometria da parcela. Fonte: NASA POWER Daily (AG).</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Observações satélite</CardTitle><CardDescription>Dados reais guardados na BD (podem ser sample/manual).</CardDescription></CardHeader>
        <CardContent>{loading ? <p className="text-sm text-brand-muted">A carregar...</p> : sat.length === 0 ? <p className="text-sm text-brand-muted">Sem observações.</p> : (
          <div className="overflow-x-auto"><table className="min-w-full text-sm"><thead><tr className="border-b border-brand-line text-left text-xs uppercase tracking-wide text-brand-muted"><th className="py-2 pr-3">Data</th><th className="py-2 pr-3">Parcela</th><th className="py-2 pr-3">Provider</th><th className="py-2 pr-3">NDVI</th><th className="py-2 pr-3">NDMI</th><th className="py-2 pr-3">EVI</th><th className="py-2 pr-3">Nuvens</th></tr></thead><tbody>
            {sat.map((o) => (<tr key={o.id} className="border-b border-brand-line/70"><td className="py-2 pr-3">{formatDate(o.acquisition_date)}</td><td className="py-2 pr-3">{parcelName(o.parcel_id)}</td><td className="py-2 pr-3"><Badge tone={o.provider === "sample" ? "gold" : "green"}>{o.provider}</Badge></td><td className="py-2 pr-3">{o.ndvi ?? "—"}</td><td className="py-2 pr-3">{o.ndmi ?? "—"}</td><td className="py-2 pr-3">{o.evi ?? "—"}</td><td className="py-2 pr-3">{o.cloud_coverage ?? "—"}</td></tr>))}
          </tbody></table></div>
        )}</CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Observações climáticas</CardTitle><CardDescription>Dados reais guardados na BD (sample/manual).</CardDescription></CardHeader>
        <CardContent>{loading ? <p className="text-sm text-brand-muted">A carregar...</p> : climate.length === 0 ? <p className="text-sm text-brand-muted">Sem observações.</p> : (
          <div className="overflow-x-auto"><table className="min-w-full text-sm"><thead><tr className="border-b border-brand-line text-left text-xs uppercase tracking-wide text-brand-muted"><th className="py-2 pr-3">Data</th><th className="py-2 pr-3">Parcela</th><th className="py-2 pr-3">Min/Max °C</th><th className="py-2 pr-3">Chuva mm</th><th className="py-2 pr-3">Humidade %</th><th className="py-2 pr-3">Provider</th></tr></thead><tbody>
            {climate.map((o) => (<tr key={o.id} className="border-b border-brand-line/70"><td className="py-2 pr-3">{formatDate(o.observation_date)}</td><td className="py-2 pr-3">{parcelName(o.parcel_id)}</td><td className="py-2 pr-3">{o.temp_min_c ?? "—"} / {o.temp_max_c ?? "—"}</td><td className="py-2 pr-3">{o.precipitation_mm ?? "—"}</td><td className="py-2 pr-3">{o.humidity_pct ?? "—"}</td><td className="py-2 pr-3"><Badge tone={o.provider === "sample" ? "gold" : "green"}>{o.provider}</Badge></td></tr>))}
          </tbody></table></div>
        )}</CardContent>
      </Card>
    </div>
  );
}
