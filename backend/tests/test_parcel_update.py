def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def register_user(client, *, org_name="Org Test", org_slug="org-test", full_name="Test Admin", email="admin@test.com", password="Password123!"):
    resp = client.post(
        "/api/v1/auth/register",
        json={"organization_name": org_name, "organization_slug": org_slug, "full_name": full_name, "email": email, "password": password},
    )
    assert resp.status_code == 201
    return resp.json()


def test_update_parcel_and_geometry(client):
    admin = register_user(client, email="pu@test.com", org_slug="pu-org")
    token = admin["access_token"]
    org_id = admin["user"]["organization_id"]

    farm = client.post("/api/v1/farms", json={"organization_id": org_id, "name": "Fazenda P"}, headers=auth_headers(token)).json()
    parcel = client.post("/api/v1/parcels", json={"farm_id": farm["id"], "name": "Parcela P"}, headers=auth_headers(token)).json()

    resp = client.patch(
        f"/api/v1/parcels/{parcel['id']}",
        json={
            "name": "Parcela P2",
            "soil_type": "Arenoso",
            "geometry": {"type": "Polygon", "coordinates": [[[13.0, -14.0],[13.1,-14.0],[13.1,-13.9],[13.0,-13.9],[13.0,-14.0]]]},
        },
        headers=auth_headers(token),
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["name"] == "Parcela P2"
    assert data["soil_type"] == "Arenoso"
    assert data["geometry"]["type"] == "Polygon"

    get_resp = client.get(f"/api/v1/parcels/{parcel['id']}", headers=auth_headers(token))
    assert get_resp.status_code == 200
    assert get_resp.json()["name"] == "Parcela P2"
