def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def register_user(client, *, org_name="Org Test", org_slug="org-test", full_name="Test Admin", email="admin@test.com", password="Password123!"):
    resp = client.post(
        "/api/v1/auth/register",
        json={"organization_name": org_name, "organization_slug": org_slug, "full_name": full_name, "email": email, "password": password},
    )
    assert resp.status_code == 201
    return resp.json()


def test_postharvest_and_quality_flow(client):
    admin = register_user(client, email="ph@test.com", org_slug="ph-org")
    token = admin["access_token"]
    org_id = admin["user"]["organization_id"]
    farm = client.post("/api/v1/farms", json={"organization_id": org_id, "name": "F"}, headers=auth_headers(token)).json()
    parcel = client.post("/api/v1/parcels", json={"farm_id": farm["id"], "name": "P"}, headers=auth_headers(token)).json()
    batch = client.post("/api/v1/harvest-batches", json={"parcel_id": parcel["id"], "batch_code": "HB-PH1", "harvest_date": "2026-03-10"}, headers=auth_headers(token)).json()

    lot = client.post("/api/v1/postharvest-lots", json={"harvest_batch_id": batch["id"], "lot_code": "PH-001", "storage_location": "Armazém A", "status": "stored", "quantity": 1000}, headers=auth_headers(token))
    assert lot.status_code == 201
    lot_id = lot.json()["id"]

    qa = client.post(f"/api/v1/postharvest-lots/{lot_id}/quality-assessments", json={"assessed_date": "2026-03-11", "grade": "A", "moisture_pct": 12.5, "defects_pct": 2.0, "status": "passed"}, headers=auth_headers(token))
    assert qa.status_code == 201

    lots = client.get("/api/v1/postharvest-lots", headers=auth_headers(token))
    assert lots.status_code == 200 and len(lots.json()) == 1
    qas = client.get(f"/api/v1/postharvest-lots/{lot_id}/quality-assessments", headers=auth_headers(token))
    assert qas.status_code == 200 and len(qas.json()) == 1
def test_storage_reading_flow(client):
    admin = register_user(client, email='sr@test.com', org_slug='sr-org')
    token = admin['access_token']
    org_id = admin['user']['organization_id']
    farm = client.post('/api/v1/farms', json={'organization_id': org_id, 'name': 'F'}, headers=auth_headers(token)).json()
    parcel = client.post('/api/v1/parcels', json={'farm_id': farm['id'], 'name': 'P'}, headers=auth_headers(token)).json()
    batch = client.post('/api/v1/harvest-batches', json={'parcel_id': parcel['id'], 'batch_code': 'HB-SR1', 'harvest_date': '2026-03-10'}, headers=auth_headers(token)).json()
    lot = client.post('/api/v1/postharvest-lots', json={'harvest_batch_id': batch['id'], 'lot_code': 'PH-SR1'}, headers=auth_headers(token)).json()
    r = client.post(f"/api/v1/postharvest-lots/{lot['id']}/storage-readings", json={'recorded_at':'2026-03-11T08:00:00Z','temperature_c':21.5,'humidity_pct':60}, headers=auth_headers(token))
    assert r.status_code == 201
    lst = client.get(f"/api/v1/postharvest-lots/{lot['id']}/storage-readings", headers=auth_headers(token))
    assert lst.status_code == 200 and len(lst.json()) == 1
