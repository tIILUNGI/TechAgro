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

export type GeoPlace = {
  display_name: string;
  short_name: string;
  name?: string | null;
  context?: string | null;
  type?: string | null;
  lat: number;
  lon: number;
  state?: string | null;
  country?: string | null;
};

export type SatelliteLayer = {
  key: string;
  label: string;
  short_label: string;
  description: string;
  tile_template: string;
  maxzoom: number;
  dates: string[];
  default_date: string;
  attribution: string;
};

export type AdvisoryDay = {
  date: string;
  weather_code: number | null;
  weather_label: string;
  tmax_c: number | null;
  tmin_c: number | null;
  rain_mm: number | null;
  rain_prob_pct: number | null;
  et0_mm: number | null;
  kc: number;
  stage_label: string;
  etc_mm: number | null;
  effective_rain_mm: number | null;
  irrigation_need_mm: number | null;
  irrigation_need_m3_ha: number | null;
  irrigation_need_m3: number | null;
  wind_max_kmh: number | null;
  gdd?: number | null;
};

export type AdvisoryAlert = {
  severity: "critical" | "warning" | "info" | string;
  category: string;
  title: string;
  message: string;
  recommendation: string;
};

export type AdvisoryAction = {
  priority: number;
  category: string;
  title: string;
  detail: string;
};

export type AdvisorySprayWindow = {
  start: string;
  end: string;
  hours: number;
  avg_wind_kmh: number;
  max_gust_kmh: number;
  avg_temp_c: number;
  avg_humidity_pct: number;
  max_rain_prob_pct: number;
  max_precip_mm: number;
};

export type Advisory = {
  generated_at: string;
  location: { lat: number; lon: number; elevation_m: number | null; timezone: string; model_elevation_note?: string };
  crop: {
    key: string;
    label: string;
    perennial: boolean;
    kc_reference: { ini: number; mid: number; end: number };
    stage_durations_days: number[];
    heat_threshold_c: number;
    kc: number;
    stage_label: string;
    days_after_planting: number | null;
    cycle_total_days: number;
    planting_date: string | null;
  };
  current: {
    time?: string | null;
    temperature_c: number | null;
    humidity_pct: number | null;
    precipitation_mm: number | null;
    wind_speed_kmh: number | null;
    wind_gusts_kmh: number | null;
    weather_code: number | null;
    weather_label: string;
    soil_moisture_model_pct: number | null;
    is_day?: boolean | null;
  };
  today: AdvisoryDay;
  week: {
    days: AdvisoryDay[];
    rain_mm: number;
    et0_mm: number;
    etc_mm: number;
    effective_rain_mm: number;
    irrigation_need_mm: number;
    irrigation_need_m3_ha: number;
    irrigation_need_m3: number | null;
    gdd?: number;
  };
  history: {
    days: AdvisoryDay[];
    rain_mm: number;
    et0_mm: number;
    etc_mm: number;
    effective_rain_mm: number;
    irrigation_need_mm: number;
    irrigation_need_m3_ha: number;
    irrigation_need_m3: number | null;
  };
  spray_windows: AdvisorySprayWindow[];
  spray_hours_analyzed: number;
  disease: {
    level: string;
    label: string;
    max_consecutive_hours: number;
    favorable_hours: number;
    window_start: string | null;
    window_end: string | null;
    hours_analyzed?: number;
    criteria?: string;
    message: string;
  };
  heat: {
    threshold_c: number;
    days_over_threshold: number;
    dates: string[];
    max_tmax_c: number | null;
    label: string;
  };
  alerts: AdvisoryAlert[];
  actions: AdvisoryAction[];
  sources: Array<{ name: string; url: string; detail: string }>;
  limitations: string[];
};

export type AdvisoryParams = {
  lat: number;
  lon: number;
  crop: string;
  plantingDate?: string;
  areaHa?: number | null;
};
