def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def register_user(client, *, org_name="Org Test", org_slug="org-test", full_name="Test Admin", email="admin@test.com", password="Password123!"):
    resp = client.post(
        "/api/v1/auth/register",
        json={"organization_name": org_name, "organization_slug": org_slug, "full_name": full_name, "email": email, "password": password},
    )
    assert resp.status_code == 201
    return resp.json()


def test_harvest_batch_flow(client):
    admin = register_user(client, email="harvest@test.com", org_slug="harvest-org")
    token = admin["access_token"]
    org_id = admin["user"]["organization_id"]

    farm = client.post("/api/v1/farms", json={"organization_id": org_id, "name": "Fazenda H"}, headers=auth_headers(token)).json()
    parcel = client.post("/api/v1/parcels", json={"farm_id": farm["id"], "name": "Parcela H"}, headers=auth_headers(token)).json()
    cycle = client.post("/api/v1/crop-cycles", json={"parcel_id": parcel["id"], "crop_name": "Milho"}, headers=auth_headers(token)).json()

    created = client.post("/api/v1/harvest-batches", json={
        "parcel_id": parcel["id"], "crop_cycle_id": cycle["id"], "batch_code": "HB-001", "harvest_date": "2026-03-10", "quantity": 1200, "unit": "kg", "status": "planned"
    }, headers=auth_headers(token))
    assert created.status_code == 201
    batch = created.json()
    assert batch["batch_code"] == "HB-001"

    listed = client.get("/api/v1/harvest-batches", headers=auth_headers(token))
    assert listed.status_code == 200
    assert len(listed.json()) == 1

    updated = client.patch(f"/api/v1/harvest-batches/{batch['id']}", json={"status": "harvested", "quantity": 1300}, headers=auth_headers(token))
    assert updated.status_code == 200
    assert updated.json()["status"] == "harvested"
    assert float(updated.json()["quantity"]) == 1300.0
