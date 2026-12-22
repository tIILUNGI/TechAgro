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


def create_user_as_admin(client, admin_token: str, *, full_name: str, email: str, role: str, password: str = "Password123!"):
    resp = client.post(
        "/api/v1/users",
        json={"full_name": full_name, "email": email, "role": role, "password": password},
        headers=auth_headers(admin_token),
    )
    assert resp.status_code == 201
    return resp.json()


def login(client, email: str, password: str = "Password123!"):
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200
    return resp.json()


def test_admin_can_list_and_create_users(client):
    admin = register_user(client, org_name="RBAC Org", org_slug="rbac-org", email="owner@rbac.com")
    token = admin["access_token"]

    created = create_user_as_admin(client, token, full_name="Operador", email="op@rbac.com", role="field_operator")
    assert created["role"] == "field_operator"
    assert created["organization_id"] == admin["user"]["organization_id"]

    resp = client.get("/api/v1/users", headers=auth_headers(token))
    assert resp.status_code == 200
    emails = {u["email"] for u in resp.json()}
    assert "owner@rbac.com" in emails
    assert "op@rbac.com" in emails


def test_viewer_cannot_manage_users(client):
    admin = register_user(client, org_name="RBAC Org2", org_slug="rbac-org2", email="owner2@rbac.com")
    create_user_as_admin(client, admin["access_token"], full_name="Viewer", email="viewer@rbac.com", role="viewer")
    viewer = login(client, "viewer@rbac.com")

    resp = client.get("/api/v1/users", headers=auth_headers(viewer["access_token"]))
    assert resp.status_code == 403

    resp = client.post(
        "/api/v1/users",
        json={"full_name": "X", "email": "x@rbac.com", "role": "viewer", "password": "Password123!"},
        headers=auth_headers(viewer["access_token"]),
    )
    assert resp.status_code == 403


def test_role_permissions_for_farms_and_parcels(client):
    admin = register_user(client, org_name="RBAC Org3", org_slug="rbac-org3", email="owner3@rbac.com")
    org_id = admin["user"]["organization_id"]
    admin_token = admin["access_token"]

    create_user_as_admin(client, admin_token, full_name="Viewer", email="viewer3@rbac.com", role="viewer")
    create_user_as_admin(client, admin_token, full_name="Field Op", email="field3@rbac.com", role="field_operator")
    create_user_as_admin(client, admin_token, full_name="Agronomist", email="agro3@rbac.com", role="agronomist")

    viewer = login(client, "viewer3@rbac.com")
    field_op = login(client, "field3@rbac.com")
    agronomist = login(client, "agro3@rbac.com")

    # viewer cannot create farm
    resp = client.post(
        "/api/v1/farms",
        json={"organization_id": org_id, "name": "Farm X"},
        headers=auth_headers(viewer["access_token"]),
    )
    assert resp.status_code == 403

    # field operator can read farms but cannot create
    resp = client.get("/api/v1/farms", headers=auth_headers(field_op["access_token"]))
    assert resp.status_code == 200
    resp = client.post(
        "/api/v1/farms",
        json={"organization_id": org_id, "name": "Farm X"},
        headers=auth_headers(field_op["access_token"]),
    )
    assert resp.status_code == 403

    # admin creates farm
    farm_resp = client.post(
        "/api/v1/farms",
        json={"organization_id": org_id, "name": "Farm OK"},
        headers=auth_headers(admin_token),
    )
    assert farm_resp.status_code == 201
    farm_id = farm_resp.json()["id"]

    # agronomist can create parcel
    parcel_resp = client.post(
        "/api/v1/parcels",
        json={"farm_id": farm_id, "name": "Parcela 1"},
        headers=auth_headers(agronomist["access_token"]),
    )
    assert parcel_resp.status_code == 201

    # field operator cannot create parcel
    resp = client.post(
        "/api/v1/parcels",
        json={"farm_id": farm_id, "name": "Parcela 2"},
        headers=auth_headers(field_op["access_token"]),
    )
    assert resp.status_code == 403


def test_admin_cannot_deactivate_self(client):
    admin = register_user(client, org_name="RBAC Org4", org_slug="rbac-org4", email="owner4@rbac.com")
    admin_id = admin["user"]["id"]
    resp = client.patch(
        f"/api/v1/users/{admin_id}",
        json={"is_active": False},
        headers=auth_headers(admin["access_token"]),
    )
    assert resp.status_code == 400
