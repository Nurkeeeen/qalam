import os
import tempfile

_tmp = tempfile.mkdtemp()
os.environ["QALAM_DB_URL"] = f"sqlite:///{_tmp}/test.db"
os.environ["QALAM_UPLOAD_DIR"] = f"{_tmp}/uploads"
os.environ["QALAM_SECRET"] = "test-secret"  # noqa: S105

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from qalam import cache  # noqa: E402
from qalam.db import Base, engine  # noqa: E402
from qalam.main import app  # noqa: E402


@pytest.fixture()
def client():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    cache.invalidate()
    with TestClient(app) as c:
        yield c


def register(client, role, email=None, name="Тест"):
    email = email or f"{role}{abs(hash(name)) % 10000}@test.kz"
    r = client.post("/api/auth/register", json={"email": email, "password": "password123", "name": name, "role": role, "consent": True})
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}, r.json()["user"]
