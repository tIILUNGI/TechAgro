def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def register_user(client, *, org_name="Org Test", org_slug="org-test", full_name="Test Admin", email="admin@test.com", password="Password123!"):
    resp = client.post("/api/v1/auth/register", json={"organization_name": org_name, "organization_slug": org_slug, "full_name": full_name, "email": email, "password": password})
    assert resp.status_code == 201
    return resp.json()


def test_market_flow(client):
    admin = register_user(client, email="mkt@test.com", org_slug="mkt-org")
    token = admin["access_token"]

    stock = client.post("/api/v1/stock-items", json={"product_name": "Milho", "quantity_available": 500, "unit": "kg"}, headers=auth_headers(token))
    assert stock.status_code == 201
    stock_id = stock.json()["id"]

    listing = client.post("/api/v1/market-listings", json={"stock_item_id": stock_id, "title": "Milho seco", "price_per_unit": 250, "currency": "AOA", "quantity_listed": 200}, headers=auth_headers(token))
    assert listing.status_code == 201
    listing_id = listing.json()["id"]

    order = client.post("/api/v1/orders", json={"listing_id": listing_id, "buyer_name": "Cliente A", "quantity": 50}, headers=auth_headers(token))
    assert order.status_code == 201
    order_id = order.json()["id"]

    fulfilled = client.patch(f"/api/v1/orders/{order_id}", json={"status": "fulfilled"}, headers=auth_headers(token))
    assert fulfilled.status_code == 200
    assert fulfilled.json()["status"] == "fulfilled"
