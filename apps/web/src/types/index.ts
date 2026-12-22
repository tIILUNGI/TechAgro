export type HealthStatus = {
  status: string;
  service: string;
  environment: string;
  database: string;
  api_version: string;
};

export type Organization = {
  id: string;
  name: string;
  slug: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type User = {
  id: string;
  organization_id: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type AuthResponse = {
  access_token: string;
  token_type: string;
  user: User;
};

export type UserCreateInput = {
  full_name: string;
  email: string;
  password: string;
  role: string;
};

export type UserUpdateInput = {
  full_name?: string;
  role?: string;
  is_active?: boolean;
};

export type AuditLog = {
  id: string;
  organization_id?: string | null;
  actor_user_id?: string | null;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  details?: Record<string, unknown> | null;
  ip_address?: string | null;
  created_at: string;
};

export type CropCycle = {
  id: string;
  parcel_id: string;
  crop_id?: string | null;
  crop_name: string;
  variety?: string | null;
  season?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  expected_yield_tons?: number | string | null;
  status: string;
  created_at: string;
  updated_at: string;
};

export type CropCycleCreateInput = {
  parcel_id: string;
  crop_id?: string;
  crop_name: string;
  variety?: string;
  season?: string;
  start_date?: string;
  end_date?: string;
  expected_yield_tons?: number;
  status?: string;
};

export type Farm = {
  id: string;
  organization_id: string;
  name: string;
  location?: string | null;
  province?: string | null;
  area_ha?: number | string | null;
  description?: string | null;
  created_at: string;
  updated_at: string;
};

export type Parcel = {
  id: string;
  farm_id: string;
  name: string;
  area_ha?: number | string | null;
  soil_type?: string | null;
  geometry?: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
};

export type FarmCreateInput = {
  organization_id: string;
  name: string;
  location?: string;
  province?: string;
  area_ha?: number;
  description?: string;
};

export type ParcelCreateInput = {
  farm_id: string;
  name: string;
  area_ha?: number;
  soil_type?: string;
  geometry?: Record<string, unknown> | null;
};

export type ParcelUpdateInput = {
  name?: string;
  area_ha?: number;
  soil_type?: string;
  geometry?: Record<string, unknown> | null;
};

export type CropCycleUpdateInput = {
  crop_name?: string;
  variety?: string;
  season?: string;
  start_date?: string;
  end_date?: string;
  expected_yield_tons?: number;
  status?: string;
};

export type FieldObservation = {
  id: string; parcel_id: string; observed_at: string; observation_type: string; severity: string; notes: string; observed_by_user_id?: string | null; created_at: string;
};
export type SatelliteObservation = {
  id: string; parcel_id: string; provider: string; source_reference?: string | null; acquisition_date: string; processing_date?: string | null;
  cloud_coverage?: number | null; spatial_resolution_m?: number | null; ndvi?: number | null; ndmi?: number | null; evi?: number | null;
  raw_bands?: Record<string, unknown> | null; quality_metadata?: Record<string, unknown> | null; created_at: string;
};
export type ClimateObservation = {
  id: string; parcel_id: string; provider: string; source_reference?: string | null; observation_date: string;
  temp_min_c?: number | null; temp_max_c?: number | null; precipitation_mm?: number | null; humidity_pct?: number | null; wind_speed_ms?: number | null; created_at: string;
};
export type VisionAnalysis = {
  id: string; organization_id: string; parcel_id?: string | null; crop_cycle_id?: string | null; task: string;
  model_name: string; model_version: string; image_path: string; image_mime: string; image_size_bytes: number;
  result_label: string; confidence: number; is_inconclusive: boolean; explanation?: string | null; limitations?: string | null; raw_output?: Record<string, unknown> | null; created_at: string;
};

export type Crop = { id: string; organization_id: string; name: string; variety?: string | null; notes?: string | null; created_at: string; };
export type FieldActivity = { id: string; parcel_id: string; crop_cycle_id?: string | null; activity_type: string; title: string; status: string; scheduled_date?: string | null; completed_at?: string | null; notes?: string | null; created_at: string; };

export type HarvestBatch = {
  id: string; organization_id: string; parcel_id: string; crop_cycle_id?: string | null;
  batch_code: string; harvest_date: string; quantity?: number | string | null; unit: string; status: string;
  destination?: string | null; notes?: string | null; created_at: string; updated_at: string;
};

export type HarvestEvent = { id: string; harvest_batch_id: string; event_type: string; event_time: string; location?: string | null; notes?: string | null; created_at: string; };

export type PostHarvestLot = { id: string; organization_id: string; harvest_batch_id: string; lot_code: string; storage_location?: string | null; status: string; quantity?: number | string | null; unit: string; received_date?: string | null; notes?: string | null; created_at: string; };
export type QualityAssessment = { id: string; postharvest_lot_id: string; assessed_date: string; grade?: string | null; moisture_pct?: number | string | null; defects_pct?: number | string | null; temperature_c?: number | string | null; status: string; notes?: string | null; created_at: string; };
export type StorageReading = { id: string; postharvest_lot_id: string; recorded_at: string; temperature_c?: number | string | null; humidity_pct?: number | string | null; location?: string | null; notes?: string | null; created_at: string; };

export type StockItem = { id: string; organization_id: string; postharvest_lot_id?: string | null; product_name: string; quantity_available: number | string; unit: string; status: string; created_at: string; };
export type MarketListing = { id: string; organization_id: string; stock_item_id: string; title: string; price_per_unit: number | string; currency: string; quantity_listed: number | string; status: string; created_at: string; };
export type Order = { id: string; organization_id: string; listing_id: string; buyer_name: string; quantity: number | string; status: string; notes?: string | null; created_at: string; };
