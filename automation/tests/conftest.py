import os
import sqlite3
import urllib.error
import urllib.request
from pathlib import Path

import pytest

BASE_URL = os.getenv("BASE_URL", "http://localhost:8001")
DB_PATH = Path(os.getenv("DB_PATH", "online_exam.db")).resolve()


@pytest.fixture
def db():
    if not DB_PATH.exists():
        pytest.skip(f"Database not found: {DB_PATH}")
    con = sqlite3.connect(f"{DB_PATH.as_uri()}?mode=ro", uri=True)
    yield con
    con.close()


@pytest.fixture
def api():
    def call(method, path, headers=None):
        req = urllib.request.Request(BASE_URL + path, method=method, headers=headers or {})
        try:
            res = urllib.request.urlopen(req, timeout=10)
        except urllib.error.HTTPError as err:
            res = err
        except urllib.error.URLError:
            pytest.skip(f"Backend not running at {BASE_URL}")
        return res.status, {k.lower(): v for k, v in res.headers.items()}
    return call
