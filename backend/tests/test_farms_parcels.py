import uuid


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


def test_register_and_me(client):
    data = register_user(client)
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == "admin@test.com"
    assert data["user"]["role"] == "org_admin"

    me = client.get("/api/v1/auth/me", headers=auth_headers(data["access_token"]))
    assert me.status_code == 200
    me_data = me.json()
    assert me_data["email"] == "admin@test.com"
    assert me_data["organization_id"] == data["user"]["organization_id"]


def test_login(client):
    register_user(client, email="login@test.com", org_slug="login-org")
    resp = client.post("/api/v1/auth/login", json={"email": "login@test.com", "password": "Password123!"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["user"]["email"] == "login@test.com"
    assert data["access_token"]


def test_login_invalid_password(client):
    register_user(client, email="badpass@test.com", org_slug="badpass-org")
    resp = client.post("/api/v1/auth/login", json={"email": "badpass@test.com", "password": "wrongpass"})
    assert resp.status_code == 401


def test_protected_endpoint_requires_auth(client):
    resp = client.get("/api/v1/farms")
    assert resp.status_code == 401


def test_list_organizations_scoped_to_user(client):
    data = register_user(client, org_name="Scoped Org", org_slug="scoped-org", email="scoped@test.com")
    resp = client.get("/api/v1/organizations", headers=auth_headers(data["access_token"]))
    assert resp.status_code == 200
    items = resp.json()
    assert len(items) == 1
    assert items[0]["id"] == data["user"]["organization_id"]


def test_create_and_list_farm(client):
    data = register_user(client, org_name="Farm Org", org_slug="farm-org", email="farm@test.com")
    token = data["access_token"]
    org_id = data["user"]["organization_id"]

    payload = {
        "organization_id": org_id,
        "name": "Fazenda Rio Verde",
        "location": "Caconda",
        "province": "Huíla",
        "area_ha": 120.5,
        "description": "Teste",
    }
    resp = client.post("/api/v1/farms", json=payload, headers=auth_headers(token))
    assert resp.status_code == 201
    farm = resp.json()
    assert farm["name"] == "Fazenda Rio Verde"
    assert farm["organization_id"] == org_id
    assert float(farm["area_ha"]) == 120.5

    resp = client.get("/api/v1/farms", headers=auth_headers(token))
    assert resp.status_code == 200
    farms = resp.json()
    assert any(f["id"] == farm["id"] for f in farms)

    resp = client.get(f"/api/v1/farms?organization_id={org_id}", headers=auth_headers(token))
    assert resp.status_code == 200
    farms = resp.json()
    assert len(farms) >= 1
    assert all(f["organization_id"] == org_id for f in farms)


def test_create_farm_for_other_org_forbidden(client):
    data = register_user(client, org_name="Org A", org_slug="org-a", email="orga@test.com")
    payload = {
        "organization_id": str(uuid.uuid4()),
        "name": "Fazenda Sem Permissão",
    }
    resp = client.post("/api/v1/farms", json=payload, headers=auth_headers(data["access_token"]))
    assert resp.status_code == 403


def test_create_farm_validation(client):
    data = register_user(client, org_name="Val Org", org_slug="val-org", email="val@test.com")
    resp = client.post(
        "/api/v1/farms",
        json={"organization_id": data["user"]["organization_id"], "name": ""},
        headers=auth_headers(data["access_token"]),
    )
    assert resp.status_code == 422
    body = resp.json()
    assert body["error"]["code"] == "validation_error"


def test_create_and_list_parcel_with_geometry(client):
    data = register_user(client, org_name="Parcel Org", org_slug="parcel-org", email="parcel@test.com")
    token = data["access_token"]
    org_id = data["user"]["organization_id"]

    farm_resp = client.post(
        "/api/v1/farms",
        json={"organization_id": org_id, "name": "Fazenda Geo", "province": "Huambo"},
        headers=auth_headers(token),
    )
    assert farm_resp.status_code == 201
    farm = farm_resp.json()

    parcel_payload = {
        "farm_id": farm["id"],
        "name": "Parcela A",
        "area_ha": 12.0,
        "soil_type": "Franco-argiloso",
        "geometry": {
            "type": "Polygon",
            "coordinates": [
                [
                    [13.5, -14.8],
                    [13.51, -14.8],
                    [13.51, -14.79],
                    [13.5, -14.79],
                    [13.5, -14.8],
                ]
            ],
        },
    }
    resp = client.post("/api/v1/parcels", json=parcel_payload, headers=auth_headers(token))
    assert resp.status_code == 201
    parcel = resp.json()
    assert parcel["name"] == "Parcela A"
    assert parcel["farm_id"] == farm["id"]
    assert parcel["geometry"]["type"] == "Polygon"
    assert parcel["geometry"]["coordinates"][0][0] == [13.5, -14.8]

    resp = client.get(f"/api/v1/parcels?farm_id={farm['id']}", headers=auth_headers(token))
    assert resp.status_code == 200
    parcels = resp.json()
    assert len(parcels) == 1
    assert parcels[0]["id"] == parcel["id"]
    assert parcels[0]["geometry"]["type"] == "Polygon"


def test_create_parcel_requires_existing_farm(client):
    data = register_user(client, org_name="Parcel Org2", org_slug="parcel-org2", email="parcel2@test.com")
    resp = client.post(
        "/api/v1/parcels",
        json={"farm_id": str(uuid.uuid4()), "name": "Parcela Orfã"},
        headers=auth_headers(data["access_token"]),
    )
    assert resp.status_code == 404
