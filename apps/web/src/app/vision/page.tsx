"use client";

import { useEffect, useState } from "react";
import { AlertCircle, RefreshCw, ScanEye, Upload } from "lucide-react";
import { api } from "@/lib/api";
import type { Parcel, VisionAnalysis } from "@/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

export default function VisionPage() {
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [items, setItems] = useState<VisionAnalysis[]>([]);
  const [models, setModels] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [task, setTask] = useState("crop_health");
  const [parcelId, setParcelId] = useState("");
  const [result, setResult] = useState<VisionAnalysis | null>(null);

  async function load() {
    setLoading(true); setError(null);
    try {
      const [p, v, m] = await Promise.all([api.listParcels(), api.listVisionAnalyses(), fetch((process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1") + "/vision/models", { headers: { Authorization: `Bearer ${localStorage.getItem("tecagro_token") || ""}` } }).then(r=>r.ok?r.json():[]).catch(()=>[])]);
      setParcels(p); setItems(v); setModels(Array.isArray(m)?m:[]);
    } catch (e) { setError(e instanceof Error ? e.message : "Falha ao carregar."); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setSaving(true); setError(null); setResult(null);
    try {
      const fd = new FormData();
      fd.append("task", task);
      if (parcelId) fd.append("parcel_id", parcelId);
      fd.append("file", file);
      const res = await api.createVisionAnalysis(fd);
      setResult(res);
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Falha na análise."); }
    finally { setSaving(false); }
  }

  const parcelName = (id?: string | null) => parcels.find((p) => p.id === id)?.name || (id ? id.slice(0, 8) : "—");

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-brand-green">Visão computacional (Fase 5)</p>
          <h2 className="mt-1 text-2xl font-semibold text-brand-ink">Scanner de imagem (pipeline real)</h2>
          <p className="mt-1 text-sm text-brand-muted">Upload + validação + inferência + persistência. Modelo actual: <strong>baseline experimental</strong> (heurística de cor), <strong>não validado cientificamente</strong>.</p>
        </div>
        <Button variant="secondary" onClick={load} disabled={loading}><RefreshCw size={16} className={loading ? "animate-spin" : ""} />Actualizar</Button>
      </div>

      {error && <div className="flex items-center gap-2 rounded-lg border border-[#f0d6d2] bg-[#fbefed] px-4 py-3 text-sm text-[#8f3d33]"><AlertCircle size={16} />{error}</div>}

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><ScanEye size={18} className="text-brand-green" />Nova análise</CardTitle><CardDescription>Envie uma imagem (JPEG/PNG/WEBP, máx 5MB).</CardDescription></CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-1"><Label>Tarefa</Label>
                <Select value={task} onChange={(e) => setTask(e.target.value)}>
                  <option value="crop_health">Saúde da cultura (experimental)</option>
                  <option value="maturity">Maturação visual (experimental)</option>
                  <option value="quality">Qualidade visual (experimental)</option>
                </Select>
              </div>
              <div className="space-y-1"><Label>Parcela (opcional)</Label>
                <Select value={parcelId} onChange={(e) => setParcelId(e.target.value)}>
                  <option value="">Sem parcela</option>
                  {parcels.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
              </div>
              <div className="space-y-1"><Label>Imagem</Label><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] || null)} className="block w-full text-sm text-brand-muted" required /></div>
              <Button type="submit" disabled={saving || !file}><Upload size={16} />{saving ? "A analisar..." : "Analisar imagem"}</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Resultado</CardTitle><CardDescription>Saída real do pipeline (com limitações explícitas).</CardDescription></CardHeader>
          <CardContent>
            {!result ? <p className="text-sm text-brand-muted">Nenhuma análise executada nesta sessão.</p> : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={result.is_inconclusive ? "gold" : "green"}>{result.result_label}</Badge>
                  <Badge tone="muted">confiança: {result.confidence}</Badge>
                  <Badge tone="muted">{result.model_name} {result.model_version}</Badge>
                </div>
                <p className="text-sm text-brand-ink">{result.explanation}</p>
                <div className="rounded-lg bg-[#fbf4df] border border-[#efe2b2] p-3 text-xs text-[#7a5a12]">
                  <strong>Limitações:</strong> {result.limitations}
                </div>
                <pre className="text-xs bg-brand-surface border border-brand-line rounded-lg p-3 overflow-auto">{JSON.stringify(result.raw_output, null, 2)}</pre>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Registo de modelos (transparência)</CardTitle><CardDescription>Estado real dos modelos disponíveis.</CardDescription></CardHeader>
        <CardContent className="space-y-2">
          {models.length === 0 ? <p className="text-sm text-brand-muted">Sem informação de modelo.</p> : models.map((m:any) => (
            <div key={m.name+ m.version} className="rounded-lg border border-brand-line p-3 text-sm">
              <div className="flex items-center gap-2"><span className="font-medium text-brand-ink">{m.name}</span><Badge tone={m.validated ? "green" : "gold"}>{m.status}</Badge></div>
              <div className="text-xs text-brand-muted mt-1">v{m.version} · tarefas: {(m.tasks||[]).join(", ")} · validado: {m.validated ? "sim" : "não"}</div>
              <p className="text-xs text-brand-muted mt-1">{m.notes}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Histórico de análises</CardTitle><CardDescription>Registos persistidos na base de dados.</CardDescription></CardHeader>
        <CardContent>{loading ? <p className="text-sm text-brand-muted">A carregar...</p> : items.length === 0 ? <p className="text-sm text-brand-muted">Sem análises.</p> : (
          <div className="overflow-x-auto"><table className="min-w-full text-sm"><thead><tr className="border-b border-brand-line text-left text-xs uppercase tracking-wide text-brand-muted"><th className="py-2 pr-3">Data</th><th className="py-2 pr-3">Tarefa</th><th className="py-2 pr-3">Parcela</th><th className="py-2 pr-3">Resultado</th><th className="py-2 pr-3">Confiança</th><th className="py-2 pr-3">Modelo</th></tr></thead><tbody>
            {items.map((it) => (<tr key={it.id} className="border-b border-brand-line/70"><td className="py-2 pr-3">{formatDate(it.created_at)}</td><td className="py-2 pr-3">{it.task}</td><td className="py-2 pr-3">{parcelName(it.parcel_id)}</td><td className="py-2 pr-3"><Badge tone={it.is_inconclusive ? "gold" : "green"}>{it.result_label}</Badge></td><td className="py-2 pr-3">{it.confidence}</td><td className="py-2 pr-3 text-xs">{it.model_name}</td></tr>))}
          </tbody></table></div>
        )}</CardContent>
      </Card>
    </div>
  );
}
