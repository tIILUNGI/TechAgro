import io
from PIL import Image


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def register_user(client, *, org_name="Org Test", org_slug="org-test", full_name="Test Admin", email="admin@test.com", password="Password123!"):
    resp = client.post(
        "/api/v1/auth/register",
        json={"organization_name": org_name, "organization_slug": org_slug, "full_name": full_name, "email": email, "password": password},
    )
    assert resp.status_code == 201
    return resp.json()


def create_farm_parcel(client, token, org_id):
    farm = client.post("/api/v1/farms", json={"organization_id": org_id, "name": "Fazenda Obs"}, headers=auth_headers(token)).json()
    parcel = client.post("/api/v1/parcels", json={"farm_id": farm["id"], "name": "Parcela Obs"}, headers=auth_headers(token)).json()
    return farm, parcel


def test_field_observation_create_list(client):
    admin = register_user(client, email="obs@test.com", org_slug="obs-org")
    token = admin["access_token"]
    _, parcel = create_farm_parcel(client, token, admin["user"]["organization_id"])

    resp = client.post("/api/v1/field-observations", json={
        "parcel_id": parcel["id"], "observed_at": "2026-03-01", "observation_type": "pest", "severity": "warning", "notes": "Lagarta detectada"
    }, headers=auth_headers(token))
    assert resp.status_code == 201
    data = resp.json()
    assert data["notes"] == "Lagarta detectada"

    lst = client.get(f"/api/v1/field-observations?parcel_id={parcel['id']}", headers=auth_headers(token))
    assert lst.status_code == 200
    assert len(lst.json()) == 1


def test_satellite_observation_computes_indices(client):
    admin = register_user(client, email="sat@test.com", org_slug="sat-org")
    token = admin["access_token"]
    _, parcel = create_farm_parcel(client, token, admin["user"]["organization_id"])

    resp = client.post("/api/v1/satellite-observations", json={
        "parcel_id": parcel["id"],
        "provider": "sample",
        "source_reference": "sample-sentinel-like",
        "acquisition_date": "2026-03-01",
        "cloud_coverage": 10,
        "spatial_resolution_m": 10,
        "raw_bands": {"nir": 0.52, "red": 0.12, "blue": 0.08, "swir": 0.21}
    }, headers=auth_headers(token))
    assert resp.status_code == 201
    data = resp.json()
    assert data["ndvi"] is not None
    assert data["ndmi"] is not None
    assert data["evi"] is not None
    assert round(data["ndvi"], 4) == round((0.52 - 0.12) / (0.52 + 0.12), 4)


def test_climate_observation_create_list(client):
    admin = register_user(client, email="clim@test.com", org_slug="clim-org")
    token = admin["access_token"]
    _, parcel = create_farm_parcel(client, token, admin["user"]["organization_id"])

    resp = client.post("/api/v1/climate-observations", json={
        "parcel_id": parcel["id"],
        "provider": "sample",
        "source_reference": "manual-sample",
        "observation_date": "2026-03-02",
        "temp_min_c": 18.5,
        "temp_max_c": 29.0,
        "precipitation_mm": 12.0,
        "humidity_pct": 70
    }, headers=auth_headers(token))
    assert resp.status_code == 201
    lst = client.get(f"/api/v1/climate-observations?parcel_id={parcel['id']}", headers=auth_headers(token))
    assert lst.status_code == 200
    assert len(lst.json()) == 1


def test_vision_analysis_upload(client):
    admin = register_user(client, email="vis@test.com", org_slug="vis-org")
    token = admin["access_token"]
    _, parcel = create_farm_parcel(client, token, admin["user"]["organization_id"])

    # create a simple green image
    img = Image.new("RGB", (64, 64), color=(30, 160, 40))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    buf.seek(0)

    resp = client.post(
        "/api/v1/vision-analyses",
        data={"task": "crop_health", "parcel_id": parcel["id"]},
        files={"file": ("leaf.jpg", buf.getvalue(), "image/jpeg")},
        headers=auth_headers(token),
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["task"] == "crop_health"
    assert data["model_name"] == "tecagro-color-baseline"
    assert "experimental" in data["model_version"]
    assert data["confidence"] >= 0
    assert data["limitations"]

    lst = client.get(f"/api/v1/vision-analyses?parcel_id={parcel['id']}", headers=auth_headers(token))
    assert lst.status_code == 200
    assert len(lst.json()) == 1
