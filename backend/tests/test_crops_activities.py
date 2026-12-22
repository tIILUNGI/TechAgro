def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def register_user(client, *, org_name="Org Test", org_slug="org-test", full_name="Test Admin", email="admin@test.com", password="Password123!"):
    resp = client.post(
        "/api/v1/auth/register",
        json={"organization_name": org_name, "organization_slug": org_slug, "full_name": full_name, "email": email, "password": password},
    )
    assert resp.status_code == 201
    return resp.json()


def test_crop_and_activity_flow(client):
    admin = register_user(client, email="crop@test.com", org_slug="crop-org")
    token = admin["access_token"]
    org_id = admin["user"]["organization_id"]

    crop = client.post("/api/v1/crops", json={"name": "Milho", "variety": "AM1"}, headers=auth_headers(token))
    assert crop.status_code == 201
    assert crop.json()["name"] == "Milho"

    crops = client.get("/api/v1/crops", headers=auth_headers(token))
    assert crops.status_code == 200
    assert len(crops.json()) == 1

    farm = client.post("/api/v1/farms", json={"organization_id": org_id, "name": "Fazenda"}, headers=auth_headers(token)).json()
    parcel = client.post("/api/v1/parcels", json={"farm_id": farm["id"], "name": "Parcela 1"}, headers=auth_headers(token)).json()

    act = client.post("/api/v1/field-activities", json={
        "parcel_id": parcel["id"], "activity_type": "irrigation", "title": "Rega inicial", "status": "planned", "scheduled_date": "2026-03-15"
    }, headers=auth_headers(token))
    assert act.status_code == 201
    act_id = act.json()["id"]

    upd = client.patch(f"/api/v1/field-activities/{act_id}", json={"status": "done"}, headers=auth_headers(token))
    assert upd.status_code == 200
    assert upd.json()["status"] == "done"
    assert upd.json()["completed_at"] is not None

    lst = client.get(f"/api/v1/field-activities?parcel_id={parcel['id']}", headers=auth_headers(token))
    assert lst.status_code == 200
    assert len(lst.json()) == 1
