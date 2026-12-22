def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def register_user(client, *, org_name="Org Test", org_slug="org-test", full_name="Test Admin", email="admin@test.com", password="Password123!"):
    resp = client.post(
        "/api/v1/auth/register",
        json={"organization_name": org_name, "organization_slug": org_slug, "full_name": full_name, "email": email, "password": password},
    )
    assert resp.status_code == 201
    return resp.json()


def test_harvest_event_flow(client):
    admin = register_user(client, email="he@test.com", org_slug="he-org")
    token = admin["access_token"]
    org_id = admin["user"]["organization_id"]
    farm = client.post("/api/v1/farms", json={"organization_id": org_id, "name": "F"}, headers=auth_headers(token)).json()
    parcel = client.post("/api/v1/parcels", json={"farm_id": farm["id"], "name": "P"}, headers=auth_headers(token)).json()
    batch = client.post("/api/v1/harvest-batches", json={"parcel_id": parcel["id"], "batch_code": "HB-E1", "harvest_date": "2026-03-10"}, headers=auth_headers(token)).json()

    ev = client.post(f"/api/v1/harvest-batches/{batch['id']}/events", json={"event_type":"harvested","event_time":"2026-03-10T10:00:00Z","location":"Campo"}, headers=auth_headers(token))
    assert ev.status_code == 201
    lst = client.get(f"/api/v1/harvest-batches/{batch['id']}/events", headers=auth_headers(token))
    assert lst.status_code == 200
    assert len(lst.json()) == 1
