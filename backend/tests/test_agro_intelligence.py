from datetime import date, datetime, timedelta

from app.services import agro_intelligence as ai


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def register_user(client, *, org_name="Org Intel", org_slug="org-intel", full_name="Test Intel", email="intel@test.com", password="Password123!"):
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "organization_name": org_name,
            "organization_slug": org_slug,
            "full_name": full_name,
            "email": email,
            "password": password,
        },
    )
    assert resp.status_code == 201
    return resp.json()


def make_forecast(today: date, now_hour: datetime | None = None, *, tmax=29.0, rain_today=0.0, et0=5.0, hourly=None):
    daily_dates = [today + timedelta(days=i) for i in range(-7, 7)]
    daily = {
        "time": [d.isoformat() for d in daily_dates],
        "weather_code": [1 for _ in daily_dates],
        "temperature_2m_max": [tmax for _ in daily_dates],
        "temperature_2m_min": [18.0 for _ in daily_dates],
        "precipitation_sum": [rain_today if d == today else 0.0 for d in daily_dates],
        "precipitation_probability_max": [10 for _ in daily_dates],
        "et0_fao_evapotranspiration": [et0 for _ in daily_dates],
        "wind_speed_10m_max": [10.0 for _ in daily_dates],
        "sunrise": ["2026-01-01T05:30" for _ in daily_dates],
        "sunset": ["2026-01-01T18:10" for _ in daily_dates],
    }
    start = today - timedelta(days=7)
    hours = [start + timedelta(hours=i) for i in range(24 * 15)]
    if hourly is None:
        hourly = {
            "time": [h.isoformat() for h in hours],
            "temperature_2m": [22.0 for _ in hours],
            "relative_humidity_2m": [60.0 for _ in hours],
            "precipitation_probability": [0.0 for _ in hours],
            "precipitation": [0.0 for _ in hours],
            "wind_speed_10m": [5.0 for _ in hours],
            "wind_gusts_10m": [10.0 for _ in hours],
            "cloud_cover": [20.0 for _ in hours],
        }
    now_time = (now_hour or datetime(today.year, today.month, today.day, 9, 0)).replace(minute=0, second=0, microsecond=0)
    current = {
        "time": now_time.isoformat(),
        "temperature_2m": 24.0,
        "relative_humidity_2m": 65.0,
        "precipitation": 0.0,
        "weather_code": 1,
        "wind_speed_10m": 8.0,
        "wind_gusts_10m": 14.0,
        "soil_moisture_0_to_7cm": 0.16,
        "is_day": 1,
    }
    return {
        "latitude": -12.776,
        "longitude": 15.739,
        "timezone": "Africa/Luanda",
        "elevation": 1700.0,
        "current": current,
        "hourly": hourly,
        "daily": daily,
    }


def test_kc_for_date_stages_and_perennial():
    milho = ai.CROP_PROFILES["milho"]
    assert ai.kc_for_date(milho, None, date(2026, 1, 1))[0] == milho["kc_mid"]
    kc, label, dap = ai.kc_for_date(milho, date(2026, 1, 1), date(2026, 1, 11))
    assert label == "Fase inicial"
    assert abs(kc - milho["kc_ini"]) < 1e-9
    assert dap == 10.0
    # Meio da estação: 20 + 35 = 55 dias após plantio
    kc_mid, label_mid, _ = ai.kc_for_date(milho, date(2026, 1, 1), date(2026, 3, 1))
    assert label_mid in ("Meio da estação", "Maturação")
    assert milho["kc_ini"] <= kc_mid <= milho["kc_mid"] + 0.2
    cafe = ai.CROP_PROFILES["cafe"]
    assert ai.kc_for_date(cafe, date(2020, 1, 1), date(2026, 1, 1))[1] == "Produção (perene)"


def test_spray_windows_and_disease_risk():
    start = datetime(2026, 1, 1, 0, 0)
    hours = [start + timedelta(hours=i) for i in range(72)]
    hourly = {
        "time": [h.isoformat() for h in hours],
        "wind_speed_10m": [5.0] * 72,
        "wind_gusts_10m": [10.0] * 72,
        "precipitation_probability": [0.0] * 72,
        "precipitation": [0.0] * 72,
        "temperature_2m": [22.0] * 72,
        "relative_humidity_2m": [60.0] * 72,
    }
    # Chuva provável das 10h às 14h: deve dividir a janela.
    for i in range(10, 15):
        hourly["precipitation_probability"][i] = 70.0
    windows, analyzed = ai._spray_windows(hourly, start, hours=36)
    assert analyzed == 36
    assert len(windows) >= 2
    assert windows[0]["start"] == "2026-01-01T00:00:00"
    assert windows[0]["hours"] == 10
    assert windows[1]["start"] == "2026-01-01T15:00:00"

    # Risco fúngico: 12 horas consecutivas com HR >= 85% e temperatura amena => elevado.
    rainy = dict(hourly)
    rainy["relative_humidity_2m"] = [60.0] * 72
    for i in range(5, 17):
        rainy["relative_humidity_2m"][i] = 92.0
    risk = ai._disease_risk(rainy, start, hours=48)
    assert risk["level"] == "high"
    assert risk["max_consecutive_hours"] == 12
    assert risk["window_start"].startswith("2026-01-01T05:00")
    assert risk["window_end"].startswith("2026-01-01T17:00")

    # Poucas horas favoráveis => baixo.
    clear = dict(hourly)
    clear["relative_humidity_2m"] = [60.0] * 72
    assert ai._disease_risk(clear, start, hours=48)["level"] == "low"


def test_build_advisory_irrigation_and_heat():
    today = date(2026, 1, 15)
    forecast = make_forecast(today, tmax=34.0, et0=5.0)
    result = ai.build_advisory(
        forecast,
        lat=-12.776,
        lon=15.739,
        crop="milho",
        planting_date=date(2026, 1, 1),
        area_ha=10.0,
        now=datetime(2026, 1, 15, 9, 0),
    )
    assert result["crop"]["key"] == "milho"
    assert result["crop"]["stage_label"] == "Fase inicial"
    assert result["today"]["kc"] == 0.3
    # ETc = 5 * 0.3 = 1.5 mm; sem chuva => rega 1.5 mm = 15 m3/ha; 10 ha => 150 m3
    assert abs(result["today"]["etc_mm"] - 1.5) < 0.11
    assert abs(result["today"]["irrigation_need_mm"] - 1.5) < 0.11
    assert abs(result["today"]["irrigation_need_m3"] - 150.0) < 5.0
    assert len(result["week"]["days"]) == 7
    assert result["week"]["irrigation_need_mm"] > 0
    assert result["heat"]["days_over_threshold"] == 7
    assert any(a["category"] == "heat" for a in result["alerts"])
    assert any(a["category"] == "irrigation" for a in result["alerts"])
    assert result["spray_windows"], "esperava janelas de pulverização com vento baixo e sem chuva"
    assert result["sources"] and result["limitations"]
    assert all("\u2014" not in s for s in result["limitations"])


def test_advisory_endpoint_with_mocked_upstream(client, monkeypatch):
    data = register_user(client, email="agro@test.com", org_slug="agro-org")
    token = data["access_token"]
    today = datetime.now(ai.LOCAL_TZ).date()

    async def fake_fetch(lat: float, lon: float):
        return make_forecast(today, et0=5.0)

    monkeypatch.setattr(ai, "fetch_forecast", fake_fetch)

    # Sem autenticação -> 401
    assert client.get("/api/v1/intelligence/advisory?lat=-12.776&lon=15.739").status_code == 401

    resp = client.get(
        "/api/v1/intelligence/advisory?lat=-12.776&lon=15.739&crop=milho&area_ha=2&planting_date=2026-01-01",
        headers=auth_headers(token),
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["location"]["lat"] == -12.776
    assert body["crop"]["label"] == "Milho"
    assert body["week"]["irrigation_need_m3"] is not None
    assert "alerts" in body and "limitations" in body

    bad = client.get(
        "/api/v1/intelligence/advisory?lat=-12.7&lon=15.7&crop=desconhecida",
        headers=auth_headers(token),
    )
    assert bad.status_code == 400
    assert "Cultura" in bad.json()["detail"]

    invalid = client.get("/api/v1/intelligence/advisory?lat=999&lon=15.7", headers=auth_headers(token))
    assert invalid.status_code == 422


def test_advisory_endpoint_upstream_failure(client, monkeypatch):
    data = register_user(client, email="agro2@test.com", org_slug="agro2-org")
    token = data["access_token"]

    async def failing_fetch(lat: float, lon: float):
        raise ai.UpstreamDataError("Serviço meteorológico indisponível.")

    monkeypatch.setattr(ai, "fetch_forecast", failing_fetch)
    resp = client.get("/api/v1/intelligence/advisory?lat=-12.776&lon=15.739", headers=auth_headers(token))
    assert resp.status_code == 502
    assert "indisponível" in resp.json()["detail"]


def test_geocode_reverse_and_layers_endpoints(client, monkeypatch):
    data = register_user(client, email="geo@test.com", org_slug="geo-org")
    token = data["access_token"]

    async def fake_search(q: str, limit: int = 5, country: str = "ao"):
        return [{"display_name": f"{q}, Angola", "short_name": q, "name": q, "type": "city", "lat": -12.776, "lon": 15.739, "state": "Huambo", "country": "Angola"}][:limit]

    async def fake_reverse(lat: float, lon: float):
        return {"display_name": "Huambo, Angola", "short_name": "Huambo", "name": "Huambo", "context": "Huambo, Angola", "state": "Huambo", "country": "Angola", "lat": lat, "lon": lon}

    async def fake_layers():
        return [{"key": "modis_ndvi", "label": "MODIS", "tile_template": "https://example/{date}/{z}/{y}/{x}.png", "maxzoom": 9, "dates": ["2026-12-01"], "default_date": "2026-12-01"}]

    monkeypatch.setattr(ai, "search_places", fake_search)
    monkeypatch.setattr(ai, "reverse_geocode", fake_reverse)
    monkeypatch.setattr(ai, "get_satellite_layers", fake_layers)

    r1 = client.get("/api/v1/intelligence/geocode?q=Huambo", headers=auth_headers(token))
    assert r1.status_code == 200
    assert r1.json()["results"][0]["short_name"] == "Huambo"

    r2 = client.get("/api/v1/intelligence/reverse?lat=-12.776&lon=15.739", headers=auth_headers(token))
    assert r2.status_code == 200
    assert r2.json()["result"]["short_name"] == "Huambo"

    r3 = client.get("/api/v1/intelligence/satellite-layers", headers=auth_headers(token))
    assert r3.status_code == 200
    assert r3.json()["layers"][0]["key"] == "modis_ndvi"


def test_parse_gibs_capabilities():
    xml = """<?xml version="1.0" encoding="UTF-8"?>
    <Capabilities xmlns="http://www.opengis.net/wmts/1.0" xmlns:ows="http://www.opengis.net/ows/1.1">
      <Contents>
        <Layer>
          <ows:Identifier>MODIS_Terra_L3_NDVI_16Day</ows:Identifier>
          <ows:Style><ows:Identifier>default</ows:Identifier></ows:Style>
          <Format>image/png</Format>
          <Dimension><ows:Identifier>Time</ows:Identifier><Default>2026-11-17</Default></Dimension>
          <TileMatrixSetLink><TileMatrixSet>GoogleMapsCompatible_Level9</TileMatrixSet></TileMatrixSetLink>
        </Layer>
        <Layer>
          <ows:Identifier>VIIRS_NOAA21_NDVI_8Day</ows:Identifier>
          <ows:Style><ows:Identifier>default</ows:Identifier></ows:Style>
          <Format>image/png</Format>
          <Dimension><ows:Identifier>Time</ows:Identifier><Default>2026-12-22</Default></Dimension>
          <TileMatrixSetLink><TileMatrixSet>GoogleMapsCompatible_Level8</TileMatrixSet></TileMatrixSetLink>
        </Layer>
      </Contents>
    </Capabilities>"""
    parsed = ai._parse_gibs_capabilities(xml)
    layers = ai._build_gibs_layers(parsed)
    assert len(layers) == 2
    modis = next(l for l in layers if l["key"] == "modis_ndvi")
    assert modis["default_date"] == "2026-11-17"
    assert modis["dates"][1] == "2026-11-01"
    assert modis["dates"][2] == "2026-10-16"
    assert modis["maxzoom"] == 9
    assert "{date}" in modis["tile_template"] and "{z}/{y}/{x}" in modis["tile_template"]
    viirs = next(l for l in layers if l["key"] == "viirs_ndvi")
    assert viirs["default_date"] == "2026-12-22"
    assert viirs["dates"][1] == "2026-12-14"
    assert viirs["maxzoom"] == 8
