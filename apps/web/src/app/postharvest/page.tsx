"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Boxes, RefreshCw } from "lucide-react";
import { api } from "@/lib/api";
import type { HarvestBatch, PostHarvestLot, QualityAssessment, StorageReading } from "@/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

export default function PostHarvestPage() {
  const [batches, setBatches] = useState<HarvestBatch[]>([]);
  const [lots, setLots] = useState<PostHarvestLot[]>([]);
  const [selectedLotId, setSelectedLotId] = useState("");
  const [qas, setQas] = useState<QualityAssessment[]>([]);
  const [readings, setReadings] = useState<StorageReading[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [form, setForm] = useState({ harvest_batch_id: "", lot_code: "", storage_location: "", status: "stored", quantity: "", unit: "kg", received_date: "" });
  const [qaForm, setQaForm] = useState({ assessed_date: "", grade: "A", moisture_pct: "", defects_pct: "", temperature_c: "", status: "passed", notes: "" });
  const [readingForm, setReadingForm] = useState({ recorded_at: "", temperature_c: "", humidity_pct: "", location: "", notes: "" });

  async function load() {
    setLoading(true); setError(null);
    try {
      const [b, l] = await Promise.all([api.listHarvestBatches(), api.listPostHarvestLots()]);
      setBatches(b); setLots(l);
      setForm((p) => ({ ...p, harvest_batch_id: p.harvest_batch_id || b[0]?.id || "" }));
      if (!selectedLotId && l[0]?.id) setSelectedLotId(l[0].id);
    } catch (e) { setError(e instanceof Error ? e.message : "Falha ao carregar."); }
    finally { setLoading(false); }
  }
  async function loadQAs(lotId: string) {
    if (!lotId) { setQas([]); return; }
    try { setQas(await api.listQualityAssessments(lotId)); } catch { setQas([]); }
  }
  async function loadReadings(lotId: string) {
    if (!lotId) { setReadings([]); return; }
    try { setReadings(await api.listStorageReadings(lotId)); } catch { setReadings([]); }
  }
  useEffect(() => { load(); }, []);
  useEffect(() => { loadQAs(selectedLotId); loadReadings(selectedLotId); }, [selectedLotId]);

  async function createLot(e: React.FormEvent) {
    e.preventDefault(); setMsg(null);
    try {
      const lot = await api.createPostHarvestLot({ ...form, quantity: form.quantity ? Number(form.quantity) : undefined, received_date: form.received_date || undefined });
      setMsg("Lote pós-colheita criado.");
      setForm((p) => ({ ...p, lot_code: "", quantity: "" }));
      setSelectedLotId(lot.id);
      await load(); await loadQAs(lot.id);
    } catch (e) { setMsg(e instanceof Error ? e.message : "Erro."); }
  }

  async function createQA(e: React.FormEvent) {
    e.preventDefault(); if (!selectedLotId) return;
    try {
      await api.createQualityAssessment(selectedLotId, {
        assessed_date: qaForm.assessed_date, grade: qaForm.grade, status: qaForm.status,
        moisture_pct: qaForm.moisture_pct ? Number(qaForm.moisture_pct) : undefined,
        defects_pct: qaForm.defects_pct ? Number(qaForm.defects_pct) : undefined,
        temperature_c: qaForm.temperature_c ? Number(qaForm.temperature_c) : undefined,
        notes: qaForm.notes || undefined,
      });
      setQaForm((p) => ({ ...p, notes: "" }));
      await loadQAs(selectedLotId);
    } catch (e) { setMsg(e instanceof Error ? e.message : "Erro."); }
  }

  async function createReading(e: React.FormEvent) {
    e.preventDefault(); if (!selectedLotId) return;
    try {
      await api.createStorageReading(selectedLotId, {
        recorded_at: new Date(readingForm.recorded_at).toISOString(),
        temperature_c: readingForm.temperature_c ? Number(readingForm.temperature_c) : undefined,
        humidity_pct: readingForm.humidity_pct ? Number(readingForm.humidity_pct) : undefined,
        location: readingForm.location || undefined,
        notes: readingForm.notes || undefined,
      });
      setReadingForm((p)=>({ ...p, notes: "" }));
      await loadReadings(selectedLotId);
    } catch (e) { setMsg(e instanceof Error ? e.message : "Erro."); }
  }

  const batchCode = (id: string) => batches.find((b) => b.id === id)?.batch_code || id.slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-brand-green">Pós-colheita (Fase 7)</p>
          <h2 className="mt-1 text-2xl font-semibold text-brand-ink">Armazenamento e qualidade</h2>
          <p className="mt-1 text-sm text-brand-muted">Lotes pós-colheita ligados à colheita, com avaliações de qualidade reais.</p>
        </div>
        <Button variant="secondary" onClick={load} disabled={loading}><RefreshCw size={16} className={loading ? "animate-spin" : ""} />Actualizar</Button>
      </div>
      {error && <div className="flex items-center gap-2 rounded-lg border border-[#f0d6d2] bg-[#fbefed] px-4 py-3 text-sm text-[#8f3d33]"><AlertCircle size={16} />{error}</div>}
      {msg && <div className="rounded-lg border border-brand-line bg-white px-4 py-3 text-sm text-brand-muted">{msg}</div>}

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Boxes size={18} className="text-brand-green" />Novo lote pós-colheita</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={createLot} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1"><Label>Lote de colheita</Label><Select value={form.harvest_batch_id} onChange={(e)=>setForm({...form,harvest_batch_id:e.target.value})} required><option value="">Seleccionar</option>{batches.map((b)=><option key={b.id} value={b.id}>{b.batch_code}</option>)}</Select></div>
                <div className="space-y-1"><Label>Código pós-colheita</Label><Input value={form.lot_code} onChange={(e)=>setForm({...form,lot_code:e.target.value})} required /></div>
                <div className="space-y-1"><Label>Local armazenamento</Label><Input value={form.storage_location} onChange={(e)=>setForm({...form,storage_location:e.target.value})} /></div>
                <div className="space-y-1"><Label>Data recepção</Label><Input type="date" value={form.received_date} onChange={(e)=>setForm({...form,received_date:e.target.value})} /></div>
                <div className="space-y-1"><Label>Quantidade</Label><Input type="number" min="0" step="0.01" value={form.quantity} onChange={(e)=>setForm({...form,quantity:e.target.value})} /></div>
                <div className="space-y-1"><Label>Estado</Label><Select value={form.status} onChange={(e)=>setForm({...form,status:e.target.value})}><option value="received">Recebido</option><option value="stored">Armazenado</option><option value="processing">Processamento</option><option value="shipped">Expedido</option><option value="rejected">Rejeitado</option></Select></div>
              </div>
              <Button type="submit" disabled={!form.harvest_batch_id}>Criar lote</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Lotes pós-colheita</CardTitle><CardDescription>Selecciona um lote para avaliações.</CardDescription></CardHeader>
          <CardContent>
            {loading ? <p className="text-sm text-brand-muted">A carregar...</p> : lots.length===0 ? <p className="text-sm text-brand-muted">Sem lotes.</p> : (
              <div className="space-y-2">{lots.map((l)=> (
                <button key={l.id} onClick={()=>setSelectedLotId(l.id)} className={`w-full text-left rounded border p-3 ${selectedLotId===l.id?"border-brand-green bg-brand-surface":"border-brand-line"}`}>
                  <div className="flex items-center justify-between gap-2"><div><div className="font-medium text-brand-ink">{l.lot_code}</div><div className="text-xs text-brand-muted">Colheita: {batchCode(l.harvest_batch_id)} · {l.storage_location || "Sem local"}</div></div><Badge tone={l.status==="stored"?"green":"muted"}>{l.status}</Badge></div>
                </button>
              ))}</div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Avaliações de qualidade</CardTitle><CardDescription>Registos reais por lote pós-colheita.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1"><Label>Lote seleccionado</Label><Select value={selectedLotId} onChange={(e)=>setSelectedLotId(e.target.value)}><option value="">Seleccionar</option>{lots.map((l)=><option key={l.id} value={l.id}>{l.lot_code}</option>)}</Select></div>
          {selectedLotId && (
            <form onSubmit={createQA} className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1"><Label>Data</Label><Input type="date" value={qaForm.assessed_date} onChange={(e)=>setQaForm({...qaForm,assessed_date:e.target.value})} required /></div>
              <div className="space-y-1"><Label>Grau</Label><Input value={qaForm.grade} onChange={(e)=>setQaForm({...qaForm,grade:e.target.value})} /></div>
              <div className="space-y-1"><Label>Estado</Label><Select value={qaForm.status} onChange={(e)=>setQaForm({...qaForm,status:e.target.value})}><option value="pending">Pendente</option><option value="passed">Aprovado</option><option value="failed">Reprovado</option></Select></div>
              <div className="space-y-1"><Label>Humidade %</Label><Input type="number" step="0.01" value={qaForm.moisture_pct} onChange={(e)=>setQaForm({...qaForm,moisture_pct:e.target.value})} /></div>
              <div className="space-y-1"><Label>Defeitos %</Label><Input type="number" step="0.01" value={qaForm.defects_pct} onChange={(e)=>setQaForm({...qaForm,defects_pct:e.target.value})} /></div>
              <div className="space-y-1"><Label>Temperatura °C</Label><Input type="number" step="0.01" value={qaForm.temperature_c} onChange={(e)=>setQaForm({...qaForm,temperature_c:e.target.value})} /></div>
              <div className="sm:col-span-3 space-y-1"><Label>Notas</Label><Input value={qaForm.notes} onChange={(e)=>setQaForm({...qaForm,notes:e.target.value})} /></div>
              <div className="sm:col-span-3"><Button type="submit" size="sm">Adicionar avaliação</Button></div>
            </form>
          )}
          <div className="overflow-x-auto">{qas.length===0 ? <p className="text-sm text-brand-muted">Sem avaliações.</p> : (
            <table className="min-w-full text-sm"><thead><tr className="border-b border-brand-line text-left text-xs uppercase tracking-wide text-brand-muted"><th className="py-2 pr-3">Data</th><th className="py-2 pr-3">Grau</th><th className="py-2 pr-3">Humidade</th><th className="py-2 pr-3">Defeitos</th><th className="py-2 pr-3">Temp</th><th className="py-2 pr-3">Estado</th></tr></thead><tbody>
              {qas.map((q)=>(<tr key={q.id} className="border-b border-brand-line/70"><td className="py-2 pr-3">{formatDate(q.assessed_date)}</td><td className="py-2 pr-3">{q.grade || "—"}</td><td className="py-2 pr-3">{q.moisture_pct ?? "—"}</td><td className="py-2 pr-3">{q.defects_pct ?? "—"}</td><td className="py-2 pr-3">{q.temperature_c ?? "—"}</td><td className="py-2 pr-3"><Badge tone={q.status==="passed"?"green":q.status==="failed"?"danger":"gold"}>{q.status}</Badge></td></tr>))}
            </tbody></table>
          )}</div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Leituras de armazenamento</CardTitle><CardDescription>Monitorização manual de temperatura/humidade por lote.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          {selectedLotId && (
            <form onSubmit={createReading} className="grid gap-3 sm:grid-cols-4">
              <div className="space-y-1"><Label>Data/hora</Label><Input type="datetime-local" value={readingForm.recorded_at} onChange={(e)=>setReadingForm({...readingForm,recorded_at:e.target.value})} required /></div>
              <div className="space-y-1"><Label>Temp °C</Label><Input type="number" step="0.01" value={readingForm.temperature_c} onChange={(e)=>setReadingForm({...readingForm,temperature_c:e.target.value})} /></div>
              <div className="space-y-1"><Label>Humidade %</Label><Input type="number" step="0.01" value={readingForm.humidity_pct} onChange={(e)=>setReadingForm({...readingForm,humidity_pct:e.target.value})} /></div>
              <div className="space-y-1"><Label>Local</Label><Input value={readingForm.location} onChange={(e)=>setReadingForm({...readingForm,location:e.target.value})} /></div>
              <div className="sm:col-span-4"><Button type="submit" size="sm">Adicionar leitura</Button></div>
            </form>
          )}
          {readings.length===0 ? <p className="text-sm text-brand-muted">Sem leituras.</p> : (
            <div className="overflow-x-auto"><table className="min-w-full text-sm"><thead><tr className="border-b border-brand-line text-left text-xs uppercase tracking-wide text-brand-muted"><th className="py-2 pr-3">Data/hora</th><th className="py-2 pr-3">Temp</th><th className="py-2 pr-3">Humidade</th><th className="py-2 pr-3">Local</th></tr></thead><tbody>
              {readings.map((r)=>(<tr key={r.id} className="border-b border-brand-line/70"><td className="py-2 pr-3">{formatDate(r.recorded_at)}</td><td className="py-2 pr-3">{r.temperature_c ?? "—"}</td><td className="py-2 pr-3">{r.humidity_pct ?? "—"}</td><td className="py-2 pr-3">{r.location || "—"}</td></tr>))}
            </tbody></table></div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
