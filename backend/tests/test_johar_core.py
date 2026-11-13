# Johar Language - core backend regression: admin security, auth, learning flow, vocabulary, profile, settings
import os
import time
import uuid
from datetime import datetime, timedelta, timezone

import pytest
import requests
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv("/app/frontend/.env")
load_dotenv("/app/backend/.env")
BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
OWNER = os.environ["ADMIN_EMAIL"].lower()

mdb = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]


def _session_user(email, role, uid=None):
    uid = uid or f"user_TEST_{uuid.uuid4().hex[:8]}"
    existing = mdb.users.find_one({"email": email})
    if existing:
        uid = existing["user_id"]
    else:
        mdb.users.insert_one({"user_id": uid, "email": email, "name": "TEST Session", "role": role,
                              "auth_providers": ["google"], "onboarded": True, "xp_total": 0,
                              "settings": {"interface_lang": "en", "direction": "sat_via_en", "daily_goal": 20,
                                           "timezone": "Asia/Kolkata"},
                              "streak": {"current": 0, "longest": 0, "last_active_date": None},
                              "hearts": {"count": 5, "updated_at": datetime.now(timezone.utc)},
                              "created_at": datetime.now(timezone.utc)})
    tok = f"test_session_{uuid.uuid4().hex}"
    mdb.user_sessions.insert_one({"user_id": uid, "session_token": tok,
                                  "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
                                  "created_at": datetime.now(timezone.utc)})
    return uid, tok


@pytest.fixture(scope="module")
def owner():
    uid, tok = _session_user(OWNER, "admin")
    yield uid, tok
    mdb.user_sessions.delete_many({"user_id": uid})
    mdb.users.delete_one({"user_id": uid, "email": OWNER})


@pytest.fixture(scope="module")
def fake_admin():
    uid, tok = _session_user(f"test_fakeadmin_{uuid.uuid4().hex[:6]}@example.com", "admin")
    yield uid, tok
    mdb.user_sessions.delete_many({"user_id": uid})
    mdb.users.delete_one({"user_id": uid})


@pytest.fixture(scope="module")
def learner():
    s = requests.Session()
    email = f"test_learner_{uuid.uuid4().hex[:8]}@example.com"
    r = s.post(f"{API}/auth/register", json={"name": "TEST Learner", "email": email, "password": "Learner123!"})
    assert r.status_code == 200, r.text
    data = r.json()
    yield s, email, data["user_id"]
    s.delete(f"{API}/me", json={"confirm": "DELETE"})
    mdb.users.delete_one({"user_id": data["user_id"]})


def H(tok):
    return {"Authorization": f"Bearer {tok}"}


# ---------- Admin security ----------
class TestAdminSecurity:
    @pytest.mark.parametrize("email", [OWNER, OWNER.upper(), "BaskeyD001@Gmail.com"])
    def test_owner_password_login_blocked(self, email):
        r = requests.post(f"{API}/auth/login", json={"email": email, "password": "whatever123"})
        assert r.status_code == 401
        assert "Continue with Google" in r.json()["detail"]

    def test_owner_register_blocked(self):
        r = requests.post(f"{API}/auth/register", json={"name": "x", "email": OWNER.upper(), "password": "Password123"})
        assert r.status_code == 400
        assert mdb.users.count_documents({"email": OWNER, "password_hash": {"$nin": [None, ""]}}) == 0

    def test_owner_forgot_no_token(self, owner):
        uid, _ = owner
        before = mdb.password_reset_tokens.count_documents({"user_id": uid})
        r = requests.post(f"{API}/auth/forgot-password", json={"email": OWNER})
        assert r.status_code == 200 and r.json()["ok"] is True
        assert mdb.password_reset_tokens.count_documents({"user_id": uid}) == before == 0

    def test_old_temp_admin_gone(self):
        r = requests.post(f"{API}/auth/login", json={"email": "admin@joharlanguages.app", "password": "JoharAdmin2026"})
        assert r.status_code == 401
        assert mdb.users.find_one({"email": "admin@joharlanguages.app"}) is None

    @pytest.mark.parametrize("path", ["stats", "vocabulary", "users"])
    def test_owner_admin_access(self, owner, path):
        r = requests.get(f"{API}/admin/{path}", headers=H(owner[1]))
        assert r.status_code == 200, r.text

    def test_owner_via_cookie(self, owner):
        r = requests.get(f"{API}/admin/stats", cookies={"session_token": owner[1]})
        assert r.status_code == 200

    @pytest.mark.parametrize("path", ["stats", "vocabulary", "users", "export"])
    def test_fake_admin_forbidden(self, fake_admin, path):
        assert requests.get(f"{API}/admin/{path}", headers=H(fake_admin[1])).status_code == 403

    def test_learner_forbidden(self, learner):
        s, _, _ = learner
        assert s.get(f"{API}/admin/stats").status_code == 403

    def test_no_auth_401(self):
        assert requests.get(f"{API}/admin/stats").status_code == 401

    def test_owner_change_password_403(self, owner):
        r = requests.post(f"{API}/auth/change-password", headers=H(owner[1]), json={"new_password": "NewPass1234"})
        assert r.status_code == 403

    def test_role_endpoint_removed(self, owner, learner):
        r = requests.patch(f"{API}/admin/users/{learner[2]}/role", headers=H(owner[1]), json={"role": "admin"})
        assert r.status_code in (404, 405)

    def test_owner_me_is_admin(self, owner):
        d = requests.get(f"{API}/auth/me", headers=H(owner[1])).json()
        assert d["role"] == "admin" and d["has_password"] is False


# ---------- Auth (learner) ----------
class TestAuth:
    def test_register_cookies_and_hash(self, learner):
        s, email, uid = learner
        doc = mdb.users.find_one({"user_id": uid})
        assert doc["password_hash"].startswith("$2b$")
        assert "access_token" in s.cookies

    def test_login_and_wrong_password(self, learner):
        _, email, _ = learner
        r = requests.post(f"{API}/auth/login", json={"email": email, "password": "Learner123!"})
        assert r.status_code == 200 and r.json()["email"] == email
        sc = r.headers.get("set-cookie", "")
        assert "HttpOnly" in sc
        r2 = requests.post(f"{API}/auth/login", json={"email": email, "password": "badpass"})
        assert r2.status_code == 401

    def test_duplicate_register(self, learner):
        r = requests.post(f"{API}/auth/register", json={"name": "x", "email": learner[1], "password": "Learner123!"})
        assert r.status_code == 400

    def test_bruteforce_lockout(self):
        email = f"test_bf_{uuid.uuid4().hex[:6]}@example.com"
        codes = [requests.post(f"{API}/auth/login", json={"email": email, "password": "nope"}).status_code for _ in range(6)]
        assert codes[-1] == 429, codes
        mdb.login_attempts.delete_many({"identifier": {"$regex": email}})


# ---------- Learning flow ----------
class TestLearningFlow:
    def test_onboarding_home(self, learner):
        s = learner[0]
        r = s.post(f"{API}/me/onboarding", json={"interface_lang": "en", "direction": "sat_via_en", "daily_goal": 20,
                                                  "timezone": "Asia/Kolkata"})
        assert r.status_code == 200 and r.json()["onboarded"] is True
        h = s.get(f"{API}/home").json()
        assert h["course_slug"] == "santhali" and h["continue_lesson"]
        me = s.get(f"{API}/auth/me").json()
        assert me["hearts"]["count"] == 5

    def test_path_states(self, learner):
        s = learner[0]
        units = s.get(f"{API}/courses/santhali/path").json()["units"]
        states = [l["state"] for u in units for l in u["lessons"]]
        assert states[0] == "current" and "locked" in states

    def test_locked_lesson_403(self, learner):
        s = learner[0]
        units = s.get(f"{API}/courses/santhali/path").json()["units"]
        locked = next(l for u in units for l in u["lessons"] if l["state"] == "locked")
        assert s.get(f"{API}/lessons/{locked['lesson_id']}/session").status_code == 403

    def test_complete_lesson(self, learner):
        s = learner[0]
        units = s.get(f"{API}/courses/santhali/path").json()["units"]
        cur = next(l for u in units for l in u["lessons"] if l["state"] == "current")
        sess = s.get(f"{API}/lessons/{cur['lesson_id']}/session").json()
        assert len(sess["exercises"]) > 0
        vids = list({e.get("vocab_id") for e in sess["exercises"] if e.get("vocab_id")})
        res = [{"vocab_id": v, "correct": True} for v in vids]
        r = s.post(f"{API}/lessons/{cur['lesson_id']}/complete", json={"results": res, "correct": len(res) or 1, "total": len(res) or 1})
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["first_time"] is True
        units2 = s.get(f"{API}/courses/santhali/path").json()["units"]
        flat = [l for u in units2 for l in u["lessons"]]
        assert next(l for l in flat if l["lesson_id"] == cur["lesson_id"])["state"] == "completed"
        assert any(l["state"] == "current" for l in flat)
        me = s.get(f"{API}/auth/me").json()
        assert me["xp_total"] > 0 and me["streak"]["current"] == 1

    def test_lose_heart(self, learner):
        r = learner[0].post(f"{API}/me/hearts/lose")
        assert r.status_code == 200 and r.json()["count"] == 4

    def test_review_and_daily(self, learner):
        s = learner[0]
        rv = s.get(f"{API}/practice/review").json()
        assert rv["empty"] is False and len(rv["exercises"]) > 0
        dl = s.get(f"{API}/practice/daily").json()
        assert len(dl["exercises"]) > 0 and dl["claimed"] is False
        r = s.post(f"{API}/practice/complete", json={"mode": "daily", "results": [], "correct": 5, "total": 6})
        assert r.status_code == 200 and r.json()["already_claimed"] is False
        r2 = s.post(f"{API}/practice/complete", json={"mode": "daily", "results": [], "correct": 5, "total": 6})
        assert r2.json()["already_claimed"] is True

    def test_profile_endpoints(self, learner):
        s = learner[0]
        assert len(s.get(f"{API}/me/xp-history").json()["series"]) == 14
        ach = s.get(f"{API}/me/achievements").json()
        assert isinstance(ach, list) and len(ach) > 0
        ps = s.get(f"{API}/me/progress-summary").json()
        assert ps["santhali"]["completed"] >= 1


# ---------- Vocabulary / alphabet ----------
class TestVocabulary:
    def test_search(self):
        d = requests.get(f"{API}/vocabulary", params={"q": "water"}).json()
        assert d["total"] >= 1 and any("water" in i["english"].lower() for i in d["items"])

    def test_verified_empty_and_paging(self):
        assert requests.get(f"{API}/vocabulary", params={"status": "verified"}).json()["total"] == 0
        p2 = requests.get(f"{API}/vocabulary", params={"page": 2}).json()
        assert len(p2["items"]) > 0

    def test_alphabet(self):
        d = requests.get(f"{API}/alphabet").json()
        assert len(d["letters"]) > 20 and len(d["digits"]) >= 10

    def test_favourite_toggle(self, learner):
        s = learner[0]
        vid = requests.get(f"{API}/vocabulary").json()["items"][0]["vocab_id"]
        r = s.post(f"{API}/me/favourites/{vid}")
        assert r.status_code == 200, r.text
        assert vid in s.get(f"{API}/me/favourite-ids").json() or vid in str(s.get(f"{API}/me/favourite-ids").json())


# ---------- Settings ----------
class TestSettings:
    def test_settings_and_profile(self, learner):
        s = learner[0]
        r = s.patch(f"{API}/me/settings", json={"interface_lang": "bn", "direction": "en_via_bn", "daily_goal": 30})
        assert r.status_code == 200
        assert r.json()["settings"]["direction"] == "en_via_bn"
        assert s.get(f"{API}/home").json()["course_slug"] == "english"
        s.patch(f"{API}/me/settings", json={"interface_lang": "en", "direction": "sat_via_en"})
        r = s.patch(f"{API}/me/profile", json={"name": "TEST Renamed"})
        assert r.json()["name"] == "TEST Renamed"

    def test_change_password(self, learner):
        s, email, _ = learner
        r = s.post(f"{API}/auth/change-password", json={"current_password": "wrong", "new_password": "Learner456!"})
        assert r.status_code == 400
        r = s.post(f"{API}/auth/change-password", json={"current_password": "Learner123!", "new_password": "Learner456!"})
        assert r.status_code == 200
        assert requests.post(f"{API}/auth/login", json={"email": email, "password": "Learner456!"}).status_code == 200

    def test_delete_requires_confirm(self, learner):
        assert learner[0].delete(f"{API}/me", json={"confirm": "nope"}).status_code == 400
