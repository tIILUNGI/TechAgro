"""Live agro-climate intelligence for TECAGRO.

Everything in this module is computed from real upstream data (Open-Meteo
forecast/ET0, OpenStreetMap Nominatim, NASA GIBS WMTS capabilities) plus
transparent reference parameters (FAO-56 crop coefficients). No synthetic
weather, yields or disease diagnoses are produced.
"""
from __future__ import annotations

import math
import time
import xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta, timezone
from typing import Any

import httpx

OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"
NOMINATIM_BASE = "https://nominatim.openstreetmap.org"
GIBS_CAPS_URL = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/1.0.0/WMTSCapabilities.xml"

LOCAL_TZ = timezone(timedelta(hours=1))  # Africa/Luanda (WAT, sem horário de verão)
HTTP_HEADERS = {"User-Agent": "TECAGRO/1.0 (inteligencia agricola; desenvolvimento local)"}

# Coeficientes de cultura e durações de fase (dias) aproximados da FAO-56 (Tabela 12).
# Os valores são pontos de partida; devem ser ajustados à variedade e às condições locais.
CROP_PROFILES: dict[str, dict[str, Any]] = {
    "milho": {"label": "Milho", "kc_ini": 0.30, "kc_mid": 1.20, "kc_end": 0.35, "stages": [20, 35, 40, 30], "heat_tmax": 32.0},
    "feijao": {"label": "Feijão", "kc_ini": 0.40, "kc_mid": 1.15, "kc_end": 0.35, "stages": [20, 30, 30, 20], "heat_tmax": 32.0},
    "cafe": {"label": "Café", "kc_ini": 0.95, "kc_mid": 1.00, "kc_end": 0.95, "stages": [30, 60, 90, 60], "heat_tmax": 32.0, "perennial": True},
    "mandioca": {"label": "Mandioca", "kc_ini": 0.30, "kc_mid": 0.80, "kc_end": 0.30, "stages": [30, 60, 90, 60], "heat_tmax": 35.0},
    "tomate": {"label": "Tomate", "kc_ini": 0.60, "kc_mid": 1.15, "kc_end": 0.80, "stages": [30, 40, 40, 25], "heat_tmax": 32.0},
    "banana": {"label": "Banana", "kc_ini": 0.50, "kc_mid": 1.20, "kc_end": 1.10, "stages": [60, 90, 90, 60], "heat_tmax": 34.0, "perennial": True},
    "batata": {"label": "Batata", "kc_ini": 0.50, "kc_mid": 1.15, "kc_end": 0.75, "stages": [25, 30, 45, 30], "heat_tmax": 30.0},
    "arroz": {"label": "Arroz", "kc_ini": 1.05, "kc_mid": 1.20, "kc_end": 0.90, "stages": [30, 40, 40, 30], "heat_tmax": 35.0},
    "soja": {"label": "Soja", "kc_ini": 0.40, "kc_mid": 1.15, "kc_end": 0.50, "stages": [20, 35, 60, 25], "heat_tmax": 33.0},
    "hortalicas": {"label": "Hortícolas", "kc_ini": 0.70, "kc_mid": 1.05, "kc_end": 0.95, "stages": [25, 35, 40, 20], "heat_tmax": 32.0},
    "pastagem": {"label": "Pastagem", "kc_ini": 0.40, "kc_mid": 0.95, "kc_end": 0.90, "stages": [20, 30, 60, 30], "heat_tmax": 35.0, "perennial": True},
    "girassol": {"label": "Girassol", "kc_ini": 0.35, "kc_mid": 1.15, "kc_end": 0.35, "stages": [25, 35, 45, 25], "heat_tmax": 34.0},
    "amendoim": {"label": "Amendoim", "kc_ini": 0.40, "kc_mid": 1.15, "kc_end": 0.60, "stages": [30, 35, 45, 25], "heat_tmax": 34.0},
    "sorgo": {"label": "Sorgo", "kc_ini": 0.30, "kc_mid": 1.00, "kc_end": 0.55, "stages": [20, 35, 40, 30], "heat_tmax": 36.0},
    "trigo": {"label": "Trigo", "kc_ini": 0.40, "kc_mid": 1.15, "kc_end": 0.30, "stages": [20, 30, 60, 30], "heat_tmax": 32.0},
    "cebola": {"label": "Cebola", "kc_ini": 0.70, "kc_mid": 1.05, "kc_end": 0.75, "stages": [15, 25, 70, 40], "heat_tmax": 33.0},
    "citrinos": {"label": "Citrinos", "kc_ini": 0.80, "kc_mid": 0.90, "kc_end": 0.85, "stages": [30, 60, 90, 60], "heat_tmax": 38.0, "perennial": True},
    "ananas": {"label": "Ananás", "kc_ini": 0.50, "kc_mid": 0.95, "kc_end": 0.85, "stages": [60, 100, 120, 60], "heat_tmax": 35.0, "perennial": True},
    "algodao": {"label": "Algodão", "kc_ini": 0.35, "kc_mid": 1.20, "kc_end": 0.70, "stages": [30, 50, 55, 45], "heat_tmax": 36.0},
    "geral": {"label": "Cultura genérica", "kc_ini": 1.00, "kc_mid": 1.00, "kc_end": 1.00, "stages": [30, 30, 30, 30], "heat_tmax": 33.0},
}

WMO_LABELS: dict[int, str] = {
    0: "Céu limpo",
    1: "Principalmente limpo",
    2: "Parcialmente nublado",
    3: "Nublado",
    45: "Nevoeiro",
    48: "Nevoeiro com geada",
    51: "Chuvisco fraco",
    53: "Chuvisco moderado",
    55: "Chuvisco forte",
    56: "Chuvisco gelado fraco",
    57: "Chuvisco gelado forte",
    61: "Chuva fraca",
    63: "Chuva moderada",
    65: "Chuva forte",
    66: "Chuva gelada fraca",
    67: "Chuva gelada forte",
    71: "Neve fraca",
    73: "Neve moderada",
    75: "Neve forte",
    77: "Grãos de neve",
    80: "Aguaceiros fracos",
    81: "Aguaceiros moderados",
    82: "Aguaceiros fortes",
    85: "Aguaceiros de neve fracos",
    86: "Aguaceiros de neve fortes",
    95: "Trovoada",
    96: "Trovoada com granizo fraco",
    99: "Trovoada com granizo forte",
}


class UpstreamDataError(RuntimeError):
    """Erro ao obter dados de um serviço externo."""


def weather_label(code: Any) -> str:
    try:
        return WMO_LABELS.get(int(code), "Condição não classificada")
    except (TypeError, ValueError):
        return "Condição não classificada"


def _num(value: Any, default: float | None = None) -> float | None:
    if value is None or value == "":
        return default
    try:
        out = float(value)
    except (TypeError, ValueError):
        return default
    if math.isnan(out) or math.isinf(out):
        return default
    return out


def _r(value: float | None, nd: int = 1) -> float | None:
    return None if value is None else round(float(value), nd)


def _fmt(value: float, nd: int = 1) -> str:
    return f"{value:.{nd}f}".replace(".", ",")


def _iso(d: date) -> str:
    return d.isoformat()


def crop_profile(crop: str) -> dict[str, Any]:
    profile = CROP_PROFILES.get(crop)
    if not profile:
        raise ValueError(f"Cultura não suportada: {crop}")
    return profile


def kc_for_date(profile: dict[str, Any], planting_date: date | None, when: date) -> tuple[float, str, float]:
    """Devolve (Kc, rótulo da fase, dias após o plantio)."""
    if planting_date is None:
        return float(profile["kc_mid"]), "Fase não determinada (Kc de pleno desenvolvimento)", -1.0
    dap = (when - planting_date).days
    if dap < 0:
        return float(profile["kc_ini"]), "Antes do plantio (Kc inicial)", float(dap)
    if profile.get("perennial"):
        if dap <= 30:
            return float(profile["kc_ini"]), "Instalação (perene)", float(dap)
        if dap <= 120:
            t = (dap - 30) / 90.0
            return float(profile["kc_ini"]) + t * (float(profile["kc_mid"]) - float(profile["kc_ini"])), "Desenvolvimento (perene)", float(dap)
        return float(profile["kc_mid"]), "Produção (perene)", float(dap)

    l1, l2, l3, l4 = [int(x) for x in profile["stages"]]
    kc_ini, kc_mid, kc_end = float(profile["kc_ini"]), float(profile["kc_mid"]), float(profile["kc_end"])
    if dap < l1:
        return kc_ini, "Fase inicial", float(dap)
    if dap < l1 + l2:
        t = (dap - l1) / max(l2, 1)
        return kc_ini + t * (kc_mid - kc_ini), "Desenvolvimento", float(dap)
    if dap < l1 + l2 + l3:
        return kc_mid, "Meio da estação", float(dap)
    if dap < l1 + l2 + l3 + l4:
        t = (dap - (l1 + l2 + l3)) / max(l4, 1)
        return kc_mid + t * (kc_end - kc_mid), "Maturação", float(dap)
    return kc_end, "Final do ciclo", float(dap)


def crop_cycle_info(profile: dict[str, Any], planting_date: date | None, today: date) -> dict[str, Any]:
    kc, stage_label, dap = kc_for_date(profile, planting_date, today)
    total = int(sum(profile["stages"]))
    return {
        "kc": round(kc, 3),
        "stage_label": stage_label,
        "days_after_planting": int(dap) if dap >= 0 else None,
        "cycle_total_days": total,
        "planting_date": _iso(planting_date) if planting_date else None,
    }


async def fetch_forecast(lat: float, lon: float) -> dict[str, Any]:
    params = {
        "latitude": f"{lat:.5f}",
        "longitude": f"{lon:.5f}",
        "current": "temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,soil_moisture_0_to_7cm,is_day",
        "hourly": "temperature_2m,relative_humidity_2m,precipitation_probability,precipitation,wind_speed_10m,wind_gusts_10m,cloud_cover",
        "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,et0_fao_evapotranspiration,wind_speed_10m_max,sunrise,sunset",
        "timezone": "Africa/Luanda",
        "forecast_days": 7,
        "past_days": 7,
        "wind_speed_unit": "kmh",
        "temperature_unit": "celsius",
        "precipitation_unit": "mm",
    }
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.get(OPEN_METEO_URL, params=params)
            resp.raise_for_status()
            data = resp.json()
    except Exception as exc:  # noqa: BLE001
        raise UpstreamDataError("Não foi possível obter a previsão meteorológica (Open-Meteo). Tente novamente dentro de momentos.") from exc
    if not isinstance(data, dict) or "daily" not in data or "hourly" not in data:
        raise UpstreamDataError("Resposta inválida do serviço meteorológico (Open-Meteo).")
    return data


def _daily_series(daily: dict[str, Any], key: str, n: int) -> list[Any]:
    vals = daily.get(key)
    if not isinstance(vals, list):
        return [None] * n
    return (vals + [None] * n)[:n]


def _history_and_forecast(
    forecast: dict[str, Any],
    profile: dict[str, Any],
    planting_date: date | None,
    area_ha: float | None,
    today: date,
) -> dict[str, Any]:
    daily = forecast.get("daily") or {}
    dates_raw = daily.get("time") or []
    dates: list[date] = []
    for d in dates_raw:
        try:
            dates.append(date.fromisoformat(str(d)[:10]))
        except ValueError:
            continue
    if not dates:
        raise UpstreamDataError("Sem datas na previsão meteorológica.")

    n = len(dates)
    tmax = _daily_series(daily, "temperature_2m_max", n)
    tmin = _daily_series(daily, "temperature_2m_min", n)
    rain = _daily_series(daily, "precipitation_sum", n)
    rain_prob = _daily_series(daily, "precipitation_probability_max", n)
    et0 = _daily_series(daily, "et0_fao_evapotranspiration", n)
    codes = _daily_series(daily, "weather_code", n)
    wind_max = _daily_series(daily, "wind_speed_10m_max", n)

    today_idx = next((i for i, d in enumerate(dates) if d == today), None)
    if today_idx is None:
        today_idx = next((i for i, d in enumerate(dates) if d > today), None)
    if today_idx is None:
        today_idx = max(0, n - 1)

    def day_row(i: int) -> dict[str, Any]:
        d = dates[i]
        kc, stage_label, _ = kc_for_date(profile, planting_date, d)
        e = _num(et0[i], 0.0) or 0.0
        rn = _num(rain[i], 0.0) or 0.0
        etc = e * kc
        eff = min(rn * 0.8, etc)
        net = max(0.0, etc - eff)
        m3_ha = net * 10.0
        tm = _num(tmax[i])
        tn = _num(tmin[i])
        gdd = max(0.0, ((tm if tm is not None else (tn or 0.0)) + (tn if tn is not None else (tm or 0.0))) / 2.0 - 10.0) if (tm is not None or tn is not None) else 0.0
        return {
            "date": _iso(d),
            "weather_code": int(codes[i]) if _num(codes[i]) is not None else None,
            "weather_label": weather_label(codes[i]),
            "tmax_c": _r(tm, 1),
            "tmin_c": _r(tn, 1),
            "rain_mm": _r(rn, 1),
            "rain_prob_pct": _r(_num(rain_prob[i]), 0),
            "et0_mm": _r(e, 1),
            "kc": round(kc, 3),
            "stage_label": stage_label,
            "etc_mm": _r(etc, 1),
            "effective_rain_mm": _r(eff, 1),
            "irrigation_need_mm": _r(net, 1),
            "irrigation_need_m3_ha": _r(m3_ha, 1),
            "irrigation_need_m3": _r(m3_ha * area_ha, 1) if area_ha else None,
            "wind_max_kmh": _r(_num(wind_max[i]), 0),
            "gdd": _r(gdd, 1),
        }

    forecast_rows = [day_row(i) for i in range(today_idx, min(n, today_idx + 7))]
    history_rows = [day_row(i) for i in range(max(0, today_idx - 7), today_idx)]

    def total(rows: list[dict[str, Any]], key: str) -> float:
        return round(sum(float(r.get(key) or 0.0) for r in rows), 1)

    week = {
        "days": forecast_rows,
        "rain_mm": total(forecast_rows, "rain_mm"),
        "et0_mm": total(forecast_rows, "et0_mm"),
        "etc_mm": total(forecast_rows, "etc_mm"),
        "effective_rain_mm": total(forecast_rows, "effective_rain_mm"),
        "irrigation_need_mm": total(forecast_rows, "irrigation_need_mm"),
        "irrigation_need_m3_ha": total(forecast_rows, "irrigation_need_m3_ha"),
        "irrigation_need_m3": round(total(forecast_rows, "irrigation_need_m3_ha") * area_ha, 1) if area_ha else None,
        "gdd": total(forecast_rows, "gdd"),
    }
    history = {
        "days": history_rows,
        "rain_mm": total(history_rows, "rain_mm"),
        "et0_mm": total(history_rows, "et0_mm"),
        "etc_mm": total(history_rows, "etc_mm"),
        "effective_rain_mm": total(history_rows, "effective_rain_mm"),
        "irrigation_need_mm": total(history_rows, "irrigation_need_mm"),
        "irrigation_need_m3_ha": total(history_rows, "irrigation_need_m3_ha"),
        "irrigation_need_m3": round(total(history_rows, "irrigation_need_m3_ha") * area_ha, 1) if area_ha else None,
    }
    return {"today_idx": today_idx, "dates": dates, "today": forecast_rows[0] if forecast_rows else None, "week": week, "history": history}


def _spray_windows(hourly: dict[str, Any], start_time: datetime, hours: int = 48) -> tuple[list[dict[str, Any]], int]:
    times_raw = hourly.get("time") or []
    times: list[datetime] = []
    for t in times_raw:
        try:
            times.append(datetime.fromisoformat(str(t)))
        except ValueError:
            continue
    if not times:
        return [], 0
    start_idx = next((i for i, t in enumerate(times) if t >= start_time.replace(minute=0, second=0, microsecond=0, tzinfo=None)), len(times))
    end_idx = min(len(times), start_idx + hours)
    idxs = list(range(start_idx, end_idx))
    if not idxs:
        return [], 0

    def col(key: str, i: int) -> float:
        vals = hourly.get(key)
        if not isinstance(vals, list) or i >= len(vals):
            return 0.0
        return _num(vals[i], 0.0) or 0.0

    suitable: list[bool] = []
    rows: list[dict[str, float]] = []
    for i in idxs:
        wind = col("wind_speed_10m", i)
        gust = col("wind_gusts_10m", i) or wind
        prob = col("precipitation_probability", i)
        precip = col("precipitation", i)
        temp = col("temperature_2m", i)
        rh = col("relative_humidity_2m", i)
        ok = (
            wind <= 12.0
            and gust <= 22.0
            and prob <= 30.0
            and precip < 0.2
            and 8.0 <= temp <= 30.0
            and 30.0 <= rh <= 95.0
        )
        suitable.append(ok)
        rows.append({"wind": wind, "gust": gust, "prob": prob, "precip": precip, "temp": temp, "rh": rh})

    windows: list[dict[str, Any]] = []
    i = 0
    while i < len(idxs) and len(windows) < 3:
        if not suitable[i]:
            i += 1
            continue
        j = i
        while j + 1 < len(idxs) and suitable[j + 1]:
            j += 1
        seg = rows[i : j + 1]
        count = len(seg)
        start_dt = times[idxs[i]]
        end_dt = times[idxs[j]] + timedelta(hours=1)
        windows.append({
            "start": start_dt.isoformat(),
            "end": end_dt.isoformat(),
            "hours": count,
            "avg_wind_kmh": round(sum(r["wind"] for r in seg) / count, 1),
            "max_gust_kmh": round(max(r["gust"] for r in seg), 1),
            "avg_temp_c": round(sum(r["temp"] for r in seg) / count, 1),
            "avg_humidity_pct": round(sum(r["rh"] for r in seg) / count, 0),
            "max_rain_prob_pct": round(max(r["prob"] for r in seg), 0),
            "max_precip_mm": round(max(r["precip"] for r in seg), 2),
        })
        i = j + 1
    return windows, len(idxs)


def _disease_risk(hourly: dict[str, Any], start_time: datetime, hours: int = 72) -> dict[str, Any]:
    times_raw = hourly.get("time") or []
    times: list[datetime] = []
    for t in times_raw:
        try:
            times.append(datetime.fromisoformat(str(t)))
        except ValueError:
            continue
    if not times:
        return {"level": "unknown", "label": "Sem dados", "max_consecutive_hours": 0, "favorable_hours": 0, "window_start": None, "window_end": None, "message": "Sem dados horários suficientes para estimar o indicador."}
    start_idx = next((i for i, t in enumerate(times) if t >= start_time.replace(minute=0, second=0, microsecond=0, tzinfo=None)), len(times))
    end_idx = min(len(times), start_idx + hours)

    def col(key: str, i: int) -> float:
        vals = hourly.get(key)
        if not isinstance(vals, list) or i >= len(vals):
            return 0.0
        return _num(vals[i], 0.0) or 0.0

    favorable: list[bool] = []
    for i in range(start_idx, end_idx):
        rh = col("relative_humidity_2m", i)
        temp = col("temperature_2m", i)
        precip = col("precipitation", i)
        favorable.append((rh >= 85.0 or precip >= 0.2) and 10.0 <= temp <= 30.0)

    best_len = 0
    best_start = -1
    cur_len = 0
    cur_start = -1
    for k, ok in enumerate(favorable):
        if ok:
            if cur_len == 0:
                cur_start = k
            cur_len += 1
            if cur_len > best_len:
                best_len = cur_len
                best_start = cur_start
        else:
            cur_len = 0

    total_fav = sum(1 for x in favorable if x)
    if best_len >= 10:
        level, label = "high", "Elevado"
    elif best_len >= 5:
        level, label = "moderate", "Moderado"
    else:
        level, label = "low", "Baixo"

    window_start = times[start_idx + best_start].isoformat() if best_start >= 0 else None
    window_end = (times[start_idx + best_start + best_len - 1] + timedelta(hours=1)).isoformat() if best_start >= 0 else None
    return {
        "level": level,
        "label": label,
        "max_consecutive_hours": best_len,
        "favorable_hours": total_fav,
        "window_start": window_start,
        "window_end": window_end,
        "hours_analyzed": len(favorable),
        "criteria": "Horas consecutivas com humidade relativa >= 85% ou chuva >= 0,2 mm e temperatura entre 10 e 30°C (indicador meteorológico de risco fúngico; não é diagnóstico).",
        "message": (
            f"Prevêem-se até {best_len} hora(s) consecutivas com condições favoráveis a doenças fúngicas nas próximas 72 h."
            if best_len > 0
            else "Não se prevêem condições prolongadas de humidade elevada nas próximas 72 h."
        ),
    }


def _heat_info(profile: dict[str, Any], week_days: list[dict[str, Any]]) -> dict[str, Any]:
    threshold = float(profile["heat_tmax"])
    hot = [d for d in week_days if d.get("tmax_c") is not None and float(d["tmax_c"]) >= threshold]
    hottest = max([float(d["tmax_c"]) for d in week_days if d.get("tmax_c") is not None], default=None)
    return {
        "threshold_c": threshold,
        "days_over_threshold": len(hot),
        "dates": [d["date"] for d in hot],
        "max_tmax_c": _r(hottest, 1),
        "label": "Elevado" if len(hot) >= 2 else ("Moderado" if len(hot) == 1 else "Baixo"),
    }


def _format_window(win: dict[str, Any]) -> str:
    try:
        s = datetime.fromisoformat(win["start"])
        e = datetime.fromisoformat(win["end"])
        return f"{s.strftime('%d/%m %H:%M')} a {e.strftime('%d/%m %H:%M')}"
    except Exception:  # noqa: BLE001
        return f"{win.get('start', '')} a {win.get('end', '')}"


def build_advisory(
    forecast: dict[str, Any],
    *,
    lat: float,
    lon: float,
    crop: str = "milho",
    planting_date: date | None = None,
    area_ha: float | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    profile = crop_profile(crop)
    now_local = now.astimezone(LOCAL_TZ) if now else datetime.now(LOCAL_TZ)
    today = now_local.date()
    series = _history_and_forecast(forecast, profile, planting_date, area_ha, today)
    today_row = series["today"]
    week = series["week"]
    history = series["history"]
    if today_row is None:
        raise UpstreamDataError("Sem previsão para a data atual.")

    current_raw = forecast.get("current") or {}
    soil_raw = _num(current_raw.get("soil_moisture_0_to_7cm"))
    soil_pct = round(soil_raw * 100.0, 1) if soil_raw is not None else None
    current = {
        "time": current_raw.get("time"),
        "temperature_c": _r(_num(current_raw.get("temperature_2m")), 1),
        "humidity_pct": _r(_num(current_raw.get("relative_humidity_2m")), 0),
        "precipitation_mm": _r(_num(current_raw.get("precipitation"), 0.0), 1),
        "wind_speed_kmh": _r(_num(current_raw.get("wind_speed_10m")), 1),
        "wind_gusts_kmh": _r(_num(current_raw.get("wind_gusts_10m")), 1),
        "weather_code": int(_num(current_raw.get("weather_code"))) if _num(current_raw.get("weather_code")) is not None else None,
        "weather_label": weather_label(current_raw.get("weather_code")),
        "soil_moisture_model_pct": soil_pct,
        "is_day": bool(current_raw.get("is_day")) if current_raw.get("is_day") is not None else None,
    }

    hourly_section = forecast.get("hourly") or {}
    hourly_start = now_local.replace(tzinfo=None, minute=0, second=0, microsecond=0)
    spray_windows, spray_hours_analyzed = _spray_windows(hourly_section, hourly_start, hours=48)
    disease = _disease_risk(hourly_section, hourly_start, hours=72)
    heat = _heat_info(profile, week["days"])

    # Chuva intensa nos próximos 3 dias
    heavy = [d for d in week["days"][:3] if float(d.get("rain_mm") or 0.0) >= 30.0]
    heavy_sum = round(sum(float(d["rain_mm"]) for d in heavy), 1)

    alerts: list[dict[str, Any]] = []
    actions: list[dict[str, Any]] = []

    def add_alert(sev: str, cat: str, title: str, message: str, recommendation: str) -> None:
        alerts.append({"severity": sev, "category": cat, "title": title, "message": message, "recommendation": recommendation})

    # 1. Rega hoje
    need_today = float(today_row["irrigation_need_mm"] or 0.0)
    need_today_m3_ha = float(today_row["irrigation_need_m3_ha"] or 0.0)
    total_today_m3 = today_row.get("irrigation_need_m3")
    area_txt = f" ({_fmt(float(total_today_m3), 1)} m³ para {_fmt(area_ha or 0, 2)} ha)" if (area_ha and total_today_m3 is not None) else ""
    if need_today >= 6.0:
        add_alert(
            "warning", "irrigation", "Rega necessária hoje",
            f"Necessidade estimada de {_fmt(need_today)} mm ({_fmt(need_today_m3_ha, 1)} m³/ha){area_txt}.",
            "Programe a rega para o início da manhã ou fim do dia para reduzir perdas por evaporação.",
        )
    elif need_today >= 1.0:
        add_alert(
            "info", "irrigation", "Rega ligeira aconselhada hoje",
            f"Necessidade estimada de {_fmt(need_today)} mm ({_fmt(need_today_m3_ha, 1)} m³/ha){area_txt}.",
            "Aplique a dotação indicada e confirme a humidade real do solo no campo.",
        )
    else:
        add_alert(
            "info", "irrigation", "Sem necessidade de rega hoje",
            f"Chuva prevista ({_fmt(float(today_row['rain_mm'] or 0.0))} mm) cobre a necessidade estimada da cultura.",
            "Mantenha a monitorização; reavalie amanhã com a nova previsão.",
        )
    if need_today >= 1.0:
        actions.append({
            "priority": 1, "category": "irrigation", "title": f"Rega hoje: {_fmt(need_today)} mm",
            "detail": f"Equivale a {_fmt(need_today_m3_ha, 1)} m³/ha" + (f" ou {_fmt(float(total_today_m3), 1)} m³ na área indicada" if (area_ha and total_today_m3 is not None) else "") + ". Aplicar ao início da manhã ou ao fim do dia.",
        })

    # 2. Semana
    week_need = float(week["irrigation_need_mm"])
    week_need_m3_ha = float(week["irrigation_need_m3_ha"])
    if week_need >= 25.0:
        add_alert(
            "warning", "irrigation", "Necessidade hídrica semanal elevada",
            f"Próximos 7 dias: {_fmt(week_need)} mm ({_fmt(week_need_m3_ha, 1)} m³/ha) de rega estimada, com chuva prevista de {_fmt(float(week['rain_mm']))} mm.",
            "Planeie as regas por turnos e verifique a capacidade do sistema de irrigação.",
        )
    elif week_need >= 8.0:
        add_alert(
            "info", "irrigation", "Necessidade hídrica moderada esta semana",
            f"Próximos 7 dias: {_fmt(week_need)} mm ({_fmt(week_need_m3_ha, 1)} m³/ha) de rega estimada; chuva prevista {_fmt(float(week['rain_mm']))} mm.",
            "Distribua a rega pelos dias com maior necessidade hídrica.",
        )
    if week_need >= 8.0:
        actions.append({
            "priority": 2, "category": "irrigation", "title": f"Planear rega semanal: {_fmt(week_need)} mm",
            "detail": f"{_fmt(week_need_m3_ha, 1)} m³/ha acumulados em 7 dias" + (f" ({_fmt(float(week['irrigation_need_m3'] or 0.0), 1)} m³ na área indicada)" if area_ha and week.get("irrigation_need_m3") is not None else "") + ". Ajustar à chuva que efetivamente cair.",
        })

    # 3. Chuva intensa
    if heavy:
        add_alert(
            "warning", "rain", "Chuva intensa prevista",
            f"{len(heavy)} dia(s) nos próximos 3 dias com precipitação prevista >= 30 mm (total {_fmt(heavy_sum)} mm).",
            "Adie rega e fertilização antes da chuva, verifique drenagem e evite circulação de máquinas em solo saturado.",
        )
        actions.append({
            "priority": 1, "category": "rain", "title": "Proteger o solo antes da chuva forte",
            "detail": f"Previstos {_fmt(heavy_sum)} mm em {len(heavy)} dia(s). Adie rega/fertilização e confirme escoamento e drenagem.",
        })

    # 4. Histórico seco
    hist_rain = float(history["rain_mm"])
    if hist_rain < 2.0 and float(history["irrigation_need_mm"]) >= 8.0:
        add_alert(
            "warning", "rain", "Sem chuva significativa nos últimos 7 dias",
            f"Chuva acumulada nos últimos 7 dias: {_fmt(hist_rain)} mm; necessidade hídrica estimada no período: {_fmt(float(history['irrigation_need_mm']))} mm.",
            "Verifique o estado hídrico do solo e antecipe a rega se as plantas mostrarem sinais de stress.",
        )

    # 5. Calor
    if heat["days_over_threshold"] > 0:
        sev = "warning" if heat["days_over_threshold"] < 2 else "critical"
        add_alert(
            sev, "heat", "Calor acima do limiar da cultura",
            f"{heat['days_over_threshold']} dia(s) previstos com Tmax >= {_fmt(float(heat['threshold_c']), 0)}°C (máxima prevista {_fmt(float(heat['max_tmax_c'] or 0.0))}°C).",
            "Reforce a rega ao início da manhã/fim do dia, aplique cobertura morta e evite fertilização ou pulverização nas horas de maior calor.",
        )
        actions.append({
            "priority": 2, "category": "heat", "title": "Proteger a cultura do calor",
            "detail": f"Máxima prevista de {_fmt(float(heat['max_tmax_c'] or 0.0))}°C (limiar {_fmt(float(heat['threshold_c']), 0)}°C). Reforce a rega ao início da manhã ou fim do dia.",
        })

    # 6. Doenças fúngicas
    if disease["level"] in ("moderate", "high"):
        add_alert(
            "warning", "disease", "Condições favoráveis a doenças fúngicas",
            f"{disease['message']} ({disease['favorable_hours']} h favoráveis no total; janela mais longa a partir de {disease['window_start'][:16].replace('T', ' ') if disease.get('window_start') else 'n/d'}).",
            "Inspeccione as folhas e frutos nas zonas mais húmidas; decida qualquer tratamento com base em observação no campo e orientação agronómica.",
        )
        actions.append({
            "priority": 3, "category": "disease", "title": "Inspecção fitossanitária",
            "detail": f"Indicador {disease['label'].lower()} de risco fúngico nas próximas 72 h. Verifique folhas, caules e frutos, sobretudo em zonas de menor ventilação.",
        })

    # 7. Pulverização
    if spray_windows:
        first = spray_windows[0]
        add_alert(
            "info", "spray", "Janela de pulverização disponível",
            f"Melhor janela nas próximas 48 h: {_format_window(first)} ({first['hours']} h, vento médio {_fmt(float(first['avg_wind_kmh']))} km/h, chuva até {_fmt(float(first['max_rain_prob_pct']), 0)}%).",
            "Confirme o rótulo do produto e as condições no momento da aplicação.",
        )
        actions.append({
            "priority": 2, "category": "spray", "title": f"Pulverizar: {_format_window(first)}",
            "detail": f"Vento médio {_fmt(float(first['avg_wind_kmh']))} km/h, rajadas até {_fmt(float(first['max_gust_kmh']))} km/h, temperatura média {_fmt(float(first['avg_temp_c']))}°C. Respeite o rótulo e as zonas de protecção.",
        })
    else:
        add_alert(
            "info", "spray", "Sem janela ideal de pulverização nas próximas 48 h",
            "Não se prevêem pelo menos duas horas consecutivas com vento, chuva e temperatura dentro dos limites considerados.",
            "Evite pulverizar com vento forte, chuva prevista ou calor intenso; reavalie a previsão nas próximas horas.",
        )
        actions.append({
            "priority": 3, "category": "spray", "title": "Adiar pulverização",
            "detail": "Sem janela estável nas próximas 48 h (vento, chuva ou temperatura). Aguarde novas condições e confirme o rótulo do produto.",
        })

    # 8. Humidade do solo (modelo)
    if soil_pct is not None and soil_pct < 10.0:
        add_alert(
            "warning", "soil", "Humidade do solo baixa (modelo)",
            f"Humidade do solo prevista para 0-7 cm: {_fmt(soil_pct)}% (v/v), indicador de modelo meteorológico.",
            "Confirme com sonda ou inspecção no campo e antecipe a rega se o solo estiver seco.",
        )
        actions.append({
            "priority": 2, "category": "soil", "title": "Confirmar humidade do solo",
            "detail": f"O modelo indica {_fmt(soil_pct)}% (v/v) em 0-7 cm. Verifique com sonda ou ao tato antes de decidir a rega.",
        })

    # Ordenação: critical -> warning -> info, preservando a ordem.
    order = {"critical": 0, "warning": 1, "info": 2}
    alerts.sort(key=lambda a: order.get(a["severity"], 3))
    actions.sort(key=lambda a: int(a["priority"]))

    if not any(a["severity"] in ("critical", "warning") for a in alerts):
        add_alert(
            "info", "general", "Condições previstas dentro dos parâmetros",
            "Não foram identificados alertas meteorológicos relevantes para os próximos dias.",
            "Mantenha a monitorização e confirme o estado da cultura no campo.",
        )

    # Contexto da cultura
    cycle_info = crop_cycle_info(profile, planting_date, today)
    crop_info = {
        "key": crop,
        "label": profile["label"],
        "perennial": bool(profile.get("perennial")),
        "kc_reference": {"ini": profile["kc_ini"], "mid": profile["kc_mid"], "end": profile["kc_end"]},
        "stage_durations_days": profile["stages"],
        "heat_threshold_c": profile["heat_tmax"],
        **cycle_info,
    }

    sources = [
        {"name": "Open-Meteo", "url": "https://open-meteo.com/", "detail": "Previsão horária/diária, temperatura, chuva, vento, humidade e evapotranspiração de referência (ET0, FAO-56)."},
        {"name": "FAO-56 (coeficientes de cultura)", "url": "https://www.fao.org/4/x0490e/x0490e00.htm", "detail": "Valores de referência de Kc e duração das fases de desenvolvimento por cultura (aproximados)."},
        {"name": "NASA GIBS", "url": "https://www.earthdata.nasa.gov/eosdis/science-system-description/eosdis-components/gibs", "detail": "Imagens de NDVI MODIS/VIIRS usadas na página de satélite."},
        {"name": "OpenStreetMap / Nominatim", "url": "https://nominatim.openstreetmap.org/", "detail": "Pesquisa e identificação de locais próximos das coordenadas."},
    ]

    limitations = [
        "As recomendações usam previsão meteorológica por grelha (Open-Meteo) e coeficientes de cultura de referência (FAO-56); não substituem medições no solo, observação no campo ou parecer de um técnico.",
        "A necessidade de rega é uma estimativa: ETc = ET0 x Kc, menos 80% da chuva prevista (limitada à ETc). Não contabiliza rega já aplicada, drenagem nem reserva de água no solo.",
        "O risco de doenças fúngicas é um indicador meteorológico (humidade elevada e temperatura), não um diagnóstico de doença.",
        "A janela de pulverização não considera o rótulo do produto nem restrições legais; confirme sempre o rótulo e as condições reais no momento.",
        "A humidade do solo indicada (0-7 cm) provém do modelo meteorológico, não de uma sonda no terreno.",
    ]
    if planting_date is None:
        limitations.append("Sem data de plantio, foi usado o Kc de pleno desenvolvimento da cultura; indique a data de plantio para ajustar o Kc à fase.")
    if not area_ha:
        limitations.append("Sem área indicada, os volumes de água são apresentados por hectare.")

    return {
        "generated_at": datetime.now(LOCAL_TZ).isoformat(),
        "location": {
            "lat": round(float(lat), 6),
            "lon": round(float(lon), 6),
            "elevation_m": _r(_num(forecast.get("elevation")), 0),
            "timezone": forecast.get("timezone") or "Africa/Luanda",
            "model_elevation_note": "Elevação do ponto mais próximo na grelha do Open-Meteo.",
        },
        "crop": crop_info,
        "current": current,
        "today": today_row,
        "week": week,
        "history": history,
        "spray_windows": spray_windows,
        "spray_hours_analyzed": spray_hours_analyzed,
        "disease": disease,
        "heat": heat,
        "alerts": alerts,
        "actions": actions,
        "sources": sources,
        "limitations": limitations,
    }


async def get_advisory(
    *,
    lat: float,
    lon: float,
    crop: str = "milho",
    planting_date: date | None = None,
    area_ha: float | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    forecast = await fetch_forecast(lat, lon)
    return build_advisory(forecast, lat=lat, lon=lon, crop=crop, planting_date=planting_date, area_ha=area_ha, now=now)


# ---------------------------------------------------------------------------
# Geocodificação (Nominatim) e camadas de satélite (NASA GIBS)
# ---------------------------------------------------------------------------

_CACHE: dict[str, tuple[float, Any]] = {}
_CACHE_TTL = 3600.0
_CACHE_MAX = 256


def _cache_get(key: str) -> Any | None:
    item = _CACHE.get(key)
    if not item:
        return None
    ts, value = item
    if time.time() - ts > _CACHE_TTL:
        _CACHE.pop(key, None)
        return None
    return value


def _cache_set(key: str, value: Any) -> None:
    if len(_CACHE) >= _CACHE_MAX:
        oldest = min(_CACHE, key=lambda k: _CACHE[k][0])
        _CACHE.pop(oldest, None)
    _CACHE[key] = (time.time(), value)


def _short_place(address: dict[str, Any], name: str | None) -> str:
    for key in ("city", "town", "village", "municipality", "county", "state"):
        val = address.get(key)
        if val:
            return str(val)
    return name or "Local sem nome"


async def search_places(query: str, limit: int = 5, country: str = "ao") -> list[dict[str, Any]]:
    q = query.strip()
    if len(q) < 2:
        return []
    key = f"geo:{country}:{q.lower()}:{limit}"
    cached = _cache_get(key)
    if cached is not None:
        return cached
    params = {
        "format": "jsonv2",
        "q": q,
        "limit": str(max(1, min(limit, 8))),
        "addressdetails": "1",
        "accept-language": "pt",
    }
    if country:
        params["countrycodes"] = country
    try:
        async with httpx.AsyncClient(timeout=15.0, headers=HTTP_HEADERS) as client:
            resp = await client.get(f"{NOMINATIM_BASE}/search", params=params)
            resp.raise_for_status()
            raw = resp.json()
    except Exception as exc:  # noqa: BLE001
        raise UpstreamDataError("Não foi possível pesquisar o local (OpenStreetMap/Nominatim). Tente novamente.") from exc
    results: list[dict[str, Any]] = []
    for item in raw if isinstance(raw, list) else []:
        try:
            lat = float(item.get("lat"))
            lon = float(item.get("lon"))
        except (TypeError, ValueError):
            continue
        address = item.get("address") or {}
        results.append({
            "display_name": item.get("display_name") or item.get("name") or q,
            "short_name": _short_place(address, item.get("name")),
            "name": item.get("name") or _short_place(address, None),
            "type": item.get("type"),
            "lat": lat,
            "lon": lon,
            "state": address.get("state"),
            "country": address.get("country"),
        })
    _cache_set(key, results)
    return results


async def reverse_geocode(lat: float, lon: float) -> dict[str, Any] | None:
    key = f"rev:{lat:.4f},{lon:.4f}"
    cached = _cache_get(key)
    if cached is not None:
        return cached
    params = {
        "format": "jsonv2",
        "lat": f"{lat:.6f}",
        "lon": f"{lon:.6f}",
        "zoom": "14",
        "addressdetails": "1",
        "accept-language": "pt",
    }
    try:
        async with httpx.AsyncClient(timeout=15.0, headers=HTTP_HEADERS) as client:
            resp = await client.get(f"{NOMINATIM_BASE}/reverse", params=params)
            resp.raise_for_status()
            raw = resp.json()
    except Exception as exc:  # noqa: BLE001
        raise UpstreamDataError("Não foi possível identificar o local (OpenStreetMap/Nominatim). Tente novamente.") from exc
    if not isinstance(raw, dict) or raw.get("error"):
        return None
    address = raw.get("address") or {}
    short = _short_place(address, raw.get("name"))
    state = address.get("state")
    country = address.get("country")
    context = ", ".join([p for p in [short, state, country] if p])
    result = {
        "display_name": raw.get("display_name") or context or "Local desconhecido",
        "short_name": short,
        "name": raw.get("name") or short,
        "context": context,
        "state": state,
        "country": country,
        "lat": round(float(lat), 6),
        "lon": round(float(lon), 6),
    }
    _cache_set(key, result)
    return result


GIBS_NS = {"w": "http://www.opengis.net/wmts/1.0", "ows": "http://www.opengis.net/ows/1.1"}
GIBS_LAYER_DEFS: list[dict[str, Any]] = [
    {
        "key": "modis_ndvi",
        "identifier": "MODIS_Terra_L3_NDVI_16Day",
        "label": "MODIS Terra NDVI (16 dias, ~250 m)",
        "short_label": "MODIS NDVI 16 dias",
        "step_days": 16,
        "count": 6,
        "description": "Vigor da vegetação em compósitos de 16 dias do sensor MODIS (Terra), resolução aproximada de 250 m. Camada oficial NASA GIBS.",
    },
    {
        "key": "viirs_ndvi",
        "identifier": "VIIRS_NOAA21_NDVI_8Day",
        "label": "VIIRS NOAA-21 NDVI (8 dias, ~250 m)",
        "short_label": "VIIRS NDVI 8 dias",
        "step_days": 8,
        "count": 6,
        "description": "Vigor da vegetação em compósitos de 8 dias do sensor VIIRS (NOAA-21), resolução aproximada de 250 m. Camada oficial NASA GIBS.",
    },
]

_GIBS_CACHE: tuple[float, list[dict[str, Any]]] | None = None


def _parse_gibs_capabilities(xml_text: str) -> dict[str, dict[str, Any]]:
    root = ET.fromstring(xml_text)
    parsed: dict[str, dict[str, Any]] = {}
    wanted = {d["identifier"]: d for d in GIBS_LAYER_DEFS}
    for layer in root.findall(".//w:Layer", GIBS_NS):
        ident_el = layer.find("ows:Identifier", GIBS_NS)
        ident = ident_el.text if ident_el is not None else None
        if not ident or ident not in wanted:
            continue
        default_time = None
        for dim in layer.findall("w:Dimension", GIBS_NS):
            dim_id = dim.find("ows:Identifier", GIBS_NS)
            if dim_id is not None and dim_id.text == "Time":
                default_el = dim.find("w:Default", GIBS_NS)
                if default_el is not None:
                    default_time = default_el.text
        tms = None
        for link in layer.findall("w:TileMatrixSetLink", GIBS_NS):
            el = link.find("w:TileMatrixSet", GIBS_NS)
            if el is not None and el.text:
                tms = el.text
                break
        fmt_el = layer.find("w:Format", GIBS_NS)
        fmt = fmt_el.text if fmt_el is not None else "image/png"
        if default_time and tms:
            parsed[ident] = {"default_time": default_time, "tile_matrix_set": tms, "format": fmt}
    return parsed


def _build_gibs_layers(parsed: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
    layers: list[dict[str, Any]] = []
    for definition in GIBS_LAYER_DEFS:
        info = parsed.get(definition["identifier"])
        if not info:
            continue
        try:
            default_dt = date.fromisoformat(str(info["default_time"])[:10])
        except ValueError:
            continue
        step = int(definition["step_days"])
        dates = [_iso(default_dt - timedelta(days=step * i)) for i in range(int(definition["count"]))]
        tms = info["tile_matrix_set"]
        ext = "jpg" if "jpeg" in str(info["format"]).lower() else "png"
        digits = "".join(ch for ch in str(tms) if ch.isdigit())
        maxzoom = int(digits) if digits else 9
        tile_template = (
            f"https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/{definition['identifier']}/default/{{date}}/"
            f"{tms}/{{z}}/{{y}}/{{x}}.{ext}"
        )
        layers.append({
            "key": definition["key"],
            "label": definition["label"],
            "short_label": definition["short_label"],
            "description": definition["description"],
            "tile_template": tile_template,
            "maxzoom": maxzoom,
            "dates": dates,
            "default_date": dates[0],
            "attribution": "NASA GIBS / EOSDIS (MODIS, VIIRS)",
        })
    return layers


async def get_satellite_layers() -> list[dict[str, Any]]:
    global _GIBS_CACHE
    if _GIBS_CACHE and time.time() - _GIBS_CACHE[0] < 6 * 3600:
        return _GIBS_CACHE[1]
    try:
        async with httpx.AsyncClient(timeout=25.0, headers=HTTP_HEADERS) as client:
            resp = await client.get(GIBS_CAPS_URL)
            resp.raise_for_status()
            parsed = _parse_gibs_capabilities(resp.text)
    except Exception as exc:  # noqa: BLE001
        raise UpstreamDataError("Não foi possível obter a lista de camadas de satélite da NASA GIBS.") from exc
    layers = _build_gibs_layers(parsed)
    _GIBS_CACHE = (time.time(), layers)
    return layers
