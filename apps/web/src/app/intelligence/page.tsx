"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Bell, BrainCircuit, Download, RefreshCw } from "lucide-react";
import { api } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function IntelligencePage() {
  const [data, setData] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    setLoading(true); setError(null);
    try {
      const [s, n] = await Promise.all([api.intelligenceSummary(), api.listNotifications()]);
      setData(s); setNotifications(n);
    } catch (e) { setError(e instanceof Error ? e.message : "Falha ao carregar."); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function sync() {
    try { const r = await api.syncNotifications(); setMsg(`Notificações sincronizadas (${r.created} novas).`); await load(); } catch (e) { setMsg(e instanceof Error ? e.message : "Erro."); }
  }
  async function markRead(id: string) {
    try { await api.markNotificationRead(id); await load(); } catch {}
  }

  const tone = (s: string) => s === "critical" ? "danger" : s === "warning" ? "gold" : "muted";
  const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
  const token = typeof window !== "undefined" ? (localStorage.getItem("tecagro_token") || "") : "";

  function exportCsv(path: string) {
    // simple open with token via fetch+blob
    fetch(`${apiBase}${path}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.blob()).then(blob => { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = path.split('/').pop() || 'export.csv'; a.click(); URL.revokeObjectURL(url); });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-brand-green">Inteligência (Fase 9/10)</p>
          <h2 className="mt-1 text-2xl font-semibold text-brand-ink">Centro de inteligência</h2>
          <p className="mt-1 text-sm text-brand-muted">Regras transparentes + notificações persistidas + exportações.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => exportCsv('/reports/harvest-batches.csv')}><Download size={16}/>Harvest CSV</Button>
          <Button variant="secondary" onClick={() => exportCsv('/reports/postharvest-lots.csv')}><Download size={16}/>Post-harvest CSV</Button>
          <Button variant="secondary" onClick={load} disabled={loading}><RefreshCw size={16} className={loading ? "animate-spin" : ""} />Actualizar</Button>
        </div>
      </div>

      {error && <div className="flex items-center gap-2 rounded-lg border border-[#f0d6d2] bg-[#fbefed] px-4 py-3 text-sm text-[#8f3d33]"><AlertCircle size={16} />{error}</div>}
      {msg && <div className="rounded-lg border border-brand-line bg-white px-4 py-3 text-sm text-brand-muted">{msg}</div>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {data?.metrics && Object.entries(data.metrics).map(([k, v]) => (
          <Card key={k}><CardContent className="p-4"><div className="text-xs uppercase tracking-wide text-brand-muted">{k.replaceAll("_", " ")}</div><div className="mt-2 text-2xl font-semibold text-brand-ink">{String(v)}</div></CardContent></Card>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><BrainCircuit size={18} className="text-brand-green" />Alertas e recomendações</CardTitle><CardDescription>Gerados por regras explicáveis a partir dos dados registados.</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            {loading ? <p className="text-sm text-brand-muted">A carregar...</p> : (data?.insights || []).map((ins: any, idx: number) => (
              <div key={idx} className="rounded-lg border border-brand-line p-3">
                <div className="flex items-center gap-2"><Badge tone={tone(ins.severity) as any}>{ins.severity}</Badge><span className="font-medium text-brand-ink">{ins.title}</span></div>
                <p className="mt-1 text-sm text-brand-muted">{ins.message}</p>
                <p className="mt-1 text-xs text-brand-muted">Fonte: {ins.source}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4"><div><CardTitle className="flex items-center gap-2"><Bell size={18} className="text-brand-green" />Notificações</CardTitle><CardDescription>Persistidas na BD (sync a partir das regras).</CardDescription></div><Button size="sm" variant="secondary" onClick={sync}>Sincronizar</Button></CardHeader>
          <CardContent className="space-y-2 max-h-[360px] overflow-auto">
            {notifications.length === 0 ? <p className="text-sm text-brand-muted">Sem notificações.</p> : notifications.map((n:any)=>(
              <div key={n.id} className={`rounded border p-3 ${n.is_read ? "border-brand-line bg-white" : "border-[#eadfb8] bg-[#fffaf0]"}`}>
                <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2"><Badge tone={tone(n.severity) as any}>{n.severity}</Badge><span className="text-sm font-medium text-brand-ink">{n.title}</span></div>{!n.is_read && <button className="text-xs text-brand-green hover:underline" onClick={()=>markRead(n.id)}>Marcar lida</button>}</div>
                <p className="mt-1 text-xs text-brand-muted">{n.message}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Regras activas</CardTitle><CardDescription>Transparência do motor de regras (v1).</CardDescription></CardHeader>
        <CardContent className="space-y-2">
          {(data?.rules || []).map((r: string, i: number) => <div key={i} className="rounded border border-brand-line bg-brand-surface px-3 py-2 text-sm text-brand-muted">{r}</div>)}
          {data?.generated_at && <p className="text-xs text-brand-muted pt-2">Gerado em: {new Date(data.generated_at).toLocaleString()}</p>}
        </CardContent>
      </Card>
    </div>
  );
}
