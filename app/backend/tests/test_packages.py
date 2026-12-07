"""Итерация 5: пакеты услуг, прямой заказ, лимит правок, уровни и статистика дизайнера."""
from conftest import register

PACKAGES = [
    {"tier": "basic", "price_kzt": 20000, "delivery_days": 3, "revisions": 1, "includes": "1 концепция\nPNG"},
    {"tier": "standard", "price_kzt": 35000, "delivery_days": 5, "revisions": 2, "includes": "3 концепции\nSVG, PNG"},
    {"tier": "premium", "price_kzt": 60000, "delivery_days": 7, "revisions": 5, "includes": "5 концепций\nГайдлайн"},
]
BRIEF = {"description": "Логотип для кофейни в Астане, тёплые тона."}


def designer_with_packages(client):
    hd, d = register(client, "designer", "d@test.kz", "Айгерим")
    client.put("/api/designers/me/profile", json={"bio": "", "city": "Астана", "categories": ["logo"]}, headers=hd)
    svc = {"title": "Логотип", "category": "logo", "price_kzt": 99000}
    sid = client.post("/api/designers/me/services", json=svc, headers=hd).json()["id"]
    r = client.put(f"/api/designers/me/services/{sid}/packages", json=PACKAGES, headers=hd)
    assert r.status_code == 200, r.text
    return hd, d, sid, r.json()


def test_packages_saved_and_min_price_updated(client):
    hd, d, sid, svc = designer_with_packages(client)
    assert [p["tier"] for p in svc["packages"]] == ["basic", "standard", "premium"]
    assert svc["price_kzt"] == 20000  # «от» = базовый пакет
    detail = client.get(f"/api/designers/{d['id']}").json()
    assert detail["min_price_kzt"] == 20000 and len(detail["services"][0]["packages"]) == 3
    # Повтор уровня и «премиум дешевле базового» отклоняются
    dup = [PACKAGES[0], PACKAGES[0]]
    assert client.put(f"/api/designers/me/services/{sid}/packages", json=dup, headers=hd).status_code == 422
    cheap = [PACKAGES[0], {**PACKAGES[2], "price_kzt": 100}]
    assert client.put(f"/api/designers/me/services/{sid}/packages", json=cheap, headers=hd).status_code == 422
    # Чужую услугу менять нельзя
    hx, _ = register(client, "designer", "x@test.kz", "Чужой")
    assert client.put(f"/api/designers/me/services/{sid}/packages", json=PACKAGES, headers=hx).status_code == 404


def test_direct_order_revisions_limit_and_level(client):
    hd, d, _, svc = designer_with_packages(client)
    basic = svc["packages"][0]
    hc, _ = register(client, "customer", "c@test.kz", "Кофейня")
    assert client.post("/api/orders/direct", json={"package_id": basic["id"], **BRIEF}, headers=hd).status_code == 403
    o = client.post("/api/orders/direct", json={"package_id": basic["id"], **BRIEF}, headers=hc).json()
    assert o["status"] == "awaiting_payment" and o["designer_id"] == d["id"] and o["price_agreed_kzt"] == 20000
    assert o["package_tier"] == "basic" and o["revisions_allowed"] == 1 and o["revisions_used"] == 0
    assert [n["kind"] for n in client.get("/api/notifications", headers=hd).json()["items"]] == ["direct"]

    oid = o["id"]
    client.post(f"/api/orders/{oid}/demo-payment", json={"method": "card"}, headers=hc)
    client.post(f"/api/orders/{oid}/status", json={"status": "review"}, headers=hd)
    r = client.post(f"/api/orders/{oid}/status", json={"status": "in_progress"}, headers=hc)  # 1-я правка — можно
    assert r.status_code == 200 and r.json()["revisions_used"] == 1
    client.post(f"/api/orders/{oid}/status", json={"status": "review"}, headers=hd)
    assert client.post(f"/api/orders/{oid}/status", json={"status": "in_progress"}, headers=hc).status_code == 409  # лимит
    assert client.post(f"/api/orders/{oid}/status", json={"status": "completed"}, headers=hc).status_code == 200

    # Новичок → уровень 1 после первого завершённого заказа, сдан вовремя
    card = next(x for x in client.get("/api/designers").json() if x["id"] == d["id"])
    assert card["level"] == "level1" and card["completed_orders"] == 1
    detail = client.get(f"/api/designers/{d['id']}").json()
    assert detail["on_time_pct"] == 100


def test_direct_order_unknown_package(client):
    hc, _ = register(client, "customer", "c@test.kz")
    assert client.post("/api/orders/direct", json={"package_id": 999, **BRIEF}, headers=hc).status_code == 404


def test_rating_breakdown_and_response_time(client):
    hd, d, _, svc = designer_with_packages(client)
    hc, _ = register(client, "customer", "c@test.kz", "Кофейня")
    oid = client.post("/api/orders/direct", json={"package_id": svc["packages"][1]["id"], **BRIEF}, headers=hc).json()["id"]
    client.post(f"/api/orders/{oid}/demo-payment", json={"method": "kaspi"}, headers=hc)
    client.post(f"/api/orders/{oid}/messages", json={"text": "Здравствуйте!"}, headers=hc)
    client.post(f"/api/orders/{oid}/messages", json={"text": "Добрый день, приступаю"}, headers=hd)
    client.post(f"/api/orders/{oid}/status", json={"status": "review"}, headers=hd)
    client.post(f"/api/orders/{oid}/status", json={"status": "completed"}, headers=hc)
    client.post(f"/api/orders/{oid}/review", json={"rating": 4, "text": "Хорошо"}, headers=hc)
    detail = client.get(f"/api/designers/{d['id']}").json()
    assert detail["rating_breakdown"] == {"5": 0, "4": 1, "3": 0, "2": 0, "1": 0}
    assert detail["response_hours"] is not None and detail["response_hours"] < 1
    new = client.get("/api/designers").json()
    assert all("level" in x for x in new)
