"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Activity, ArrowRight, Database, MapPinned, Sprout, Tractor, AlertCircle } from "lucide-react";
import { api } from "@/lib/api";
import type { Farm, HealthStatus, Parcel } from "@/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BaseMap } from "@/components/map/base-map";
import { formatDate } from "@/lib/utils";

export default function OverviewPage() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [healthRes, farmsRes, parcelsRes] = await Promise.all([
        api.getHealth(),
        api.listFarms(),
        api.listParcels(),
      ]);
      setHealth(healthRes);
      setFarms(farmsRes);
      setParcels(parcelsRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao carregar dados.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const stats = useMemo(() => {
    const totalArea = farms.reduce((acc, f) => acc + (Number(f.area_ha) || 0), 0);
    const parcelsWithGeometry = parcels.filter((p) => p.geometry).length;
    return {
      farms: farms.length,
      parcels: parcels.length,
      totalArea,
      parcelsWithGeometry,
    };
  }, [farms, parcels]);

  const recentFarms = farms.slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-brand-green">Fundação operacional</p>
          <h2 className="mt-1 text-2xl font-semibold text-brand-ink">Ecossistema agrícola integrado</h2>
          <p className="mt-1 max-w-2xl text-sm text-brand-muted">
            Visão consolidada da base técnica do TECAGRO: estado da API, registos agrícolas e preparação geoespacial.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={load} disabled={loading}>
            {loading ? "A actualizar..." : "Actualizar"}
          </Button>
          <Link href="/farms">
            <Button>
              Gerir explorações <ArrowRight size={16} />
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-lg border border-[#f0d6d2] bg-[#fbefed] px-4 py-3 text-sm text-[#8f3d33]">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">Não foi possível ligar ao backend</p>
            <p className="mt-0.5 text-[#a14538]">{error}</p>
            <p className="mt-1 text-xs text-[#a14538]">Confirme que a API está a correr em <code className="rounded bg-white/70 px-1">http://localhost:8000</code> e que a base de dados está disponível.</p>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="py-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-brand-muted">Estado da API</p>
                <p className="mt-2 text-2xl font-semibold text-brand-ink">
                  {loading ? "—" : health?.status === "ok" ? "Operacional" : "Degradado"}
                </p>
                <p className="mt-1 text-xs text-brand-muted">
                  {health ? `${health.service} · ${health.environment}` : "Sem ligação"}
                </p>
              </div>
              <div className="rounded-lg bg-[#edf4ef] p-2.5 text-brand-green">
                <Activity size={20} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="py-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-brand-muted">Explorações registadas</p>
                <p className="mt-2 text-2xl font-semibold text-brand-ink">{loading ? "—" : stats.farms}</p>
                <p className="mt-1 text-xs text-brand-muted">{stats.totalArea.toLocaleString("pt-AO", { maximumFractionDigits: 2 })} ha totais</p>
              </div>
              <div className="rounded-lg bg-[#edf4ef] p-2.5 text-brand-green">
                <MapPinned size={20} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="py-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-brand-muted">Parcelas</p>
                <p className="mt-2 text-2xl font-semibold text-brand-ink">{loading ? "—" : stats.parcels}</p>
                <p className="mt-1 text-xs text-brand-muted">{stats.parcelsWithGeometry} com geometria</p>
              </div>
              <div className="rounded-lg bg-[#f8f3e3] p-2.5 text-[#9a7420]">
                <Sprout size={20} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="py-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-brand-muted">Base de dados</p>
                <p className="mt-2 text-2xl font-semibold text-brand-ink">
                  {loading ? "—" : health?.database === "ok" ? "Ligada" : "Indisponível"}
                </p>
                <p className="mt-1 text-xs text-brand-muted">PostgreSQL + PostGIS</p>
              </div>
              <div className="rounded-lg bg-[#edf4ef] p-2.5 text-brand-green">
                <Database size={20} />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle>Contexto geoespacial</CardTitle>
              <CardDescription>
                Mapa base para visualização territorial. As geometrias das parcelas ficam preparadas na base de dados (PostGIS).
              </CardDescription>
            </div>
            <Badge tone="green">MapLibre</Badge>
          </CardHeader>
          <div className="h-[360px] border-t border-brand-line">
            <BaseMap className="h-full w-full" center={[17.5, -12.2]} zoom={4.3} />
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Estado dos módulos</CardTitle>
            <CardDescription>Fundação implementada e áreas preparadas para evolução.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              { name: "API & Base de dados", status: "Operacional (base)", tone: "green" as const },
              { name: "Explorações/Parcelas/Ciclos", status: "Integrado", tone: "green" as const },
              { name: "Satélite & Clima", status: "Integrado (sample/manual)", tone: "green" as const },
              { name: "Scanner CV", status: "Experimental (baseline)", tone: "gold" as const },
              { name: "Colheita & Pós-colheita", status: "Integrado (base)", tone: "green" as const },
              { name: "Mercado & Stock", status: "Integrado (base)", tone: "green" as const },
            ].map((item) => (
              <div key={item.name} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className={`h-2 w-2 rounded-full ${item.tone === "green" ? "bg-brand-green" : item.tone === "gold" ? "bg-[#D4A84B]" : "bg-[#b7c5bc]"}`} />
                  <span className="text-sm text-brand-ink">{item.name}</span>
                </div>
                <Badge tone={item.tone}>{item.status}</Badge>
              </div>
            ))}
            <div className="rounded-lg bg-brand-surface p-4 mt-4">
              <p className="text-xs font-medium text-brand-forest">Próximo passo recomendado</p>
              <p className="mt-1 text-xs leading-relaxed text-brand-muted">
                Implementar autenticação, organizações/utilizadores reais e ciclos de cultura (Phase 1/2 da arquitetura).
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle>Explorações recentes</CardTitle>
            <CardDescription>Registos reais obtidos da API.</CardDescription>
          </div>
          <Link href="/farms" className="text-sm font-medium text-brand-green hover:underline">
            Ver todas
          </Link>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-10 text-center text-sm text-brand-muted">A carregar dados...</div>
          ) : recentFarms.length === 0 ? (
            <div className="rounded-lg border border-dashed border-brand-line bg-brand-surface px-6 py-10 text-center">
              <Tractor className="mx-auto text-brand-muted" size={28} />
              <p className="mt-3 text-sm font-medium text-brand-ink">Nenhuma exploração registada</p>
              <p className="mt-1 text-sm text-brand-muted">Crie a primeira exploração para validar o fluxo autenticado frontend → API → PostgreSQL.</p>
              <div className="mt-4">
                <Link href="/farms">
                  <Button size="sm">Criar exploração</Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-brand-line text-left text-xs uppercase tracking-wide text-brand-muted">
                    <th className="py-3 pr-4 font-medium">Nome</th>
                    <th className="py-3 pr-4 font-medium">Localização</th>
                    <th className="py-3 pr-4 font-medium">Província</th>
                    <th className="py-3 pr-4 font-medium">Área</th>
                    <th className="py-3 pr-4 font-medium">Criada em</th>
                  </tr>
                </thead>
                <tbody>
                  {recentFarms.map((farm) => (
                    <tr key={farm.id} className="border-b border-brand-line/70 last:border-0">
                      <td className="py-3 pr-4 font-medium text-brand-ink">{farm.name}</td>
                      <td className="py-3 pr-4 text-brand-muted">{farm.location || "—"}</td>
                      <td className="py-3 pr-4 text-brand-muted">{farm.province || "—"}</td>
                      <td className="py-3 pr-4 text-brand-muted">
                        {farm.area_ha ? `${Number(farm.area_ha).toLocaleString("pt-AO", { maximumFractionDigits: 2 })} ha` : "—"}
                      </td>
                      <td className="py-3 pr-4 text-brand-muted">{formatDate(farm.created_at)}</td>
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
