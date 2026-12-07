"""Функции итерации 4: избранное, уведомления, профиль заказчика, загрузка в портфолио, фильтры, чат по WebSocket."""
from datetime import date, timedelta

import pytest
from conftest import register
from starlette.websockets import WebSocketDisconnect

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64


def order_payload(days=10, title="Логотип кофейни", budget=50000):
    return {"title": title, "description": "Нужен логотип для кофейни в Астане.", "category": "logo",
            "budget_kzt": budget, "deadline": str(date.today() + timedelta(days=days))}


def paid_order(client):
    hc, c = register(client, "customer", "cust@test.kz", "Кофейня")
    hd, d = register(client, "designer", "des@test.kz", "Дамир")
    oid = client.post("/api/orders", json=order_payload(), headers=hc).json()["id"]
    rid = client.post(f"/api/orders/{oid}/responses", json={"message": "Сделаю быстро", "price_kzt": 40000}, headers=hd).json()["id"]
    client.post(f"/api/orders/{oid}/responses/{rid}/accept", headers=hc)
    client.post(f"/api/orders/{oid}/demo-payment", json={"method": "kaspi"}, headers=hc)
    return oid, (hc, c), (hd, d)


def test_favorites_add_list_remove(client):
    hc, _ = register(client, "customer", "c@test.kz")
    hd, d = register(client, "designer", "d@test.kz", "Айгерим")
    client.put("/api/designers/me/profile", json={"bio": "", "city": "Астана", "categories": ["logo"]}, headers=hd)
    fav = {"kind": "designer", "target_id": d["id"]}
    assert client.post("/api/favorites", json=fav, headers=hc).status_code == 201
    assert client.post("/api/favorites", json=fav, headers=hc).status_code == 201  # повтор — не дубль
    assert client.get("/api/favorites", headers=hc).json() == [fav]
    assert client.post("/api/favorites", json={"kind": "designer", "target_id": 999}, headers=hc).status_code == 404
    assert client.post("/api/favorites", json={"kind": "user", "target_id": 1}, headers=hc).status_code == 422
    assert client.get("/api/favorites").status_code == 401
    assert client.delete(f"/api/favorites/designer/{d['id']}", headers=hc).status_code == 204
    assert client.get("/api/favorites", headers=hc).json() == []


def test_notifications_follow_order_flow(client):
    oid, (hc, _), (hd, _) = paid_order(client)
    kinds = [n["kind"] for n in client.get("/api/notifications", headers=hc).json()["items"]]
    assert kinds == ["response"]  # заказчику — отклик
    d = client.get("/api/notifications", headers=hd).json()
    assert {n["kind"] for n in d["items"]} == {"accepted", "paid"} and d["unread"] == 2

    # Три сообщения подряд — одно уведомление «новые сообщения», а не три
    for text in ("a", "b", "c"):
        client.post(f"/api/orders/{oid}/messages", json={"text": text}, headers=hd)
    c = client.get("/api/notifications", headers=hc).json()
    assert [n["kind"] for n in c["items"]].count("message") == 1 and c["unread"] == 2

    client.post(f"/api/orders/{oid}/status", json={"status": "review"}, headers=hd)
    top = client.get("/api/notifications", headers=hc).json()["items"][0]
    assert top["kind"] == "status" and top["status"] == "review" and top["order_id"] == oid

    assert client.post("/api/notifications/read", headers=hc).status_code == 204
    assert client.get("/api/notifications", headers=hc).json()["unread"] == 0


def test_customer_profile_and_review_by_designer(client):
    oid, (hc, c), (hd, d) = paid_order(client)
    client.post("/api/orders", json=order_payload(title="Меню для кофейни"), headers=hc)
    # До завершения оценить заказчика нельзя
    assert client.post(f"/api/orders/{oid}/customer-review", json={"rating": 5}, headers=hd).status_code == 409
    client.post(f"/api/orders/{oid}/status", json={"status": "review"}, headers=hd)
    client.post(f"/api/orders/{oid}/status", json={"status": "completed"}, headers=hc)
    assert client.post(f"/api/orders/{oid}/customer-review", json={"rating": 4, "text": "Чёткое ТЗ"}, headers=hc).status_code == 403
    assert client.post(f"/api/orders/{oid}/customer-review", json={"rating": 4, "text": "Чёткое ТЗ"}, headers=hd).status_code == 201
    assert client.post(f"/api/orders/{oid}/customer-review", json={"rating": 5}, headers=hd).status_code == 409

    p = client.get(f"/api/customers/{c['id']}").json()
    assert p["orders_total"] == 2 and p["orders_completed"] == 1
    assert p["rating_avg"] == 4 and p["rating_count"] == 1 and p["reviews"][0]["author_name"] == "Дамир"
    assert [o["title"] for o in p["open_orders"]] == ["Меню для кофейни"]
    assert client.get(f"/api/customers/{d['id']}").status_code == 404  # дизайнер — не заказчик


def test_portfolio_upload_image_only(client):
    hd, d = register(client, "designer", "d@test.kz", "Айгерим")
    form = {"title": "Брендинг пекарни", "category": "branding", "description": "Задача, решение, результат"}
    r = client.post("/api/designers/me/portfolio/upload", data=form, files={"file": ("a.png", PNG, "image/png")}, headers=hd)
    assert r.status_code == 201, r.text
    item = r.json()
    assert item["description"] == "Задача, решение, результат" and item["image_url"].startswith("/api/media/portfolio/")
    img = client.get(item["image_url"])
    assert img.status_code == 200 and img.content == PNG

    # Расширение .png не спасает: внутри не картинка
    fake = {"file": ("evil.png", b"<script>alert(1)</script>", "image/png")}
    assert client.post("/api/designers/me/portfolio/upload", data=form, files=fake, headers=hd).status_code == 415
    bad_cat = {**form, "category": "nope"}
    files = {"file": ("a.png", PNG, "image/png")}
    assert client.post("/api/designers/me/portfolio/upload", data=bad_cat, files=files, headers=hd).status_code == 422
    big = {"file": ("big.png", PNG + b"\x00" * (5 * 1024 * 1024), "image/png")}
    assert client.post("/api/designers/me/portfolio/upload", data=form, files=big, headers=hd).status_code == 413
    # Обход каталога в имени файла не проходит
    assert client.get("/api/media/portfolio/..%2Fqalam.db").status_code == 404
    hc, _ = register(client, "customer", "c@test.kz")
    assert client.post("/api/designers/me/portfolio/upload", data=form, files=files, headers=hc).status_code == 403
    assert len(client.get(f"/api/designers/{d['id']}").json()["portfolio"]) == 1
    # Удаление работы удаляет и файл
    assert client.delete(f"/api/designers/me/portfolio/{item['id']}", headers=hd).status_code == 204
    assert client.get(item["image_url"]).status_code == 404


def test_city_filter_and_cities(client):
    for email, name, city in (("a@t.kz", "Аружан", "Алматы"), ("b@t.kz", "Бауыржан", "Астана"), ("c@t.kz", "Данияр", "алматы ")):
        h, _ = register(client, "designer", email, name)
        client.put("/api/designers/me/profile", json={"bio": "", "city": city, "categories": ["logo"]}, headers=h)
    assert {c["name"] for c in client.get("/api/designers?city=Алматы").json()} == {"Аружан", "Данияр"}
    assert "Астана" in client.get("/api/designers/cities").json()


def test_orders_deadline_filter_and_sort(client):
    hc, _ = register(client, "customer", "c@test.kz")
    client.post("/api/orders", json=order_payload(days=2, title="Срочный", budget=10000), headers=hc)
    client.post("/api/orders", json=order_payload(days=20, title="Спокойный", budget=90000), headers=hc)
    assert [o["title"] for o in client.get("/api/orders?deadline_within=3").json()] == ["Срочный"]
    assert [o["title"] for o in client.get("/api/orders?sort=budget").json()] == ["Спокойный", "Срочный"]
    assert [o["title"] for o in client.get("/api/orders?sort=deadline").json()] == ["Срочный", "Спокойный"]
    assert client.get("/api/orders?sort=hack").status_code == 422


def test_websocket_chat_push_and_typing(client):
    oid, (hc, _), (hd, _) = paid_order(client)
    token_c = hc["Authorization"].split()[1]
    token_d = hd["Authorization"].split()[1]
    with client.websocket_connect(f"/api/ws/orders/{oid}") as wc, client.websocket_connect(f"/api/ws/orders/{oid}") as wd:
        wc.send_json({"type": "auth", "token": token_c})
        wd.send_json({"type": "auth", "token": token_d})
        assert wc.receive_json()["type"] == "ready" and wd.receive_json()["type"] == "ready"
        wd.send_json({"type": "typing"})
        assert wc.receive_json() == {"type": "typing", "names": ["Дамир"]}
        client.post(f"/api/orders/{oid}/messages", json={"text": "Первый эскиз готов"}, headers=hd)
        msg = wc.receive_json()
        while msg["type"] != "message":  # после отправки «печатает…» гаснет — это отдельное событие
            msg = wc.receive_json()
        assert msg["text"] == "Первый эскиз готов" and msg["author_name"] == "Дамир"


def test_websocket_rejects_outsiders(client):
    oid, _, _ = paid_order(client)
    hx, _ = register(client, "designer", "x@test.kz", "Чужой")
    for token in (hx["Authorization"].split()[1], "garbage"):
        with client.websocket_connect(f"/api/ws/orders/{oid}") as ws:
            ws.send_json({"type": "auth", "token": token})
            with pytest.raises(WebSocketDisconnect) as e:
                ws.receive_json()
            assert e.value.code == 4401
