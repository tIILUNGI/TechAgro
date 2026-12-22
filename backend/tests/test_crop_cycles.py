def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def register_user(client, *, org_name="Org Test", org_slug="org-test", full_name="Test Admin", email="admin@test.com", password="Password123!"):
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


def create_farm_and_parcel(client, token: str, org_id: str):
    farm = client.post(
        "/api/v1/farms",
        json={"organization_id": org_id, "name": "Fazenda Ciclos"},
        headers=auth_headers(token),
    ).json()
    parcel = client.post(
        "/api/v1/parcels",
        json={"farm_id": farm["id"], "name": "Parcela C1"},
        headers=auth_headers(token),
    ).json()
    return farm, parcel


def test_create_list_update_crop_cycle(client):
    admin = register_user(client, email="cc@test.com", org_slug="cc-org")
    token = admin["access_token"]
    org_id = admin["user"]["organization_id"]
    _, parcel = create_farm_and_parcel(client, token, org_id)

    create_resp = client.post(
        "/api/v1/crop-cycles",
        json={
            "parcel_id": parcel["id"],
            "crop_name": "Milho",
            "variety": "AM1",
            "season": "2026-A",
            "status": "planned",
            "expected_yield_tons": 12.5,
        },
        headers=auth_headers(token),
    )
    assert create_resp.status_code == 201
    cycle = create_resp.json()
    assert cycle["crop_name"] == "Milho"
    assert cycle["parcel_id"] == parcel["id"]

    list_resp = client.get(f"/api/v1/crop-cycles?parcel_id={parcel['id']}", headers=auth_headers(token))
    assert list_resp.status_code == 200
    items = list_resp.json()
    assert len(items) == 1
    assert items[0]["id"] == cycle["id"]

    patch_resp = client.patch(
        f"/api/v1/crop-cycles/{cycle['id']}",
        json={"status": "active", "variety": "AM2"},
        headers=auth_headers(token),
    )
    assert patch_resp.status_code == 200
    updated = patch_resp.json()
    assert updated["status"] == "active"
    assert updated["variety"] == "AM2"


def test_crop_cycle_org_isolation(client):
    a = register_user(client, email="a@test.com", org_slug="org-a-cc")
    b = register_user(client, email="b@test.com", org_slug="org-b-cc")
    _, parcel_a = create_farm_and_parcel(client, a["access_token"], a["user"]["organization_id"])

    # user B cannot create cycle on A's parcel
    resp = client.post(
        "/api/v1/crop-cycles",
        json={"parcel_id": parcel_a["id"], "crop_name": "Feijão"},
        headers=auth_headers(b["access_token"]),
    )
    assert resp.status_code == 403

    # user B sees none
    resp = client.get("/api/v1/crop-cycles", headers=auth_headers(b["access_token"]))
    assert resp.status_code == 200
    assert resp.json() == []
