import type {
  AuditLog,
  AuthResponse,
  CropCycle,
  CropCycleCreateInput,
  CropCycleUpdateInput,
  Farm,
  FarmCreateInput,
  HealthStatus,
  Organization,
  Parcel,
  ParcelCreateInput,
  ParcelUpdateInput,
  User,
  UserCreateInput,
  UserUpdateInput,
} from "@/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
export const TOKEN_KEY = "tecagro_access_token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers || {}),
    },
    cache: "no-store",
  });

  if (res.status === 401 && typeof window !== "undefined") {
    // Keep token clearing conservative; only clear on explicit auth failures.
    // The UI decides redirect.
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      message =
        data?.error?.message ||
        data?.detail ||
        (typeof data?.detail === "string" ? data.detail : message);
      if (Array.isArray(data?.detail)) {
        message = data.detail.map((d: { msg?: string }) => d.msg).join(", ");
      }
    } catch {
      // ignore parse error
    }
    const error = new Error(message) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }

  return res.json() as Promise<T>;
}

export const api = {
  getHealth: () => request<HealthStatus>("/health"),
  register: (payload: {
    organization_name: string;
    organization_slug: string;
    full_name: string;
    email: string;
    password: string;
  }) => request<AuthResponse>("/auth/register", { method: "POST", body: JSON.stringify(payload) }),
  login: (payload: { email: string; password: string }) =>
    request<AuthResponse>("/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  me: () => request<User>("/auth/me"),
  logout: () => request<{ status: string }>("/auth/logout", { method: "POST" }),
  changePassword: (payload: { current_password: string; new_password: string }) =>
    request<{ status: string }>("/auth/change-password", { method: "POST", body: JSON.stringify(payload) }),
  forgotPassword: (payload: { email: string }) =>
    request<{ status: string; dev_token?: string | null; delivery?: string }>("/auth/forgot-password", { method: "POST", body: JSON.stringify(payload) }),
  resetPassword: (payload: { token: string; new_password: string }) =>
    request<{ status: string }>("/auth/reset-password", { method: "POST", body: JSON.stringify(payload) }),
  listAuditLogs: (limit = 100) => request<AuditLog[]>(`/audit-logs?limit=${limit}`),
  listUsers: () => request<User[]>("/users"),
  createUser: (payload: UserCreateInput) =>
    request<User>("/users", { method: "POST", body: JSON.stringify(payload) }),
  updateUser: (id: string, payload: UserUpdateInput) =>
    request<User>(`/users/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  listOrganizations: () => request<Organization[]>("/organizations"),
  createOrganization: (payload: { name: string; slug: string }) =>
    request<Organization>("/organizations", { method: "POST", body: JSON.stringify(payload) }),
  listFarms: (organizationId?: string) =>
    request<Farm[]>(`/farms${organizationId ? `?organization_id=${encodeURIComponent(organizationId)}` : ""}`),
  createFarm: (payload: FarmCreateInput) =>
    request<Farm>("/farms", { method: "POST", body: JSON.stringify(payload) }),
  listParcels: (farmId?: string) =>
    request<Parcel[]>(`/parcels${farmId ? `?farm_id=${encodeURIComponent(farmId)}` : ""}`),
  createParcel: (payload: ParcelCreateInput) =>
    request<Parcel>("/parcels", { method: "POST", body: JSON.stringify(payload) }),
  updateParcel: (id: string, payload: ParcelUpdateInput) =>
    request<Parcel>(`/parcels/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  listCropCycles: (parcelId?: string) =>
    request<CropCycle[]>(`/crop-cycles${parcelId ? `?parcel_id=${encodeURIComponent(parcelId)}` : ""}`),
  createCropCycle: (payload: CropCycleCreateInput) =>
    request<CropCycle>("/crop-cycles", { method: "POST", body: JSON.stringify(payload) }),
  updateCropCycle: (id: string, payload: CropCycleUpdateInput) =>
    request<CropCycle>(`/crop-cycles/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  listFieldObservations: (parcelId?: string) =>
    request<import("@/types").FieldObservation[]>(`/field-observations${parcelId ? `?parcel_id=${encodeURIComponent(parcelId)}` : ""}`),
  createFieldObservation: (payload: { parcel_id: string; observed_at: string; observation_type: string; severity: string; notes: string }) =>
    request<import("@/types").FieldObservation>("/field-observations", { method: "POST", body: JSON.stringify(payload) }),
  listSatelliteObservations: (parcelId?: string) =>
    request<import("@/types").SatelliteObservation[]>(`/satellite-observations${parcelId ? `?parcel_id=${encodeURIComponent(parcelId)}` : ""}`),
  createSatelliteObservation: (payload: Record<string, unknown>) =>
    request<import("@/types").SatelliteObservation>("/satellite-observations", { method: "POST", body: JSON.stringify(payload) }),
  listClimateObservations: (parcelId?: string) =>
    request<import("@/types").ClimateObservation[]>(`/climate-observations${parcelId ? `?parcel_id=${encodeURIComponent(parcelId)}` : ""}`),
  createClimateObservation: (payload: Record<string, unknown>) =>
    request<import("@/types").ClimateObservation>("/climate-observations", { method: "POST", body: JSON.stringify(payload) }),
  fetchNasaPower: (payload: { parcel_id: string; start: string; end: string }) =>
    request<import("@/types").ClimateObservation[]>(`/climate-observations/fetch-nasa-power?parcel_id=${encodeURIComponent(payload.parcel_id)}&start=${encodeURIComponent(payload.start)}&end=${encodeURIComponent(payload.end)}`, { method: "POST" }),
  listVisionAnalyses: (parcelId?: string) =>
    request<import("@/types").VisionAnalysis[]>(`/vision-analyses${parcelId ? `?parcel_id=${encodeURIComponent(parcelId)}` : ""}`),
  createVisionAnalysis: async (formData: FormData) => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}/vision-analyses`, {
      method: "POST",
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: formData,
    });
    if (!res.ok) {
      let message = `Request failed (${res.status})`;
      try { const data = await res.json(); message = data?.detail || data?.error?.message || message; } catch {}
      throw new Error(message);
    }
    return res.json() as Promise<import("@/types").VisionAnalysis>;
  },
  listCrops: () => request<import("@/types").Crop[]>("/crops"),
  createCrop: (payload: { name: string; variety?: string; notes?: string }) => request<import("@/types").Crop>("/crops", { method: "POST", body: JSON.stringify(payload) }),
  listFieldActivities: (parcelId?: string) => request<import("@/types").FieldActivity[]>(`/field-activities${parcelId ? `?parcel_id=${encodeURIComponent(parcelId)}` : ""}`),
  createFieldActivity: (payload: { parcel_id: string; crop_cycle_id?: string; activity_type: string; title: string; status: string; scheduled_date?: string; notes?: string }) =>
    request<import("@/types").FieldActivity>("/field-activities", { method: "POST", body: JSON.stringify(payload) }),
  updateFieldActivity: (id: string, payload: Record<string, unknown>) => request<import("@/types").FieldActivity>(`/field-activities/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  listHarvestBatches: (parcelId?: string) => request<import("@/types").HarvestBatch[]>(`/harvest-batches${parcelId ? `?parcel_id=${encodeURIComponent(parcelId)}` : ""}`),
  createHarvestBatch: (payload: Record<string, unknown>) => request<import("@/types").HarvestBatch>("/harvest-batches", { method: "POST", body: JSON.stringify(payload) }),
  updateHarvestBatch: (id: string, payload: Record<string, unknown>) => request<import("@/types").HarvestBatch>(`/harvest-batches/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  listHarvestEvents: (batchId: string) => request<import("@/types").HarvestEvent[]>(`/harvest-batches/${batchId}/events`),
  createHarvestEvent: (batchId: string, payload: Record<string, unknown>) => request<import("@/types").HarvestEvent>(`/harvest-batches/${batchId}/events`, { method: "POST", body: JSON.stringify(payload) }),
  listPostHarvestLots: () => request<import("@/types").PostHarvestLot[]>("/postharvest-lots"),
  createPostHarvestLot: (payload: Record<string, unknown>) => request<import("@/types").PostHarvestLot>("/postharvest-lots", { method: "POST", body: JSON.stringify(payload) }),
  updatePostHarvestLot: (id: string, payload: Record<string, unknown>) => request<import("@/types").PostHarvestLot>(`/postharvest-lots/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  listQualityAssessments: (lotId: string) => request<import("@/types").QualityAssessment[]>(`/postharvest-lots/${lotId}/quality-assessments`),
  createQualityAssessment: (lotId: string, payload: Record<string, unknown>) => request<import("@/types").QualityAssessment>(`/postharvest-lots/${lotId}/quality-assessments`, { method: "POST", body: JSON.stringify(payload) }),
  listStorageReadings: (lotId: string) => request<import("@/types").StorageReading[]>(`/postharvest-lots/${lotId}/storage-readings`),
  createStorageReading: (lotId: string, payload: Record<string, unknown>) => request<import("@/types").StorageReading>(`/postharvest-lots/${lotId}/storage-readings`, { method: "POST", body: JSON.stringify(payload) }),
  listStockItems: () => request<import("@/types").StockItem[]>("/stock-items"),
  createStockItem: (payload: Record<string, unknown>) => request<import("@/types").StockItem>("/stock-items", { method: "POST", body: JSON.stringify(payload) }),
  listMarketListings: () => request<import("@/types").MarketListing[]>("/market-listings"),
  createMarketListing: (payload: Record<string, unknown>) => request<import("@/types").MarketListing>("/market-listings", { method: "POST", body: JSON.stringify(payload) }),
  listOrders: () => request<import("@/types").Order[]>("/orders"),
  createOrder: (payload: Record<string, unknown>) => request<import("@/types").Order>("/orders", { method: "POST", body: JSON.stringify(payload) }),
  updateOrder: (id: string, payload: Record<string, unknown>) => request<import("@/types").Order>(`/orders/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  intelligenceSummary: () => request<any>("/intelligence/summary"),
  getAdvisory: (params: import("@/types").AdvisoryParams) => {
    const q = new URLSearchParams({
      lat: String(params.lat),
      lon: String(params.lon),
      crop: params.crop || "milho",
    });
    if (params.plantingDate) q.set("planting_date", params.plantingDate);
    if (params.areaHa != null && Number.isFinite(params.areaHa) && params.areaHa > 0) q.set("area_ha", String(params.areaHa));
    return request<import("@/types").Advisory>(`/intelligence/advisory?${q.toString()}`);
  },
  geocode: (q: string, limit = 5) =>
    request<{ results: import("@/types").GeoPlace[] }>(`/intelligence/geocode?q=${encodeURIComponent(q)}&limit=${limit}`),
  reverseGeocode: (lat: number, lon: number) =>
    request<{ result: import("@/types").GeoPlace | null }>(`/intelligence/reverse?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}`),
  getSatelliteLayers: () => request<{ layers: import("@/types").SatelliteLayer[] }>("/intelligence/satellite-layers"),
  listNotifications: () => request<any[]>("/notifications"),
  syncNotifications: () => request<any>("/notifications/sync", { method: "POST" }),
  markNotificationRead: (id: string) => request<any>(`/notifications/${id}/read`, { method: "PATCH" }),
};

export { API_BASE };
