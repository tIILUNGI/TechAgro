"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ClipboardList,
  Layers3,
  MapPinned,
  Plus,
  RefreshCw,
  Sprout,
} from "lucide-react";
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
import { SatelliteMapCard } from "@/components/map/satellite-map-card";
import type { MapMarker, MapPolygon } from "@/components/map/base-map";
import { centroidFromGeometry, polygonFromGeometry, type PolygonGeometry } from "@/lib/geo";

type TabId = "registo" | "exploracoes" | "ciclos" | "campo";

const TABS: { id: TabId; label: string; icon: any }[] = [
  { id: "registo", label: "Mapa e localização", icon: MapPinned },
  { id: "exploracoes", label: "Explorações e parcelas", icon: Layers3 },
  { id: "ciclos", label: "Culturas e plantio", icon: Sprout },
  { id: "campo", label: "Campo", icon: ClipboardList },
];

const CYCLE_STATUS_LABEL: Record<string, string> = {
  planned: "Planeado",
  active: "Activo",
  harvested: "Colhido",
  closed: "Encerrado",
};

const ACTIVITY_TYPE_LABEL: Record<string, string> = {
  planting: "Plantio",
  irrigation: "Irrigação",
  fertilization: "Fertilização",
  pest_control: "Controlo de pragas",
  harvest: "Colheita",
  general: "Geral",
};

function CardIcon({ icon: Icon, tone = "lime" }: { icon: any; tone?: "lime" | "sky" | "amber" }) {
  const cls =
    tone === "sky"
      ? "bg-sky-400/15 text-sky-200"
      : tone === "amber"
      ? "bg-amber-400/15 text-amber-200"
      : "bg-[#A5D66F]/15 text-[#A5D66F]";
  return (
    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${cls}`}>
      <Icon size={16} />
    </span>
  );
}

function FormMessage({ error, success }: { error?: string | null; success?: string | null }) {
  if (!error && !success) return null;
  return (
    <div className="space-y-2">
      {error && (
        <p className="flex items-start gap-2 rounded-xl border border-red-400/25 bg-red-500/10 px-3 py-2 text-sm text-red-100">
          <AlertCircle size={15} className="mt-0.5 shrink-0" /> {error}
        </p>
      )}
      {success && (
        <p className="rounded-xl border border-[#A5D66F]/25 bg-[#A5D66F]/10 px-3 py-2 text-sm text-[#D7F29A]">{success}</p>
      )}
    </div>
  );
}

const th = "py-2.5 pr-4 text-left text-[11px] font-medium uppercase tracking-wide text-white/40";
const td = "py-3 pr-4 align-top";

export default function FarmsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<TabId>("registo");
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
  const [parcelGeom, setParcelGeom] = useState<PolygonGeometry | null>(null);
  const [parcelEditorKey, setParcelEditorKey] = useState(0);
  const [parcelSaving, setParcelSaving] = useState(false);
  const [parcelError, setParcelError] = useState<string | null>(null);
  const [parcelSuccess, setParcelSuccess] = useState<string | null>(null);

  const [cycleForm, setCycleForm] = useState({ parcel_id: "", crop_id: "", crop_name: "", variety: "", season: "", status: "planned", start_date: "", expected_yield_tons: "" });
  const [cycleSaving, setCycleSaving] = useState(false);
  const [cycleError, setCycleError] = useState<string | null>(null);
  const [cycleSuccess, setCycleSuccess] = useState<string | null>(null);

  const [editingParcelId, setEditingParcelId] = useState<string | null>(null);
  const [parcelEdit, setParcelEdit] = useState<{ name: string; soil_type: string; area_ha: string; geometryObj: PolygonGeometry | null }>({ name: "", soil_type: "", area_ha: "", geometryObj: null });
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

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.organization_id]);

  const parcelsByFarm = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of parcels) map.set(p.farm_id, (map.get(p.farm_id) || 0) + 1);
    return map;
  }, [parcels]);

  const totalAreaHa = useMemo(() => {
    const fromParcels = parcels.reduce((acc, p) => acc + (Number(p.area_ha) || 0), 0);
    if (fromParcels > 0) return fromParcels;
    return farms.reduce((acc, f) => acc + (Number(f.area_ha) || 0), 0);
  }, [parcels, farms]);

  const markers = useMemo<MapMarker[]>(() => {
    const out: MapMarker[] = [];
    for (const p of parcels) {
      const c = centroidFromGeometry(p.geometry);
      if (!c) continue;
      const sub = [p.area_ha ? formatArea(p.area_ha) : null, p.soil_type || null].filter(Boolean).join(" · ");
      out.push({ id: p.id, lng: c[0], lat: c[1], label: p.name, sublabel: sub || undefined, tone: "lime" });
    }
    return out;
  }, [parcels]);

  const polygons = useMemo<MapPolygon[]>(
    () => parcels.filter((p) => polygonFromGeometry(p.geometry)).map((p) => ({ id: p.id, name: p.name, geometry: p.geometry })),
    [parcels]
  );

  async function handleCreateFarm(e: React.FormEvent) {
    e.preventDefault();
    setFarmSaving(true);
    setFarmError(null);
    setFarmSuccess(null);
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
    } catch (err) {
      setFarmError(err instanceof Error ? err.message : "Falha ao criar exploração.");
    } finally {
      setFarmSaving(false);
    }
  }

  async function handleCreateParcel(e: React.FormEvent) {
    e.preventDefault();
    setParcelSaving(true);
    setParcelError(null);
    setParcelSuccess(null);
    try {
      const created = await api.createParcel({
        farm_id: parcelForm.farm_id,
        name: parcelForm.name.trim(),
        area_ha: parcelForm.area_ha ? Number(parcelForm.area_ha) : undefined,
        soil_type: parcelForm.soil_type.trim() || undefined,
        geometry: parcelGeom,
      });
      const hadGeometry = !!parcelGeom;
      setParcelForm((prev) => ({ ...prev, name: "", area_ha: "", soil_type: "" }));
      setParcelGeom(null);
      setParcelEditorKey((k) => k + 1);
      setParcelSuccess(
        `Parcela "${created.name}" criada com sucesso${hadGeometry ? " com limites registados no mapa" : ""}.`
      );
      await loadAll();
      setCycleForm((prev) => ({ ...prev, parcel_id: prev.parcel_id || created.id }));
    } catch (err) {
      setParcelError(err instanceof Error ? err.message : "Falha ao criar parcela.");
    } finally {
      setParcelSaving(false);
    }
  }

  async function handleCreateCycle(e: React.FormEvent) {
    e.preventDefault();
    setCycleSaving(true);
    setCycleError(null);
    setCycleSuccess(null);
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
    } catch (err) {
      setCycleError(err instanceof Error ? err.message : "Falha ao criar ciclo.");
    } finally {
      setCycleSaving(false);
    }
  }

  function startEditParcel(parcel: Parcel) {
    setEditingParcelId(parcel.id);
    const geom = parcel.geometry && (parcel.geometry as any).type === "Polygon" ? (parcel.geometry as PolygonGeometry) : null;
    setParcelEdit({
      name: parcel.name,
      soil_type: parcel.soil_type || "",
      area_ha: parcel.area_ha != null ? String(parcel.area_ha) : "",
      geometryObj: geom,
    });
    setParcelEditMsg(null);
    setTab("exploracoes");
  }

  async function saveParcelEdit() {
    if (!editingParcelId) return;
    setParcelEditSaving(true);
    setParcelEditMsg(null);
    try {
      await api.updateParcel(editingParcelId, {
        name: parcelEdit.name.trim() || undefined,
        soil_type: parcelEdit.soil_type.trim() || undefined,
        area_ha: parcelEdit.area_ha ? Number(parcelEdit.area_ha) : undefined,
        geometry: parcelEdit.geometryObj,
      });
      setParcelEditMsg("Parcela actualizada.");
      setEditingParcelId(null);
      await loadAll();
    } catch (err) {
      setParcelEditMsg(err instanceof Error ? err.message : "Falha ao actualizar parcela.");
    } finally {
      setParcelEditSaving(false);
    }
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
    setObsSaving(true);
    setObsMsg(null);
    try {
      await api.createFieldObservation({ ...obsForm, notes: obsForm.notes.trim() });
      setObsForm((prev) => ({ ...prev, notes: "" }));
      setObsMsg("Observação registada.");
      await loadAll();
    } catch (err) {
      setObsMsg(err instanceof Error ? err.message : "Falha ao registar observação.");
    } finally {
      setObsSaving(false);
    }
  }

  async function handleCreateCrop(e: React.FormEvent) {
    e.preventDefault();
    setCropMsg(null);
    try {
      await api.createCrop({ name: cropForm.name.trim(), variety: cropForm.variety.trim() || undefined });
      setCropForm({ name: "", variety: "" });
      setCropMsg("Cultura registada.");
      await loadAll();
    } catch (err) {
      setCropMsg(err instanceof Error ? err.message : "Falha ao criar cultura.");
    }
  }

  async function handleCreateActivity(e: React.FormEvent) {
    e.preventDefault();
    setActMsg(null);
    try {
      await api.createFieldActivity({
        ...actForm,
        title: actForm.title.trim(),
        notes: actForm.notes.trim() || undefined,
        scheduled_date: actForm.scheduled_date || undefined,
      });
      setActForm((p) => ({ ...p, title: "", notes: "" }));
      setActMsg("Actividade registada.");
      await loadAll();
    } catch (err) {
      setActMsg(err instanceof Error ? err.message : "Falha ao criar actividade.");
    }
  }

  async function markActivityDone(id: string) {
    try {
      await api.updateFieldActivity(id, { status: "done" });
      await loadAll();
    } catch (err) {
      setActMsg(err instanceof Error ? err.message : "Falha ao actualizar actividade.");
    }
  }

  const selectedFarm = farms.find((f) => f.id === parcelForm.farm_id) || null;
  const activeOrg = organizations.find((o) => o.id === (farmForm.organization_id || user?.organization_id));
  const editingParcel = editingParcelId ? parcels.find((p) => p.id === editingParcelId) || null : null;

  return (
    <div className="space-y-5 text-white">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A5D66F]">Localização no terreno</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-[28px]">Mapa e localização</h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-white/55">
            Encontre a sua localização exata (GPS), pesquise um local em Angola, marque no mapa ou introduza coordenadas.
            Aqui também delimita as parcelas: use a sua posição, desenhe os limites no satélite e a área é calculada automaticamente.
            {activeOrg ? (
              <span className="text-white/70"> Organização: <span className="font-medium text-white">{activeOrg.name}</span>.</span>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2.5 text-xs text-white/60">
            <MapPinned size={14} className="text-[#A5D66F]" /> {farms.length} exploração(ões)
          </span>
          <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2.5 text-xs text-white/60">
            <Layers3 size={14} className="text-[#A5D66F]" /> {parcels.length} parcela(s)
          </span>
          <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2.5 text-xs text-white/60">
            <Sprout size={14} className="text-[#A5D66F]" /> {totalAreaHa > 0 ? formatArea(totalAreaHa) : "-"}
          </span>
          <Button variant="secondary" onClick={loadAll} disabled={loading}>
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} /> Atualizar
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-white/10 bg-black/20 p-1.5">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                active ? "bg-[#A5D66F] text-[#0b2616] shadow-[0_8px_18px_rgba(0,0,0,0.2)]" : "text-white/60 hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              <Icon size={15} /> {t.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-sm text-red-100">
          <AlertCircle size={17} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">Erro de comunicação</p>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* TAB: MAPA E REGISTO */}
      {tab === "registo" && (
        <div className="space-y-5">
          <Card className="overflow-hidden">
            <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 pb-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <CardIcon icon={MapPinned} /> Onde estou e onde estão as parcelas
                </CardTitle>
                <CardDescription>
                  Imagem de satélite real. Use{" "}
                  <span className="text-[#D7F29A]">A minha localização</span> para o GPS do dispositivo (com círculo de precisão),
                  pesquise um local, marque no mapa ou introduza coordenadas. Active as zonas verdes para identificar áreas
                  agrícolas e florestais próximas (OpenStreetMap).
                </CardDescription>
              </div>
              <Link2 href="/satellite" label="Abrir satélite e NDVI" />
            </CardHeader>
            <CardContent>
              <SatelliteMapCard markers={markers} polygons={polygons} height="h-[340px] sm:h-[400px]" className="rounded-2xl border-white/10" />
              {parcels.length === 0 && (
                <p className="mt-3 text-xs leading-relaxed text-white/40">
                  Ainda sem parcelas. Crie uma exploração e registe a primeira parcela abaixo; a área fica visível neste mapa.
                </p>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-5 xl:grid-cols-2">
            {/* Nova exploração */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CardIcon icon={MapPinned} tone="amber" /> Nova exploração
                </CardTitle>
                <CardDescription>Cria um registo real de exploração agrícola na sua organização.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateFarm} className="space-y-3.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="farm-org">Organização</Label>
                    <Select id="farm-org" value={farmForm.organization_id} onChange={(e) => setFarmForm({ ...farmForm, organization_id: e.target.value })} required disabled={user?.role !== "super_admin"}>
                      <option value="">Seleccionar organização</option>
                      {organizations.map((org) => (
                        <option key={org.id} value={org.id}>{org.name}</option>
                      ))}
                    </Select>
                  </div>
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="farm-name">Nome da exploração *</Label>
                      <Input id="farm-name" value={farmForm.name} onChange={(e) => setFarmForm({ ...farmForm, name: e.target.value })} placeholder="Ex.: Fazenda Esperança" required />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="farm-province">Província</Label>
                      <Input id="farm-province" value={farmForm.province} onChange={(e) => setFarmForm({ ...farmForm, province: e.target.value })} placeholder="Ex.: Huambo" />
                    </div>
                  </div>
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="farm-location">Localização</Label>
                      <Input id="farm-location" value={farmForm.location} onChange={(e) => setFarmForm({ ...farmForm, location: e.target.value })} placeholder="Município, bairro ou coordenadas" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="farm-area">Área (ha)</Label>
                      <Input id="farm-area" type="number" min="0" step="0.01" value={farmForm.area_ha} onChange={(e) => setFarmForm({ ...farmForm, area_ha: e.target.value })} />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="farm-desc">Descrição</Label>
                    <Input id="farm-desc" value={farmForm.description} onChange={(e) => setFarmForm({ ...farmForm, description: e.target.value })} />
                  </div>
                  <FormMessage error={farmError} success={farmSuccess} />
                  <Button type="submit" disabled={farmSaving || !farmForm.organization_id}>
                    <Plus size={16} /> {farmSaving ? "A guardar..." : "Criar exploração"}
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* Nova parcela com mapa */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CardIcon icon={Layers3} /> Nova parcela e limites no mapa
                </CardTitle>
                <CardDescription>
                  Localize o terreno no satélite, toque em "A minha localização" e defina a área desenhando os limites ou criando
                  um quadrado com a dimensão indicada. A área em hectares é calculada automaticamente.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateParcel} className="space-y-3.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="parcel-farm">Exploração</Label>
                    <Select id="parcel-farm" value={parcelForm.farm_id} onChange={(e) => setParcelForm({ ...parcelForm, farm_id: e.target.value })} required>
                      <option value="">Seleccionar exploração</option>
                      {farms.map((farm) => (
                        <option key={farm.id} value={farm.id}>{farm.name}</option>
                      ))}
                    </Select>
                    {selectedFarm && (
                      <p className="text-[11px] text-white/40">
                        Organização: {organizations.find((o) => o.id === selectedFarm.organization_id)?.name || "-"}
                      </p>
                    )}
                  </div>
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="parcel-name">Nome da parcela *</Label>
                      <Input id="parcel-name" value={parcelForm.name} onChange={(e) => setParcelForm({ ...parcelForm, name: e.target.value })} placeholder="Ex.: Parcela Norte" required />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="parcel-area">Área (ha)</Label>
                      <Input
                        id="parcel-area"
                        type="number"
                        min="0"
                        step="0.01"
                        value={parcelForm.area_ha}
                        onChange={(e) => setParcelForm({ ...parcelForm, area_ha: e.target.value })}
                        placeholder="Calculada pelo mapa"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="parcel-soil">Tipo de solo</Label>
                    <Input id="parcel-soil" value={parcelForm.soil_type} onChange={(e) => setParcelForm({ ...parcelForm, soil_type: e.target.value })} placeholder="Ex.: Franco-argiloso" />
                  </div>

                  <div className="space-y-1.5">
                    <Label>Limites da parcela (mapa de satélite / PostGIS)</Label>
                    <ParcelGeometryEditor
                      key={parcelEditorKey}
                      value={parcelGeom}
                      onChange={(geom) => setParcelGeom(geom)}
                      onAreaChange={(ha) => setParcelForm((prev) => ({ ...prev, area_ha: ha != null ? String(ha) : "" }))}
                      height={300}
                    />
                  </div>

                  <FormMessage error={parcelError} success={parcelSuccess} />
                  <Button type="submit" disabled={parcelSaving || farms.length === 0}>
                    <Plus size={16} /> {parcelSaving ? "A guardar..." : "Criar parcela"}
                  </Button>
                  {farms.length === 0 && (
                    <p className="text-xs text-white/45">Crie primeiro uma exploração para poder registar parcelas.</p>
                  )}
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* TAB: EXPLORACOES E PARCELAS */}
      {tab === "exploracoes" && (
        <div className="space-y-5">
          <div className="grid gap-5 xl:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle>Explorações</CardTitle>
                  <CardDescription>Registos reais provenientes de <code className="text-[11px]">GET /api/v1/farms</code>.</CardDescription>
                </div>
                <Badge tone="green">{farms.length} registos</Badge>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <p className="py-8 text-center text-sm text-white/45">A carregar...</p>
                ) : farms.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/12 bg-white/[0.02] px-6 py-8 text-center text-sm text-white/45">Nenhuma exploração registada.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="border-b border-white/10">
                          <th className={th}>Nome</th>
                          <th className={th}>Localização</th>
                          <th className={th}>Área</th>
                          <th className={th}>Parcelas</th>
                        </tr>
                      </thead>
                      <tbody>
                        {farms.map((farm) => (
                          <tr key={farm.id} className="border-b border-white/[0.06] last:border-0">
                            <td className={td}>
                              <div className="font-medium text-white">{farm.name}</div>
                              <div className="text-xs text-white/40">{farm.province || "Sem província"}</div>
                            </td>
                            <td className={`${td} text-white/60`}>{farm.location || "-"}</td>
                            <td className={`${td} whitespace-nowrap text-white/60`}>{formatArea(farm.area_ha)}</td>
                            <td className={`${td} text-white/60`}>{parcelsByFarm.get(farm.id) || 0}</td>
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
                  <CardTitle>Parcelas</CardTitle>
                  <CardDescription>Registos reais provenientes de <code className="text-[11px]">GET /api/v1/parcels</code>.</CardDescription>
                </div>
                <Badge tone="gold">{parcels.length} registos</Badge>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <p className="py-8 text-center text-sm text-white/45">A carregar...</p>
                ) : parcels.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/12 bg-white/[0.02] px-6 py-8 text-center text-sm text-white/45">Nenhuma parcela registada.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="border-b border-white/10">
                          <th className={th}>Parcela</th>
                          <th className={th}>Exploração</th>
                          <th className={th}>Solo</th>
                          <th className={th}>Área</th>
                          <th className={th}>Acções</th>
                        </tr>
                      </thead>
                      <tbody>
                        {parcels.map((parcel) => {
                          const farm = farms.find((f) => f.id === parcel.farm_id);
                          return (
                            <tr key={parcel.id} className="border-b border-white/[0.06] last:border-0">
                              <td className={td}>
                                <div className="font-medium text-white">{parcel.name}</div>
                                <div className="text-xs text-white/40">{parcel.geometry ? "Geometria registada" : "Sem geometria"}</div>
                              </td>
                              <td className={`${td} text-white/60`}>{farm?.name || "-"}</td>
                              <td className={`${td} text-white/60`}>{parcel.soil_type || "-"}</td>
                              <td className={`${td} whitespace-nowrap text-white/60`}>{formatArea(parcel.area_ha)}</td>
                              <td className={td}>
                                <Button variant="secondary" size="sm" onClick={() => startEditParcel(parcel)}>Editar</Button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {editingParcel && (
            <Card>
              <CardHeader className="flex flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle>Editar parcela · {editingParcel.name}</CardTitle>
                  <CardDescription>Actualize os dados e os limites no mapa de satélite. A área é recalculada ao fechar uma nova área.</CardDescription>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setEditingParcelId(null)}>Fechar</Button>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3.5 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Nome</Label>
                    <Input value={parcelEdit.name} onChange={(e) => setParcelEdit({ ...parcelEdit, name: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Solo</Label>
                    <Input value={parcelEdit.soil_type} onChange={(e) => setParcelEdit({ ...parcelEdit, soil_type: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Área (ha)</Label>
                    <Input type="number" min="0" step="0.01" value={parcelEdit.area_ha} onChange={(e) => setParcelEdit({ ...parcelEdit, area_ha: e.target.value })} />
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3.5 text-xs text-white/55">
                  <div className="font-medium text-white/80">Resumo da parcela</div>
                  <div className="mt-1">
                    Geometria: {editingParcel.geometry ? "sim" : "não"} · Ciclos: {cycles.filter((c) => c.parcel_id === editingParcel.id).length} ·
                    Actividades: {activities.filter((a) => a.parcel_id === editingParcel.id).length} ·
                    Observações: {observations.filter((o) => o.parcel_id === editingParcel.id).length}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Geometria (mapa / PostGIS)</Label>
                  <ParcelGeometryEditor
                    value={parcelEdit.geometryObj}
                    onChange={(geom) => setParcelEdit((prev) => ({ ...prev, geometryObj: geom }))}
                    onAreaChange={(ha) => {
                      if (ha != null) setParcelEdit((prev) => ({ ...prev, area_ha: String(ha) }));
                    }}
                    height={320}
                  />
                </div>

                {parcelEditMsg && <p className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white/70">{parcelEditMsg}</p>}
                <div className="flex flex-wrap gap-2">
                  <Button onClick={saveParcelEdit} disabled={parcelEditSaving}>{parcelEditSaving ? "A guardar..." : "Guardar alterações"}</Button>
                  <Button variant="secondary" onClick={() => setEditingParcelId(null)}>Cancelar</Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* TAB: CICLOS E CULTURAS */}
      {tab === "ciclos" && (
        <div className="space-y-5">
          <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CardIcon icon={Sprout} /> Novo ciclo de cultura
                </CardTitle>
                <CardDescription>Regista um ciclo agrícola real ligado a uma parcela.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateCycle} className="space-y-3.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="cycle-parcel">Parcela</Label>
                    <Select id="cycle-parcel" value={cycleForm.parcel_id} onChange={(e) => setCycleForm({ ...cycleForm, parcel_id: e.target.value })} required>
                      <option value="">Seleccionar parcela</option>
                      {parcels.map((p) => {
                        const farm = farms.find((f) => f.id === p.farm_id);
                        return (
                          <option key={p.id} value={p.id}>{p.name} {farm ? `(${farm.name})` : ""}</option>
                        );
                      })}
                    </Select>
                  </div>
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="crop-name">Cultura *</Label>
                      <Select
                        id="crop-name"
                        value={cycleForm.crop_id || (cycleForm.crop_name ? "__other__" : "")}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === "__other__") setCycleForm({ ...cycleForm, crop_id: "", crop_name: "" });
                          else {
                            const c = crops.find((x) => x.id === v);
                            setCycleForm({ ...cycleForm, crop_id: v, crop_name: c?.name || "", variety: c?.variety || cycleForm.variety });
                          }
                        }}
                      >
                        <option value="">Seleccionar cultura</option>
                        {crops.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}{c.variety ? ` (${c.variety})` : ""}</option>
                        ))}
                        <option value="__other__">Outra (escrever)</option>
                      </Select>
                      {(!crops.some((c) => c.name === cycleForm.crop_name) || cycleForm.crop_name === "") && (
                        <Input className="mt-2" value={cycleForm.crop_name} onChange={(e) => setCycleForm({ ...cycleForm, crop_name: e.target.value })} placeholder="Ex.: Milho" required />
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="variety">Variedade</Label>
                      <Input id="variety" value={cycleForm.variety} onChange={(e) => setCycleForm({ ...cycleForm, variety: e.target.value })} />
                    </div>
                  </div>
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="season">Época</Label>
                      <Input id="season" value={cycleForm.season} onChange={(e) => setCycleForm({ ...cycleForm, season: e.target.value })} placeholder="Ex.: 2026-A" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="status">Estado</Label>
                      <Select id="status" value={cycleForm.status} onChange={(e) => setCycleForm({ ...cycleForm, status: e.target.value })}>
                        <option value="planned">Planeado</option>
                        <option value="active">Activo</option>
                        <option value="harvested">Colhido</option>
                        <option value="closed">Encerrado</option>
                      </Select>
                    </div>
                  </div>
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="start-date">Data início</Label>
                      <Input id="start-date" type="date" value={cycleForm.start_date} onChange={(e) => setCycleForm({ ...cycleForm, start_date: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="yield">Rendimento esperado (t)</Label>
                      <Input id="yield" type="number" min="0" step="0.01" value={cycleForm.expected_yield_tons} onChange={(e) => setCycleForm({ ...cycleForm, expected_yield_tons: e.target.value })} />
                    </div>
                  </div>
                  <FormMessage error={cycleError} success={cycleSuccess} />
                  <Button type="submit" disabled={cycleSaving || parcels.length === 0}>
                    <Plus size={16} /> {cycleSaving ? "A guardar..." : "Criar ciclo"}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle>Ciclos de cultura</CardTitle>
                  <CardDescription>Registos reais provenientes de <code className="text-[11px]">GET /api/v1/crop-cycles</code>.</CardDescription>
                </div>
                <Badge tone="green">{cycles.length} registos</Badge>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <p className="py-8 text-center text-sm text-white/45">A carregar...</p>
                ) : cycles.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/12 bg-white/[0.02] px-6 py-8 text-center text-sm text-white/45">Nenhum ciclo registado.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="border-b border-white/10">
                          <th className={th}>Cultura</th>
                          <th className={th}>Parcela</th>
                          <th className={th}>Época</th>
                          <th className={th}>Estado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {cycles.map((cycle) => {
                          const parcel = parcels.find((p) => p.id === cycle.parcel_id);
                          return (
                            <tr key={cycle.id} className="border-b border-white/[0.06] last:border-0">
                              <td className={td}>
                                <div className="font-medium text-white">{cycle.crop_name}</div>
                                <div className="text-xs text-white/40">{cycle.variety || "Sem variedade"}</div>
                              </td>
                              <td className={`${td} text-white/60`}>{parcel?.name || "-"}</td>
                              <td className={`${td} text-white/60`}>{cycle.season || "-"}</td>
                              <td className={td}>
                                <div className="flex flex-wrap items-center gap-2">
                                  <Badge tone={cycle.status === "active" ? "green" : cycle.status === "planned" ? "gold" : "muted"}>
                                    {CYCLE_STATUS_LABEL[cycle.status] || cycle.status}
                                  </Badge>
                                  <select
                                    aria-label="Actualizar estado do ciclo"
                                    className="h-8 rounded-lg border border-white/12 bg-white/[0.05] px-2 text-xs text-white focus:border-[#A5D66F]/60 focus:outline-none"
                                    value={cycle.status}
                                    onChange={(e) => updateCycleStatus(cycle.id, e.target.value)}
                                  >
                                    <option value="planned">Planeado</option>
                                    <option value="active">Activo</option>
                                    <option value="harvested">Colhido</option>
                                    <option value="closed">Encerrado</option>
                                  </select>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Catálogo de culturas</CardTitle>
              <CardDescription>Registo simples por organização (base para padronizar ciclos).</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3.5">
              <form onSubmit={handleCreateCrop} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <div className="space-y-1.5">
                  <Label>Nome</Label>
                  <Input value={cropForm.name} onChange={(e) => setCropForm({ ...cropForm, name: e.target.value })} placeholder="Milho" required />
                </div>
                <div className="space-y-1.5">
                  <Label>Variedade (opcional)</Label>
                  <Input value={cropForm.variety} onChange={(e) => setCropForm({ ...cropForm, variety: e.target.value })} />
                </div>
                <Button type="submit" size="md">Adicionar cultura</Button>
              </form>
              {cropMsg && <p className="text-xs text-white/55">{cropMsg}</p>}
              <div className="flex flex-wrap gap-2">
                {crops.map((c) => (
                  <Badge key={c.id} tone="green">{c.name}{c.variety ? ` (${c.variety})` : ""}</Badge>
                ))}
                {crops.length === 0 && <p className="text-sm text-white/45">Sem culturas registadas.</p>}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB: CAMPO */}
      {tab === "campo" && (
        <div className="space-y-5">
          <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CardIcon icon={ClipboardList} /> Actividades de campo
                </CardTitle>
                <CardDescription>Planeamento e execução por parcela.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3.5">
                <form onSubmit={handleCreateActivity} className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Parcela</Label>
                    <Select value={actForm.parcel_id} onChange={(e) => setActForm({ ...actForm, parcel_id: e.target.value })} required>
                      <option value="">Seleccionar</option>
                      {parcels.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Tipo</Label>
                    <Select value={actForm.activity_type} onChange={(e) => setActForm({ ...actForm, activity_type: e.target.value })}>
                      <option value="planting">Plantio</option>
                      <option value="irrigation">Irrigação</option>
                      <option value="fertilization">Fertilização</option>
                      <option value="pest_control">Controlo de pragas</option>
                      <option value="harvest">Colheita</option>
                      <option value="general">Geral</option>
                    </Select>
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Título</Label>
                    <Input value={actForm.title} onChange={(e) => setActForm({ ...actForm, title: e.target.value })} placeholder="Ex.: Irrigação parcela Norte" required />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Data prevista</Label>
                    <Input type="date" value={actForm.scheduled_date} onChange={(e) => setActForm({ ...actForm, scheduled_date: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Notas</Label>
                    <Input value={actForm.notes} onChange={(e) => setActForm({ ...actForm, notes: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
                    <Button type="submit" size="sm"><Plus size={14} /> Adicionar actividade</Button>
                    {actMsg && <span className="text-xs text-white/55">{actMsg}</span>}
                  </div>
                </form>

                <div className="max-h-[300px] space-y-2 overflow-auto pr-1">
                  {activities.length === 0 ? (
                    <p className="text-sm text-white/45">Sem actividades registadas.</p>
                  ) : (
                    activities.slice(0, 12).map((a) => {
                      const p = parcels.find((x) => x.id === a.parcel_id);
                      return (
                        <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-white/90">{a.title}</div>
                            <div className="text-[11px] text-white/40">
                              {p?.name || "-"} · {ACTIVITY_TYPE_LABEL[a.activity_type] || a.activity_type} · {a.scheduled_date || "sem data"}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge tone={a.status === "done" ? "green" : "gold"}>{a.status === "done" ? "Concluída" : "Planeada"}</Badge>
                            {a.status !== "done" && (
                              <Button size="sm" variant="secondary" onClick={() => markActivityDone(a.id)}>Concluir</Button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle>Observações de campo</CardTitle>
                  <CardDescription>Registo real de observação por parcela (GROW).</CardDescription>
                </div>
                <Badge tone="gold">{observations.length} registos</Badge>
              </CardHeader>
              <CardContent className="space-y-3.5">
                <form onSubmit={handleCreateObservation} className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Parcela</Label>
                    <Select value={obsForm.parcel_id} onChange={(e) => setObsForm({ ...obsForm, parcel_id: e.target.value })} required>
                      <option value="">Seleccionar</option>
                      {parcels.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Data</Label>
                    <Input type="date" value={obsForm.observed_at} onChange={(e) => setObsForm({ ...obsForm, observed_at: e.target.value })} required />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Tipo</Label>
                    <Select value={obsForm.observation_type} onChange={(e) => setObsForm({ ...obsForm, observation_type: e.target.value })}>
                      <option value="general">Geral</option>
                      <option value="pest">Praga</option>
                      <option value="disease">Doença</option>
                      <option value="water_stress">Stress hídrico</option>
                      <option value="growth">Crescimento</option>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Severidade</Label>
                    <Select value={obsForm.severity} onChange={(e) => setObsForm({ ...obsForm, severity: e.target.value })}>
                      <option value="info">Info</option>
                      <option value="warning">Alerta</option>
                      <option value="critical">Crítico</option>
                    </Select>
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Notas</Label>
                    <Input value={obsForm.notes} onChange={(e) => setObsForm({ ...obsForm, notes: e.target.value })} placeholder="Descreva a observação..." required />
                  </div>
                  <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
                    <Button type="submit" disabled={obsSaving || !obsForm.parcel_id}>
                      {obsSaving ? "A guardar..." : "Registar observação"}
                    </Button>
                    {obsMsg && <span className="text-xs text-white/55">{obsMsg}</span>}
                  </div>
                </form>

                <div className="max-h-[300px] space-y-2 overflow-auto pr-1">
                  {observations.length === 0 ? (
                    <p className="text-sm text-white/45">Sem observações registadas.</p>
                  ) : (
                    observations.map((o) => {
                      const p = parcels.find((x) => x.id === o.parcel_id);
                      return (
                        <div key={o.id} className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge tone={o.severity === "critical" ? "danger" : o.severity === "warning" ? "gold" : "muted"}>
                                {o.severity === "critical" ? "Crítico" : o.severity === "warning" ? "Alerta" : "Info"}
                              </Badge>
                              <span className="text-sm font-medium text-white/85">{o.observation_type}</span>
                              <span className="text-xs text-white/40">{p?.name || "-"}</span>
                            </div>
                            <span className="text-xs text-white/40">{o.observed_at}</span>
                          </div>
                          <p className="mt-1.5 text-sm text-white/60">{o.notes}</p>
                        </div>
                      );
                    })
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

function Link2({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.05] px-3 py-2 text-xs font-medium text-[#A5D66F] transition-colors hover:bg-white/[0.1] hover:text-[#c8ea98]"
    >
      {label}
    </a>
  );
}
