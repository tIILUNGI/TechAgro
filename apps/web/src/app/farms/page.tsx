"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, RefreshCw, AlertCircle, MapPinned, Layers3, Sprout } from "lucide-react";
import { api } from "@/lib/api";
import type { Crop, CropCycle, Farm, FieldActivity, FieldObservation, Organization, Parcel } from "@/types";
import { useAuth } from "@/components/auth/auth-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { formatArea } from "@/lib/utils";
import { ParcelGeometryEditor } from "@/components/map/parcel-geometry-editor";

export default function FarmsPage() {
  const { user } = useAuth();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [cycles, setCycles] = useState<CropCycle[]>([]);
  const [observations, setObservations] = useState<FieldObservation[]>([]);
  const [crops, setCrops] = useState<Crop[]>([]);
  const [activities, setActivities] = useState<FieldActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [farmForm, setFarmForm] = useState({ organization_id: "", name: "", location: "", province: "", area_ha: "", description: "" });
  const [farmSaving, setFarmSaving] = useState(false);
  const [farmError, setFarmError] = useState<string | null>(null);
  const [farmSuccess, setFarmSuccess] = useState<string | null>(null);

  const [parcelForm, setParcelForm] = useState({ farm_id: "", name: "", area_ha: "", soil_type: "" });
  const [parcelSaving, setParcelSaving] = useState(false);
  const [parcelError, setParcelError] = useState<string | null>(null);
  const [parcelSuccess, setParcelSuccess] = useState<string | null>(null);

  const [cycleForm, setCycleForm] = useState({ parcel_id: "", crop_id: "", crop_name: "", variety: "", season: "", status: "planned", start_date: "", expected_yield_tons: "" });
  const [cycleSaving, setCycleSaving] = useState(false);
  const [cycleError, setCycleError] = useState<string | null>(null);
  const [cycleSuccess, setCycleSuccess] = useState<string | null>(null);

  const [editingParcelId, setEditingParcelId] = useState<string | null>(null);
  const [parcelEdit, setParcelEdit] = useState<{ name: string; soil_type: string; area_ha: string; geometryObj: { type: "Polygon"; coordinates: number[][][] } | null }>({ name: "", soil_type: "", area_ha: "", geometryObj: null });
  const [parcelEditSaving, setParcelEditSaving] = useState(false);
  const [parcelEditMsg, setParcelEditMsg] = useState<string | null>(null);

  const [obsForm, setObsForm] = useState({ parcel_id: "", observed_at: "", observation_type: "general", severity: "info", notes: "" });
  const [obsSaving, setObsSaving] = useState(false);
  const [obsMsg, setObsMsg] = useState<string | null>(null);

  const [cropForm, setCropForm] = useState({ name: "", variety: "" });
  const [cropMsg, setCropMsg] = useState<string | null>(null);
  const [actForm, setActForm] = useState({ parcel_id: "", activity_type: "irrigation", title: "", status: "planned", scheduled_date: "", notes: "" });
  const [actMsg, setActMsg] = useState<string | null>(null);

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [orgsRes, farmsRes, parcelsRes, cyclesRes, obsRes, cropsRes, actRes] = await Promise.all([
        api.listOrganizations(),
        api.listFarms(),
        api.listParcels(),
        api.listCropCycles(),
        api.listFieldObservations(),
        api.listCrops(),
        api.listFieldActivities(),
      ]);
      setOrganizations(orgsRes);
      setFarms(farmsRes);
      setParcels(parcelsRes);
      setCycles(cyclesRes);
      setObservations(obsRes);
      setCrops(cropsRes);
      setActivities(actRes);

      const defaultOrg = user?.organization_id || orgsRes[0]?.id || "";
      setFarmForm((prev) => ({ ...prev, organization_id: prev.organization_id || defaultOrg }));
      setParcelForm((prev) => ({ ...prev, farm_id: prev.farm_id || farmsRes[0]?.id || "" }));
      setCycleForm((prev) => ({ ...prev, parcel_id: prev.parcel_id || parcelsRes[0]?.id || "" }));
      setObsForm((prev) => ({ ...prev, parcel_id: prev.parcel_id || parcelsRes[0]?.id || "" }));
      setActForm((prev) => ({ ...prev, parcel_id: prev.parcel_id || parcelsRes[0]?.id || "" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao carregar dados.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadAll(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [user?.organization_id]);

  const parcelsByFarm = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of parcels) map.set(p.farm_id, (map.get(p.farm_id) || 0) + 1);
    return map;
  }, [parcels]);

  async function handleCreateFarm(e: React.FormEvent) {
    e.preventDefault();
    setFarmSaving(true); setFarmError(null); setFarmSuccess(null);
    try {
      if (!farmForm.organization_id) throw new Error("Organização não encontrada para o utilizador.");
      const created = await api.createFarm({
        organization_id: farmForm.organization_id,
        name: farmForm.name.trim(),
        location: farmForm.location.trim() || undefined,
        province: farmForm.province.trim() || undefined,
        area_ha: farmForm.area_ha ? Number(farmForm.area_ha) : undefined,
        description: farmForm.description.trim() || undefined,
      });
      setFarmForm((prev) => ({ ...prev, name: "", location: "", province: "", area_ha: "", description: "" }));
      setFarmSuccess(`Exploração "${created.name}" criada com sucesso.`);
      await loadAll();
      setParcelForm((prev) => ({ ...prev, farm_id: prev.farm_id || created.id }));
    } catch (err) { setFarmError(err instanceof Error ? err.message : "Falha ao criar exploração."); }
    finally { setFarmSaving(false); }
  }

  async function handleCreateParcel(e: React.FormEvent) {
    e.preventDefault();
    setParcelSaving(true); setParcelError(null); setParcelSuccess(null);
    try {
      const created = await api.createParcel({
        farm_id: parcelForm.farm_id,
        name: parcelForm.name.trim(),
        area_ha: parcelForm.area_ha ? Number(parcelForm.area_ha) : undefined,
        soil_type: parcelForm.soil_type.trim() || undefined,
      });
      setParcelForm((prev) => ({ ...prev, name: "", area_ha: "", soil_type: "" }));
      setParcelSuccess(`Parcela "${created.name}" criada com sucesso.`);
      await loadAll();
      setCycleForm((prev) => ({ ...prev, parcel_id: prev.parcel_id || created.id }));
    } catch (err) { setParcelError(err instanceof Error ? err.message : "Falha ao criar parcela."); }
    finally { setParcelSaving(false); }
  }

  async function handleCreateCycle(e: React.FormEvent) {
    e.preventDefault();
    setCycleSaving(true); setCycleError(null); setCycleSuccess(null);
    try {
      const created = await api.createCropCycle({
        parcel_id: cycleForm.parcel_id,
        crop_id: cycleForm.crop_id || undefined,
        crop_name: cycleForm.crop_name.trim(),
        variety: cycleForm.variety.trim() || undefined,
        season: cycleForm.season.trim() || undefined,
        status: cycleForm.status,
        start_date: cycleForm.start_date || undefined,
        expected_yield_tons: cycleForm.expected_yield_tons ? Number(cycleForm.expected_yield_tons) : undefined,
      });
      setCycleForm((prev) => ({ ...prev, crop_id: "", crop_name: "", variety: "", season: "", start_date: "", expected_yield_tons: "" }));
      setCycleSuccess(`Ciclo "${created.crop_name}" criado com sucesso.`);
      await loadAll();
    } catch (err) { setCycleError(err instanceof Error ? err.message : "Falha ao criar ciclo."); }
    finally { setCycleSaving(false); }
  }

  function startEditParcel(parcel: Parcel) {
    setEditingParcelId(parcel.id);
    const geom = parcel.geometry && (parcel.geometry as any).type === "Polygon" ? (parcel.geometry as any) : null;
    setParcelEdit({
      name: parcel.name,
      soil_type: parcel.soil_type || "",
      area_ha: parcel.area_ha ? String(parcel.area_ha) : "",
      geometryObj: geom,
    });
    setParcelEditMsg(null);
  }

  async function saveParcelEdit() {
    if (!editingParcelId) return;
    setParcelEditSaving(true); setParcelEditMsg(null);
    try {
      await api.updateParcel(editingParcelId, {
        name: parcelEdit.name.trim() || undefined,
        soil_type: parcelEdit.soil_type.trim() || undefined,
        area_ha: parcelEdit.area_ha ? Number(parcelEdit.area_ha) : undefined,
        geometry: parcelEdit.geometryObj, // null clears geometry
      });
      setParcelEditMsg("Parcela actualizada.");
      setEditingParcelId(null);
      await loadAll();
    } catch (err) {
      setParcelEditMsg(err instanceof Error ? err.message : "Falha ao actualizar parcela.");
    } finally { setParcelEditSaving(false); }
  }

  async function updateCycleStatus(id: string, status: string) {
    try {
      await api.updateCropCycle(id, { status });
      await loadAll();
    } catch (err) {
      setCycleError(err instanceof Error ? err.message : "Falha ao actualizar ciclo.");
    }
  }

  async function handleCreateObservation(e: React.FormEvent) {
    e.preventDefault();
    setObsSaving(true); setObsMsg(null);
    try {
      await api.createFieldObservation({ ...obsForm, notes: obsForm.notes.trim() });
      setObsForm((prev) => ({ ...prev, notes: "" }));
      setObsMsg("Observação registada.");
      await loadAll();
    } catch (err) { setObsMsg(err instanceof Error ? err.message : "Falha ao registar observação."); }
    finally { setObsSaving(false); }
  }

  async function handleCreateCrop(e: React.FormEvent) {
    e.preventDefault(); setCropMsg(null);
    try {
      await api.createCrop({ name: cropForm.name.trim(), variety: cropForm.variety.trim() || undefined });
      setCropForm({ name: "", variety: "" }); setCropMsg("Cultura registada.");
      await loadAll();
    } catch (err) { setCropMsg(err instanceof Error ? err.message : "Falha ao criar cultura."); }
  }

  async function handleCreateActivity(e: React.FormEvent) {
    e.preventDefault(); setActMsg(null);
    try {
      await api.createFieldActivity({ ...actForm, title: actForm.title.trim(), notes: actForm.notes.trim() || undefined, scheduled_date: actForm.scheduled_date || undefined });
      setActForm((p) => ({ ...p, title: "", notes: "" })); setActMsg("Actividade registada.");
      await loadAll();
    } catch (err) { setActMsg(err instanceof Error ? err.message : "Falha ao criar actividade."); }
  }

  async function markActivityDone(id: string) {
    try { await api.updateFieldActivity(id, { status: "done" }); await loadAll(); } catch (err) { setActMsg(err instanceof Error ? err.message : "Falha ao actualizar actividade."); }
  }

  const selectedFarm = farms.find((f) => f.id === parcelForm.farm_id) || null;
  const activeOrg = organizations.find((o) => o.id === (farmForm.organization_id || user?.organization_id));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-brand-green">Gestão de base</p>
          <h2 className="mt-1 text-2xl font-semibold text-brand-ink">Explorações, parcelas e ciclos</h2>
          <p className="mt-1 max-w-2xl text-sm text-brand-muted">
            Registo real ligado à API FastAPI e à base de dados PostgreSQL/PostGIS.
            {activeOrg ? <span className="text-brand-ink"> Organização: <span className="font-medium">{activeOrg.name}</span>.</span> : null}
          </p>
        </div>
        <Button variant="secondary" onClick={loadAll} disabled={loading}><RefreshCw size={16} className={loading ? "animate-spin" : ""} />Actualizar</Button>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-lg border border-[#f0d6d2] bg-[#fbefed] px-4 py-3 text-sm text-[#8f3d33]">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <div><p className="font-medium">Erro de comunicação</p><p className="mt-0.5">{error}</p></div>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><MapPinned size={18} className="text-brand-green" />Nova exploração</CardTitle>
            <CardDescription>Cria um registo real de exploração agrícola na sua organização.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateFarm} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="farm-org">Organização</Label>
                <Select id="farm-org" value={farmForm.organization_id} onChange={(e) => setFarmForm({ ...farmForm, organization_id: e.target.value })} required disabled={user?.role !== "super_admin"}>
                  <option value="">Seleccionar organização</option>
                  {organizations.map((org) => (<option key={org.id} value={org.id}>{org.name}</option>))}
                </Select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="farm-name">Nome da exploração *</Label><Input id="farm-name" value={farmForm.name} onChange={(e) => setFarmForm({ ...farmForm, name: e.target.value })} required /></div>
                <div className="space-y-2"><Label htmlFor="farm-province">Província</Label><Input id="farm-province" value={farmForm.province} onChange={(e) => setFarmForm({ ...farmForm, province: e.target.value })} /></div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="farm-location">Localização</Label><Input id="farm-location" value={farmForm.location} onChange={(e) => setFarmForm({ ...farmForm, location: e.target.value })} /></div>
                <div className="space-y-2"><Label htmlFor="farm-area">Área (ha)</Label><Input id="farm-area" type="number" min="0" step="0.01" value={farmForm.area_ha} onChange={(e) => setFarmForm({ ...farmForm, area_ha: e.target.value })} /></div>
              </div>
              <div className="space-y-2"><Label htmlFor="farm-desc">Descrição</Label><Input id="farm-desc" value={farmForm.description} onChange={(e) => setFarmForm({ ...farmForm, description: e.target.value })} /></div>
              {farmError && <p className="text-sm text-[#a14538]">{farmError}</p>}
              {farmSuccess && <p className="text-sm text-brand-green">{farmSuccess}</p>}
              <Button type="submit" disabled={farmSaving || !farmForm.organization_id}><Plus size={16} />{farmSaving ? "A guardar..." : "Criar exploração"}</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Layers3 size={18} className="text-brand-green" />Nova parcela</CardTitle>
            <CardDescription>Cria uma parcela associada a uma exploração (geometria PostGIS preparada).</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateParcel} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="parcel-farm">Exploração</Label>
                <Select id="parcel-farm" value={parcelForm.farm_id} onChange={(e) => setParcelForm({ ...parcelForm, farm_id: e.target.value })} required>
                  <option value="">Seleccionar exploração</option>
                  {farms.map((farm) => (<option key={farm.id} value={farm.id}>{farm.name}</option>))}
                </Select>
                {selectedFarm && <p className="text-xs text-brand-muted">Organização: {organizations.find((o) => o.id === selectedFarm.organization_id)?.name || "—"}</p>}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="parcel-name">Nome da parcela *</Label><Input id="parcel-name" value={parcelForm.name} onChange={(e) => setParcelForm({ ...parcelForm, name: e.target.value })} required /></div>
                <div className="space-y-2"><Label htmlFor="parcel-area">Área (ha)</Label><Input id="parcel-area" type="number" min="0" step="0.01" value={parcelForm.area_ha} onChange={(e) => setParcelForm({ ...parcelForm, area_ha: e.target.value })} /></div>
              </div>
              <div className="space-y-2"><Label htmlFor="parcel-soil">Tipo de solo</Label><Input id="parcel-soil" value={parcelForm.soil_type} onChange={(e) => setParcelForm({ ...parcelForm, soil_type: e.target.value })} /></div>
              {parcelError && <p className="text-sm text-[#a14538]">{parcelError}</p>}
              {parcelSuccess && <p className="text-sm text-brand-green">{parcelSuccess}</p>}
              <Button type="submit" disabled={parcelSaving || farms.length === 0}><Plus size={16} />{parcelSaving ? "A guardar..." : "Criar parcela"}</Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div><CardTitle>Explorações</CardTitle><CardDescription>Lista real proveniente de <code className="text-xs">GET /api/v1/farms</code>.</CardDescription></div>
            <Badge tone="green">{farms.length} registos</Badge>
          </CardHeader>
          <CardContent>
            {loading ? <p className="py-8 text-center text-sm text-brand-muted">A carregar...</p> : farms.length === 0 ? <div className="rounded-lg border border-dashed border-brand-line bg-brand-surface px-6 py-8 text-center text-sm text-brand-muted">Nenhuma exploração registada.</div> : (
              <div className="overflow-x-auto"><table className="min-w-full text-sm"><thead><tr className="border-b border-brand-line text-left text-xs uppercase tracking-wide text-brand-muted"><th className="py-3 pr-4 font-medium">Nome</th><th className="py-3 pr-4 font-medium">Localização</th><th className="py-3 pr-4 font-medium">Área</th><th className="py-3 pr-4 font-medium">Parcelas</th></tr></thead><tbody>
                {farms.map((farm) => (<tr key={farm.id} className="border-b border-brand-line/70 last:border-0"><td className="py-3 pr-4"><div className="font-medium text-brand-ink">{farm.name}</div><div className="text-xs text-brand-muted">{farm.province || "Sem província"}</div></td><td className="py-3 pr-4 text-brand-muted">{farm.location || "—"}</td><td className="py-3 pr-4 text-brand-muted">{formatArea(farm.area_ha)}</td><td className="py-3 pr-4 text-brand-muted">{parcelsByFarm.get(farm.id) || 0}</td></tr>))}
              </tbody></table></div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div><CardTitle>Parcelas</CardTitle><CardDescription>Lista real proveniente de <code className="text-xs">GET /api/v1/parcels</code>.</CardDescription></div>
            <Badge tone="gold">{parcels.length} registos</Badge>
          </CardHeader>
          <CardContent>
            {loading ? <p className="py-8 text-center text-sm text-brand-muted">A carregar...</p> : parcels.length === 0 ? <div className="rounded-lg border border-dashed border-brand-line bg-brand-surface px-6 py-8 text-center text-sm text-brand-muted">Nenhuma parcela registada.</div> : (
              <div className="overflow-x-auto"><table className="min-w-full text-sm"><thead><tr className="border-b border-brand-line text-left text-xs uppercase tracking-wide text-brand-muted"><th className="py-3 pr-4 font-medium">Parcela</th><th className="py-3 pr-4 font-medium">Exploração</th><th className="py-3 pr-4 font-medium">Solo</th><th className="py-3 pr-4 font-medium">Área</th><th className="py-3 pr-4 font-medium">Acções</th></tr></thead><tbody>
                {parcels.map((parcel) => { const farm = farms.find((f) => f.id === parcel.farm_id); return (<tr key={parcel.id} className="border-b border-brand-line/70 last:border-0"><td className="py-3 pr-4"><div className="font-medium text-brand-ink">{parcel.name}</div><div className="text-xs text-brand-muted">{parcel.geometry ? "Geometria registada" : "Sem geometria"}</div></td><td className="py-3 pr-4 text-brand-muted">{farm?.name || "—"}</td><td className="py-3 pr-4 text-brand-muted">{parcel.soil_type || "—"}</td><td className="py-3 pr-4 text-brand-muted">{formatArea(parcel.area_ha)}</td><td className="py-3 pr-4"><Button variant="secondary" size="sm" onClick={() => startEditParcel(parcel)}>Editar</Button></td></tr>); })}
              </tbody></table></div>
            )}
            {editingParcelId && (
              <div className="mt-4 rounded-lg border border-brand-line bg-brand-surface p-4 space-y-3">
                <p className="text-sm font-medium text-brand-ink">Editar parcela</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1"><Label>Nome</Label><Input value={parcelEdit.name} onChange={(e) => setParcelEdit({ ...parcelEdit, name: e.target.value })} /></div>
                  <div className="space-y-1"><Label>Solo</Label><Input value={parcelEdit.soil_type} onChange={(e) => setParcelEdit({ ...parcelEdit, soil_type: e.target.value })} /></div>
                  <div className="space-y-1"><Label>Área (ha)</Label><Input type="number" min="0" step="0.01" value={parcelEdit.area_ha} onChange={(e) => setParcelEdit({ ...parcelEdit, area_ha: e.target.value })} /></div>
                </div>
                {(() => {
                  const p = parcels.find((x) => x.id === editingParcelId);
                  const pCycles = cycles.filter((c) => c.parcel_id === editingParcelId).slice(0,3);
                  const pActs = activities.filter((a) => a.parcel_id === editingParcelId).slice(0,3);
                  const pObs = observations.filter((o) => o.parcel_id === editingParcelId).slice(0,3);
                  if (!p) return null;
                  return (
                    <div className="rounded-md border border-brand-line bg-white p-3 text-xs text-brand-muted space-y-1">
                      <div className="font-medium text-brand-ink">Resumo da parcela</div>
                      <div>Geometria: {p.geometry ? "sim" : "não"} · Ciclos: {cycles.filter((c)=>c.parcel_id===p.id).length} · Actividades: {activities.filter((a)=>a.parcel_id===p.id).length} · Observações: {observations.filter((o)=>o.parcel_id===p.id).length}</div>
                      {pCycles.length>0 && <div>Últimos ciclos: {pCycles.map((c)=>c.crop_name).join(", ")}</div>}
                      {pActs.length>0 && <div>Actividades recentes: {pActs.map((a)=>a.title).join(", ")}</div>}
                      {pObs.length>0 && <div>Observações recentes: {pObs.map((o)=>o.observation_type).join(", ")}</div>}
                    </div>
                  );
                })()}
                <div className="space-y-1">
                  <Label>Geometria (mapa / PostGIS)</Label>
                  <ParcelGeometryEditor
                    value={parcelEdit.geometryObj}
                    onChange={(geom) => setParcelEdit((prev) => ({ ...prev, geometryObj: geom }))}
                  />
                </div>
                {parcelEditMsg && <p className="text-sm text-brand-muted">{parcelEditMsg}</p>}
                <div className="flex gap-2">
                  <Button size="sm" onClick={saveParcelEdit} disabled={parcelEditSaving}>{parcelEditSaving ? "A guardar..." : "Guardar"}</Button>
                  <Button size="sm" variant="secondary" onClick={() => setEditingParcelId(null)}>Cancelar</Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Sprout size={18} className="text-brand-green" />Novo ciclo de cultura</CardTitle>
            <CardDescription>Regista um ciclo agrícola real ligado a uma parcela.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateCycle} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="cycle-parcel">Parcela</Label>
                <Select id="cycle-parcel" value={cycleForm.parcel_id} onChange={(e) => setCycleForm({ ...cycleForm, parcel_id: e.target.value })} required>
                  <option value="">Seleccionar parcela</option>
                  {parcels.map((p) => { const farm = farms.find((f) => f.id === p.farm_id); return <option key={p.id} value={p.id}>{p.name} {farm ? `(${farm.name})` : ""}</option>; })}
                </Select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="crop-name">Cultura *</Label>
                  <Select id="crop-name" value={cycleForm.crop_id || (cycleForm.crop_name ? "__other__" : "")} onChange={(e) => {
                    const v = e.target.value;
                    if (v === "__other__") setCycleForm({ ...cycleForm, crop_id: "", crop_name: "" });
                    else {
                      const c = crops.find((x) => x.id === v);
                      setCycleForm({ ...cycleForm, crop_id: v, crop_name: c?.name || "", variety: c?.variety || cycleForm.variety });
                    }
                  }}>
                    <option value="">Seleccionar cultura</option>
                    {crops.map((c) => <option key={c.id} value={c.id}>{c.name}{c.variety ? ` (${c.variety})` : ""}</option>)}
                    <option value="__other__">Outra (escrever)</option>
                  </Select>
                  {(!crops.some((c) => c.name === cycleForm.crop_name) || cycleForm.crop_name === "") && (
                    <Input className="mt-2" value={cycleForm.crop_name} onChange={(e) => setCycleForm({ ...cycleForm, crop_name: e.target.value })} placeholder="Ex.: Milho" required />
                  )}
                </div>
                <div className="space-y-2"><Label htmlFor="variety">Variedade</Label><Input id="variety" value={cycleForm.variety} onChange={(e) => setCycleForm({ ...cycleForm, variety: e.target.value })} /></div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="season">Época</Label><Input id="season" value={cycleForm.season} onChange={(e) => setCycleForm({ ...cycleForm, season: e.target.value })} placeholder="Ex.: 2026-A" /></div>
                <div className="space-y-2"><Label htmlFor="status">Estado</Label>
                  <Select id="status" value={cycleForm.status} onChange={(e) => setCycleForm({ ...cycleForm, status: e.target.value })}>
                    <option value="planned">Planeado</option>
                    <option value="active">Activo</option>
                    <option value="harvested">Colhido</option>
                    <option value="closed">Encerrado</option>
                  </Select>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="start-date">Data início</Label><Input id="start-date" type="date" value={cycleForm.start_date} onChange={(e) => setCycleForm({ ...cycleForm, start_date: e.target.value })} /></div>
                <div className="space-y-2"><Label htmlFor="yield">Rendimento esperado (t)</Label><Input id="yield" type="number" min="0" step="0.01" value={cycleForm.expected_yield_tons} onChange={(e) => setCycleForm({ ...cycleForm, expected_yield_tons: e.target.value })} /></div>
              </div>
              {cycleError && <p className="text-sm text-[#a14538]">{cycleError}</p>}
              {cycleSuccess && <p className="text-sm text-brand-green">{cycleSuccess}</p>}
              <Button type="submit" disabled={cycleSaving || parcels.length === 0}><Plus size={16} />{cycleSaving ? "A guardar..." : "Criar ciclo"}</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div><CardTitle>Ciclos de cultura</CardTitle><CardDescription>Lista real proveniente de <code className="text-xs">GET /api/v1/crop-cycles</code>.</CardDescription></div>
            <Badge tone="green">{cycles.length} registos</Badge>
          </CardHeader>
          <CardContent>
            {loading ? <p className="py-8 text-center text-sm text-brand-muted">A carregar...</p> : cycles.length === 0 ? <div className="rounded-lg border border-dashed border-brand-line bg-brand-surface px-6 py-8 text-center text-sm text-brand-muted">Nenhum ciclo registado.</div> : (
              <div className="overflow-x-auto"><table className="min-w-full text-sm"><thead><tr className="border-b border-brand-line text-left text-xs uppercase tracking-wide text-brand-muted"><th className="py-3 pr-4 font-medium">Cultura</th><th className="py-3 pr-4 font-medium">Parcela</th><th className="py-3 pr-4 font-medium">Época</th><th className="py-3 pr-4 font-medium">Estado</th></tr></thead><tbody>
                {cycles.map((cycle) => { const parcel = parcels.find((p) => p.id === cycle.parcel_id); return (<tr key={cycle.id} className="border-b border-brand-line/70 last:border-0"><td className="py-3 pr-4"><div className="font-medium text-brand-ink">{cycle.crop_name}</div><div className="text-xs text-brand-muted">{cycle.variety || "Sem variedade"}</div></td><td className="py-3 pr-4 text-brand-muted">{parcel?.name || "—"}</td><td className="py-3 pr-4 text-brand-muted">{cycle.season || "—"}</td><td className="py-3 pr-4"><div className="flex items-center gap-2"><Badge tone={cycle.status === "active" ? "green" : cycle.status === "planned" ? "gold" : "muted"}>{cycle.status}</Badge><select className="rounded border border-brand-line bg-white px-2 py-1 text-xs" value={cycle.status} onChange={(e) => updateCycleStatus(cycle.id, e.target.value)}><option value="planned">planned</option><option value="active">active</option><option value="harvested">harvested</option><option value="closed">closed</option></select></div></td></tr>); })}
              </tbody></table></div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader><CardTitle>Catálogo de culturas</CardTitle><CardDescription>Registo simples por organização (base para padronizar ciclos).</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            <form onSubmit={handleCreateCrop} className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1"><Label>Nome</Label><Input value={cropForm.name} onChange={(e) => setCropForm({ ...cropForm, name: e.target.value })} placeholder="Milho" required /></div>
              <div className="space-y-1"><Label>Variedade (opcional)</Label><Input value={cropForm.variety} onChange={(e) => setCropForm({ ...cropForm, variety: e.target.value })} /></div>
              <div className="sm:col-span-2 flex items-center gap-3"><Button type="submit" size="sm">Adicionar cultura</Button>{cropMsg && <span className="text-xs text-brand-muted">{cropMsg}</span>}</div>
            </form>
            <div className="flex flex-wrap gap-2">{crops.map((c) => <Badge key={c.id} tone="green">{c.name}{c.variety ? ` (${c.variety})` : ""}</Badge>)}{crops.length === 0 && <p className="text-sm text-brand-muted">Sem culturas.</p>}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Actividades de campo</CardTitle><CardDescription>Planeamento e execução por parcela.</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            <form onSubmit={handleCreateActivity} className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1"><Label>Parcela</Label><Select value={actForm.parcel_id} onChange={(e) => setActForm({ ...actForm, parcel_id: e.target.value })} required><option value="">Seleccionar</option>{parcels.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></div>
              <div className="space-y-1"><Label>Tipo</Label><Select value={actForm.activity_type} onChange={(e) => setActForm({ ...actForm, activity_type: e.target.value })}><option value="planting">Plantio</option><option value="irrigation">Irrigação</option><option value="fertilization">Fertilização</option><option value="pest_control">Controlo pragas</option><option value="harvest">Colheita</option><option value="general">Geral</option></Select></div>
              <div className="space-y-1"><Label>Título</Label><Input value={actForm.title} onChange={(e) => setActForm({ ...actForm, title: e.target.value })} required /></div>
              <div className="space-y-1"><Label>Data prevista</Label><Input type="date" value={actForm.scheduled_date} onChange={(e) => setActForm({ ...actForm, scheduled_date: e.target.value })} /></div>
              <div className="sm:col-span-2 flex items-center gap-3"><Button type="submit" size="sm">Adicionar actividade</Button>{actMsg && <span className="text-xs text-brand-muted">{actMsg}</span>}</div>
            </form>
            <div className="space-y-2 max-h-[260px] overflow-auto">
              {activities.slice(0, 8).map((a) => { const p = parcels.find((x) => x.id === a.parcel_id); return (
                <div key={a.id} className="flex items-center justify-between gap-2 rounded border border-brand-line p-2 text-sm">
                  <div><div className="font-medium text-brand-ink">{a.title}</div><div className="text-xs text-brand-muted">{p?.name || "—"} · {a.activity_type} · {a.scheduled_date || "sem data"}</div></div>
                  <div className="flex items-center gap-2"><Badge tone={a.status === "done" ? "green" : "gold"}>{a.status}</Badge>{a.status !== "done" && <Button size="sm" variant="secondary" onClick={() => markActivityDone(a.id)}>Concluir</Button>}</div>
                </div>
              ); })}
              {activities.length === 0 && <p className="text-sm text-brand-muted">Sem actividades.</p>}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader><CardTitle>Nova observação de campo</CardTitle><CardDescription>Registo real de observação por parcela (GROW).</CardDescription></CardHeader>
          <CardContent>
            <form onSubmit={handleCreateObservation} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1"><Label>Parcela</Label><Select value={obsForm.parcel_id} onChange={(e) => setObsForm({ ...obsForm, parcel_id: e.target.value })} required><option value="">Seleccionar</option>{parcels.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></div>
                <div className="space-y-1"><Label>Data</Label><Input type="date" value={obsForm.observed_at} onChange={(e) => setObsForm({ ...obsForm, observed_at: e.target.value })} required /></div>
                <div className="space-y-1"><Label>Tipo</Label><Select value={obsForm.observation_type} onChange={(e) => setObsForm({ ...obsForm, observation_type: e.target.value })}><option value="general">Geral</option><option value="pest">Praga</option><option value="disease">Doença</option><option value="water_stress">Stress hídrico</option><option value="growth">Crescimento</option></Select></div>
                <div className="space-y-1"><Label>Severidade</Label><Select value={obsForm.severity} onChange={(e) => setObsForm({ ...obsForm, severity: e.target.value })}><option value="info">Info</option><option value="warning">Alerta</option><option value="critical">Crítico</option></Select></div>
              </div>
              <div className="space-y-1"><Label>Notas</Label><Input value={obsForm.notes} onChange={(e) => setObsForm({ ...obsForm, notes: e.target.value })} placeholder="Descreva a observação..." required /></div>
              {obsMsg && <p className="text-sm text-brand-muted">{obsMsg}</p>}
              <Button type="submit" disabled={obsSaving || !obsForm.parcel_id}>{obsSaving ? "A guardar..." : "Registar observação"}</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4"><div><CardTitle>Observações de campo</CardTitle><CardDescription>Histórico real (API).</CardDescription></div><Badge tone="gold">{observations.length}</Badge></CardHeader>
          <CardContent>
            {loading ? <p className="text-sm text-brand-muted">A carregar...</p> : observations.length === 0 ? <p className="text-sm text-brand-muted">Sem observações.</p> : (
              <div className="space-y-2 max-h-[360px] overflow-auto">{observations.map((o) => { const p = parcels.find((x) => x.id === o.parcel_id); return (
                <div key={o.id} className="rounded-lg border border-brand-line p-3"><div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2"><Badge tone={o.severity === "critical" ? "danger" : o.severity === "warning" ? "gold" : "muted"}>{o.severity}</Badge><span className="text-sm font-medium text-brand-ink">{o.observation_type}</span><span className="text-xs text-brand-muted">{p?.name || "—"}</span></div><span className="text-xs text-brand-muted">{o.observed_at}</span></div><p className="mt-1 text-sm text-brand-muted">{o.notes}</p></div>
              ); })}</div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
