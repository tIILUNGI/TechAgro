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


def test_change_password_and_login_with_new_password(client):
    data = register_user(client, email="pw@test.com", org_slug="pw-org")
    token = data["access_token"]

    resp = client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "Password123!", "new_password": "NewPassword123!"},
        headers=auth_headers(token),
    )
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"

    old_login = client.post("/api/v1/auth/login", json={"email": "pw@test.com", "password": "Password123!"})
    assert old_login.status_code == 401

    new_login = client.post("/api/v1/auth/login", json={"email": "pw@test.com", "password": "NewPassword123!"})
    assert new_login.status_code == 200


def test_change_password_wrong_current_password(client):
    data = register_user(client, email="pw2@test.com", org_slug="pw2-org")
    resp = client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "wrong", "new_password": "NewPassword123!"},
        headers=auth_headers(data["access_token"]),
    )
    assert resp.status_code == 400


def test_audit_logs_record_actions(client):
    data = register_user(client, email="audit@test.com", org_slug="audit-org")
    token = data["access_token"]
    org_id = data["user"]["organization_id"]

    # trigger some actions
    farm_resp = client.post(
        "/api/v1/farms",
        json={"organization_id": org_id, "name": "Fazenda Audit"},
        headers=auth_headers(token),
    )
    assert farm_resp.status_code == 201

    resp = client.get("/api/v1/audit-logs", headers=auth_headers(token))
    assert resp.status_code == 200
    logs = resp.json()
    actions = {log["action"] for log in logs}
    assert "auth.register" in actions
    assert "farm.create" in actions
    assert all(log["organization_id"] == org_id for log in logs)

def test_forgot_and_reset_password_flow(client):
    register_user(client, email="reset@test.com", org_slug="reset-org", password="Password123!")
    resp = client.post("/api/v1/auth/forgot-password", json={"email": "reset@test.com"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["dev_token"]  # dev mode returns token

    reset = client.post("/api/v1/auth/reset-password", json={"token": data["dev_token"], "new_password": "NewPass123!"})
    assert reset.status_code == 200

    old = client.post("/api/v1/auth/login", json={"email": "reset@test.com", "password": "Password123!"})
    assert old.status_code == 401
    new = client.post("/api/v1/auth/login", json={"email": "reset@test.com", "password": "NewPass123!"})
    assert new.status_code == 200
