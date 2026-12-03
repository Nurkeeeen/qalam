from datetime import date, timedelta

from conftest import register

ORDER = {
    "title": "Логотип кофейни",
    "description": "Нужен логотип для кофейни в Астане, тёплые тона.",
    "category": "logo",
    "budget_kzt": 50000,
    "deadline": str(date.today() + timedelta(days=10)),
}


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_register_login_me(client):
    h, user = register(client, "customer", "c@test.kz")
    assert user["role"] == "customer"
    assert client.get("/api/auth/me", headers=h).json()["email"] == "c@test.kz"
    r = client.post("/api/auth/login", json={"email": "c@test.kz", "password": "password123"})
    assert r.status_code == 200
    assert client.post("/api/auth/login", json={"email": "c@test.kz", "password": "wrong-pass"}).status_code == 401


def test_cannot_register_as_admin(client):
    payload = {"email": "a@test.kz", "password": "password123", "name": "Adm", "role": "admin", "consent": True}
    r = client.post("/api/auth/register", json=payload)
    assert r.status_code == 422


def test_duplicate_email(client):
    register(client, "customer", "dup@test.kz")
    payload = {"email": "dup@test.kz", "password": "password123", "name": "Иван", "role": "designer", "consent": True}
    r = client.post("/api/auth/register", json=payload)
    assert r.status_code == 409


def test_designer_profile_and_catalog_filters(client):
    h, d = register(client, "designer", "d@test.kz", "Айгерим")
    client.put("/api/designers/me/profile", json={"bio": "Брендинг", "city": "Алматы", "categories": ["logo"]}, headers=h)
    client.post("/api/designers/me/services", json={"title": "Логотип", "category": "logo", "price_kzt": 30000}, headers=h)
    client.post("/api/designers/me/portfolio", json={"title": "Кофейня", "image_url": "placeholder:logo:1", "category": "logo"}, headers=h)
    assert len(client.get("/api/designers?category=logo").json()) == 1
    assert client.get("/api/designers?category=menu").json() == []
    assert client.get("/api/designers?price_max=20000").json() == []
    assert len(client.get("/api/designers?q=айгерим").json()) == 1
    detail = client.get(f"/api/designers/{d['id']}").json()
    assert detail["min_price_kzt"] == 30000 and len(detail["portfolio"]) == 1


def test_customer_cannot_edit_designer_profile(client):
    h, _ = register(client, "customer", "c2@test.kz")
    r = client.put("/api/designers/me/profile", json={"bio": "x", "city": "", "categories": []}, headers=h)
    assert r.status_code == 403


def test_full_order_flow_with_demo_payment_and_review(client):
    hc, _ = register(client, "customer", "cust@test.kz", "Кофейня")
    hd, d = register(client, "designer", "des@test.kz", "Дамир")
    order = client.post("/api/orders", json=ORDER, headers=hc).json()
    oid = order["id"]
    assert order["status"] == "open"
    assert any(o["id"] == oid for o in client.get("/api/orders").json())

    resp = client.post(f"/api/orders/{oid}/responses", json={"message": "Сделаю за 5 дней", "price_kzt": 40000}, headers=hd).json()
    assert client.post(f"/api/orders/{oid}/responses", json={"message": "Ещё раз", "price_kzt": 1}, headers=hd).status_code == 409

    o = client.post(f"/api/orders/{oid}/responses/{resp['id']}/accept", headers=hc).json()
    assert o["status"] == "awaiting_payment" and o["designer_id"] == d["id"] and o["price_agreed_kzt"] == 40000

    pay = client.post(f"/api/orders/{oid}/demo-payment", json={"method": "kaspi"}, headers=hc).json()
    assert pay["demo"] is True and pay["status"] == "in_progress" and pay["amount_kzt"] == 40000

    assert client.post(f"/api/orders/{oid}/messages", json={"text": "Привет"}, headers=hd).status_code == 201
    assert len(client.get(f"/api/orders/{oid}/messages", headers=hc).json()) == 1

    files = {"file": ("logo.png", b"\x89PNG fake", "image/png")}
    assert client.post(f"/api/orders/{oid}/files", files=files, headers=hd).status_code == 201

    assert client.post(f"/api/orders/{oid}/review", json={"rating": 5}, headers=hc).status_code == 409  # ещё не завершён
    assert client.post(f"/api/orders/{oid}/status", json={"status": "review"}, headers=hc).status_code == 403
    assert client.post(f"/api/orders/{oid}/status", json={"status": "review"}, headers=hd).json()["status"] == "review"
    assert client.post(f"/api/orders/{oid}/status", json={"status": "completed"}, headers=hc).json()["status"] == "completed"

    rv = client.post(f"/api/orders/{oid}/review", json={"rating": 4, "text": "Хорошо"}, headers=hc).json()
    assert rv["rating_avg"] == 4.0 and rv["rating_count"] == 1
    assert client.get(f"/api/designers/{d['id']}").json()["rating_avg"] == 4.0


def test_demo_payment_rejects_card_data(client):
    """Реквизиты карты не должны приниматься backend'ом вообще (ADR о демо-оплате)."""
    hc, _ = register(client, "customer", "p@test.kz")
    hd, _ = register(client, "designer", "pd@test.kz")
    oid = client.post("/api/orders", json=ORDER, headers=hc).json()["id"]
    rid = client.post(f"/api/orders/{oid}/responses", json={"message": "Готов взяться", "price_kzt": 1000}, headers=hd).json()["id"]
    client.post(f"/api/orders/{oid}/responses/{rid}/accept", headers=hc)
    r = client.post(f"/api/orders/{oid}/demo-payment", json={"method": "card", "card_number": "4000000000000000"}, headers=hc)
    assert r.status_code == 422
    assert client.get(f"/api/orders/{oid}").json()["paid"] is False


def test_chat_closed_for_outsiders(client):
    hc, _ = register(client, "customer", "o1@test.kz")
    hx, _ = register(client, "designer", "o2@test.kz")
    oid = client.post("/api/orders", json=ORDER, headers=hc).json()["id"]
    assert client.get(f"/api/orders/{oid}/messages", headers=hx).status_code == 403


def test_upload_rejects_bad_extension(client):
    hc, _ = register(client, "customer", "u1@test.kz")
    hd, _ = register(client, "designer", "u2@test.kz")
    oid = client.post("/api/orders", json=ORDER, headers=hc).json()["id"]
    rid = client.post(f"/api/orders/{oid}/responses", json={"message": "Готов взяться", "price_kzt": 1000}, headers=hd).json()["id"]
    client.post(f"/api/orders/{oid}/responses/{rid}/accept", headers=hc)
    r = client.post(f"/api/orders/{oid}/files", files={"file": ("x.exe", b"MZ", "application/octet-stream")}, headers=hc)
    assert r.status_code == 415


def test_admin_block(client):
    from qalam.db import SessionLocal
    from qalam.models import User

    ha, admin = register(client, "customer", "adm@test.kz")
    with SessionLocal() as db:
        db.get(User, admin["id"]).role = "admin"
        db.commit()
    from qalam.security import create_token

    with SessionLocal() as db:
        ha = {"Authorization": f"Bearer {create_token(db.get(User, admin['id']))}"}
    hv, victim = register(client, "designer", "v@test.kz")
    assert client.post(f"/api/admin/users/{victim['id']}/block", headers=ha).json()["is_blocked"] is True
    assert client.get("/api/auth/me", headers=hv).status_code == 401
    assert client.get("/api/admin/users", headers=hv).status_code == 401


def test_ai_baseline_and_match(client):
    r = client.post("/api/ai/categorize", json={"text": "Нужны сторис для инстаграм магазина"}).json()
    assert r == {"category": "social", "method": "baseline"}
    hc, _ = register(client, "customer", "m1@test.kz")
    hd, d = register(client, "designer", "m2@test.kz", "Логотипист")
    client.put("/api/designers/me/profile", json={"categories": ["logo"]}, headers=hd)
    client.post("/api/designers/me/services", json={"title": "Лого", "category": "logo", "price_kzt": 10000}, headers=hd)
    oid = client.post("/api/orders", json=ORDER, headers=hc).json()["id"]
    top = client.get(f"/api/ai/match/{oid}").json()
    assert top[0]["designer_id"] == d["id"] and "категория совпадает" in top[0]["reason"]


def test_login_rate_limit(client):
    """RISK-1: после 5 неудачных попыток вход блокируется на 15 минут (429)."""
    register(client, "customer", "brute@test.kz")
    for _ in range(5):
        assert client.post("/api/auth/login", json={"email": "brute@test.kz", "password": "wrong-pass"}).status_code == 401
    r = client.post("/api/auth/login", json={"email": "brute@test.kz", "password": "password123"})
    assert r.status_code == 429


def test_register_requires_consent(client):
    """RISK-3: без согласия на обработку ПДн регистрация невозможна; согласие фиксируется с версией политики."""
    base = {"email": "nc@test.kz", "password": "password123", "name": "Без согласия", "role": "customer"}
    assert client.post("/api/auth/register", json=base).status_code == 422
    assert client.post("/api/auth/register", json={**base, "consent": False}).status_code == 422
    assert client.post("/api/auth/register", json={**base, "consent": True}).status_code == 201
    from qalam.db import SessionLocal
    from qalam.models import User

    with SessionLocal() as db:
        u = db.query(User).filter(User.email == "nc@test.kz").one()
        assert u.consent_at is not None and u.consent_version


def test_delete_account_anonymizes_personal_data(client):
    """RISK-6: удаление аккаунта — ПДн удалены/обезличены, вход невозможен, данные сделки у второй стороны целы."""
    hc, _ = register(client, "customer", "del-c@test.kz", "Заказчик")
    hd, d = register(client, "designer", "del-d@test.kz", "Удаляемый Дизайнер")
    client.put("/api/designers/me/profile", json={"bio": "Личное описание", "city": "Астана", "categories": ["logo"]}, headers=hd)
    client.post("/api/designers/me/portfolio", json={"title": "Работа", "image_url": "placeholder:logo:1", "category": "logo"}, headers=hd)
    oid = client.post("/api/orders", json=ORDER, headers=hc).json()["id"]
    rid = client.post(f"/api/orders/{oid}/responses", json={"message": "Готов взяться", "price_kzt": 1000}, headers=hd).json()["id"]
    client.post(f"/api/orders/{oid}/responses/{rid}/accept", headers=hc)
    client.post(f"/api/orders/{oid}/messages", json={"text": "Мой телефон 8 777 000 00 00"}, headers=hd)

    assert client.request("DELETE", "/api/auth/me", json={"password": "wrong-pass"}, headers=hd).status_code == 403
    assert client.request("DELETE", "/api/auth/me", json={"password": "password123"}, headers=hd).status_code == 204

    assert client.post("/api/auth/login", json={"email": "del-d@test.kz", "password": "password123"}).status_code == 401
    assert client.get("/api/auth/me", headers=hd).status_code == 401
    assert all(x["id"] != d["id"] for x in client.get("/api/designers").json())  # пропал из каталога
    msgs = client.get(f"/api/orders/{oid}/messages", headers=hc).json()
    assert msgs[0]["text"] == "[сообщение удалено пользователем]" and msgs[0]["author_name"] == "Удалённый пользователь"
    order = client.get(f"/api/orders/{oid}").json()
    assert order["designer_name"] == "Удалённый пользователь" and order["status"] == "awaiting_payment"
