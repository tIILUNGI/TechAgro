"use client";

import { useEffect, useState } from "react";
import { AlertCircle, RefreshCw, Truck } from "lucide-react";
import { api } from "@/lib/api";
import type { CropCycle, HarvestBatch, HarvestEvent, Parcel } from "@/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

export default function HarvestPage() {
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [cycles, setCycles] = useState<CropCycle[]>([]);
  const [batches, setBatches] = useState<HarvestBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({ parcel_id: "", crop_cycle_id: "", batch_code: "", harvest_date: "", quantity: "", unit: "kg", status: "planned", destination: "" });

  const [selectedBatchId, setSelectedBatchId] = useState("");
  const [events, setEvents] = useState<HarvestEvent[]>([]);
  const [eventForm, setEventForm] = useState({ event_type: "note", event_time: "", location: "", notes: "" });

  async function load() {
    setLoading(true); setError(null);
    try {
      const [p, c, b] = await Promise.all([api.listParcels(), api.listCropCycles(), api.listHarvestBatches()]);
      setParcels(p); setCycles(c); setBatches(b);
      setForm((prev) => ({ ...prev, parcel_id: prev.parcel_id || p[0]?.id || "" }));
      if (!selectedBatchId && b[0]?.id) setSelectedBatchId(b[0].id);
    } catch (e) { setError(e instanceof Error ? e.message : "Falha ao carregar."); }
    finally { setLoading(false); }
  }

  async function loadEvents(batchId: string) {
    if (!batchId) { setEvents([]); return; }
    try { setEvents(await api.listHarvestEvents(batchId)); } catch { setEvents([]); }
  }

  useEffect(() => { load(); }, []);
  useEffect(() => { loadEvents(selectedBatchId); }, [selectedBatchId]);

  async function create(e: React.FormEvent) {
    e.preventDefault(); setMsg(null);
    try {
      const created = await api.createHarvestBatch({
        ...form,
        crop_cycle_id: form.crop_cycle_id || undefined,
        quantity: form.quantity ? Number(form.quantity) : undefined,
      });
      setMsg("Lote de colheita criado.");
      setForm((p) => ({ ...p, batch_code: "", quantity: "", destination: "" }));
      setSelectedBatchId(created.id);
      await load();
      await loadEvents(created.id);
    } catch (e) { setMsg(e instanceof Error ? e.message : "Erro ao criar lote."); }
  }

  async function setStatus(id: string, status: string) {
    try { await api.updateHarvestBatch(id, { status }); await load(); } catch (e) { setMsg(e instanceof Error ? e.message : "Erro ao actualizar."); }
  }

  async function addEvent(e: React.FormEvent) {
    e.preventDefault(); if (!selectedBatchId) return;
    try {
      await api.createHarvestEvent(selectedBatchId, {
        event_type: eventForm.event_type,
        event_time: new Date(eventForm.event_time).toISOString(),
        location: eventForm.location || undefined,
        notes: eventForm.notes || undefined,
      });
      setEventForm((p) => ({ ...p, notes: "", location: "" }));
      await loadEvents(selectedBatchId);
    } catch (e) { setMsg(e instanceof Error ? e.message : "Erro ao criar evento."); }
  }

  const parcelName = (id: string) => parcels.find((p) => p.id === id)?.name || id.slice(0, 8);
  const cycleName = (id?: string | null) => cycles.find((c) => c.id === id)?.crop_name || "—";
  const parcelCycles = cycles.filter((c) => c.parcel_id === form.parcel_id);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-brand-green">Colheita (Fase 6)</p>
          <h2 className="mt-1 text-2xl font-semibold text-brand-ink">Lotes de colheita</h2>
          <p className="mt-1 text-sm text-brand-muted">Registo real de lotes, estados e eventos de rastreabilidade.</p>
        </div>
        <Button variant="secondary" onClick={load} disabled={loading}><RefreshCw size={16} className={loading ? "animate-spin" : ""} />Actualizar</Button>
      </div>
      {error && <div className="flex items-center gap-2 rounded-lg border border-[#f0d6d2] bg-[#fbefed] px-4 py-3 text-sm text-[#8f3d33]"><AlertCircle size={16} />{error}</div>}
      {msg && <div className="rounded-lg border border-brand-line bg-white px-4 py-3 text-sm text-brand-muted">{msg}</div>}

      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Truck size={18} className="text-brand-green" />Novo lote</CardTitle><CardDescription>Cria um lote de colheita ligado à parcela/ciclo.</CardDescription></CardHeader>
          <CardContent>
            <form onSubmit={create} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1"><Label>Parcela</Label><Select value={form.parcel_id} onChange={(e) => setForm({ ...form, parcel_id: e.target.value, crop_cycle_id: "" })} required><option value="">Seleccionar</option>{parcels.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></div>
                <div className="space-y-1"><Label>Ciclo (opcional)</Label><Select value={form.crop_cycle_id} onChange={(e) => setForm({ ...form, crop_cycle_id: e.target.value })}><option value="">Sem ciclo</option>{parcelCycles.map((c) => <option key={c.id} value={c.id}>{c.crop_name} ({c.status})</option>)}</Select></div>
                <div className="space-y-1"><Label>Código do lote</Label><Input value={form.batch_code} onChange={(e) => setForm({ ...form, batch_code: e.target.value })} placeholder="HB-2026-001" required /></div>
                <div className="space-y-1"><Label>Data colheita</Label><Input type="date" value={form.harvest_date} onChange={(e) => setForm({ ...form, harvest_date: e.target.value })} required /></div>
                <div className="space-y-1"><Label>Quantidade</Label><Input type="number" min="0" step="0.01" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></div>
                <div className="space-y-1"><Label>Unidade</Label><Input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></div>
                <div className="space-y-1"><Label>Estado</Label><Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="planned">Planeado</option><option value="harvested">Colhido</option><option value="in_transit">Em transporte</option><option value="delivered">Entregue</option></Select></div>
                <div className="space-y-1"><Label>Destino</Label><Input value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} placeholder="Armazém / cliente" /></div>
              </div>
              <Button type="submit" disabled={!form.parcel_id}>Criar lote</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Lotes registados</CardTitle><CardDescription>Dados reais da base de dados.</CardDescription></CardHeader>
          <CardContent>
            {loading ? <p className="text-sm text-brand-muted">A carregar...</p> : batches.length === 0 ? <p className="text-sm text-brand-muted">Sem lotes.</p> : (
              <div className="overflow-x-auto"><table className="min-w-full text-sm"><thead><tr className="border-b border-brand-line text-left text-xs uppercase tracking-wide text-brand-muted"><th className="py-2 pr-3">Lote</th><th className="py-2 pr-3">Parcela</th><th className="py-2 pr-3">Ciclo</th><th className="py-2 pr-3">Qtd</th><th className="py-2 pr-3">Estado</th></tr></thead><tbody>
                {batches.map((b) => (
                  <tr key={b.id} className={`border-b border-brand-line/70 cursor-pointer ${selectedBatchId===b.id?"bg-brand-surface":""}`} onClick={()=>setSelectedBatchId(b.id)}><td className="py-2 pr-3"><div className="font-medium text-brand-ink">{b.batch_code}</div><div className="text-xs text-brand-muted">{formatDate(b.harvest_date)}</div></td><td className="py-2 pr-3">{parcelName(b.parcel_id)}</td><td className="py-2 pr-3">{cycleName(b.crop_cycle_id)}</td><td className="py-2 pr-3">{b.quantity ?? "—"} {b.unit}</td><td className="py-2 pr-3"><div className="flex items-center gap-2"><Badge tone={b.status === "delivered" ? "green" : b.status === "planned" ? "gold" : "muted"}>{b.status}</Badge><select className="rounded border border-brand-line bg-white px-2 py-1 text-xs" value={b.status} onChange={(e)=>{e.stopPropagation(); setStatus(b.id, e.target.value);}} onClick={(e)=>e.stopPropagation()}><option value="planned">planned</option><option value="harvested">harvested</option><option value="in_transit">in_transit</option><option value="delivered">delivered</option><option value="cancelled">cancelled</option></select></div></td></tr>
                ))}
              </tbody></table></div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Eventos do lote</CardTitle><CardDescription>Rastreabilidade simples por lote (eventos reais).</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <Label>Lote seleccionado</Label>
            <Select value={selectedBatchId} onChange={(e)=>setSelectedBatchId(e.target.value)}>
              <option value="">Seleccionar lote</option>
              {batches.map((b)=><option key={b.id} value={b.id}>{b.batch_code}</option>)}
            </Select>
          </div>
          {selectedBatchId && (
            <form onSubmit={addEvent} className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1"><Label>Tipo</Label><Select value={eventForm.event_type} onChange={(e)=>setEventForm({...eventForm,event_type:e.target.value})}><option value="harvested">Colhido</option><option value="weighed">Pesado</option><option value="loaded">Carregado</option><option value="in_transit">Em transporte</option><option value="delivered">Entregue</option><option value="note">Nota</option></Select></div>
              <div className="space-y-1"><Label>Data/hora</Label><Input type="datetime-local" value={eventForm.event_time} onChange={(e)=>setEventForm({...eventForm,event_time:e.target.value})} required /></div>
              <div className="space-y-1"><Label>Local</Label><Input value={eventForm.location} onChange={(e)=>setEventForm({...eventForm,location:e.target.value})} /></div>
              <div className="space-y-1"><Label>Notas</Label><Input value={eventForm.notes} onChange={(e)=>setEventForm({...eventForm,notes:e.target.value})} /></div>
              <div className="sm:col-span-2"><Button type="submit" size="sm">Adicionar evento</Button></div>
            </form>
          )}
          <div className="space-y-2">
            {events.length === 0 ? <p className="text-sm text-brand-muted">Sem eventos.</p> : events.map((ev)=>(
              <div key={ev.id} className="rounded border border-brand-line p-3 text-sm"><div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2"><Badge tone="muted">{ev.event_type}</Badge><span className="text-brand-ink">{ev.location || "—"}</span></div><span className="text-xs text-brand-muted">{formatDate(ev.event_time)}</span></div>{ev.notes && <p className="mt-1 text-xs text-brand-muted">{ev.notes}</p>}</div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
