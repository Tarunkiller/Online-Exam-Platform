"""
Extended automated QA suite executing additional Semi-Automated and API/Functional/
Boundary/Security test cases against an isolated in-memory SQLite database.
"""
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import csv
import io
import json
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import jwt
import pytest
from sqlalchemy.exc import IntegrityError

from app.core.config import settings
from app.core.security import create_access_token, get_password_hash, utc_now
from app.models.models import (
    AuditLog,
    CourseTrack,
    Examination,
    ExaminationAttempt,
    ExaminationQuestion,
    ExaminationResult,
    ExamStatus,
    InstructorProfile,
    PasswordResetToken,
    Question,
    QuestionType,
    ResultStatus,
    Role,
    RoleType,
    StudentAnswer,
    StudentProfile,
    Subject,
    User,
)
from app.services.account_email import token_digest


def _h(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def _subj(client, tok, code, name=None):
    r = client.post("/api/exams/subjects", headers=_h(tok), json={"name": name or f"S-{code}", "code": code})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _q(client, tok, sid, qtype="mcq", text="Q?", marks=4.0, neg=0.0, options=None, explanation="Exp"):
    if options is None:
        if qtype == "mcq":
            options = [
                {"option_key": "A", "option_text": "Right", "is_correct": True},
                {"option_key": "B", "option_text": "Wrong", "is_correct": False},
            ]
        elif qtype == "true_false":
            options = [
                {"option_key": "A", "option_text": "True", "is_correct": True},
                {"option_key": "B", "option_text": "False", "is_correct": False},
            ]
        elif qtype == "multiple_select":
            options = [
                {"option_key": "A", "option_text": "1", "is_correct": True},
                {"option_key": "B", "option_text": "2", "is_correct": True},
                {"option_key": "C", "option_text": "3", "is_correct": False},
            ]
        else:
            options = []
    r = client.post("/api/questions", headers=_h(tok), json={
        "subject_id": sid, "question_text": text, "question_type": qtype,
        "default_marks": marks, "negative_marks": neg, "explanation": explanation, "options": options,
    })
    assert r.status_code == 201, r.text
    return r.json()


def _exam(client, tok, sid, qids, **kw):
    now = utc_now()
    payload = {
        "subject_id": sid, "title": kw.pop("title", "Ex"),
        "duration_minutes": kw.pop("duration_minutes", 30),
        "total_marks": kw.pop("total_marks", 10),
        "passing_marks": kw.pop("passing_marks", 5),
        "negative_marking": kw.pop("negative_marking", 0.0),
        "max_attempts": kw.pop("max_attempts", 1),
        "status": kw.pop("status", "published"),
        "start_time": kw.pop("start_time", (now - timedelta(minutes=5)).isoformat()),
        "end_time": kw.pop("end_time", (now + timedelta(hours=1)).isoformat()),
        "question_ids": qids,
    }
    payload.update(kw)
    r = client.post("/api/exams", headers=_h(tok), json=payload)
    assert r.status_code == 201, r.text
    return r.json()


# ---------------------------------------------------------------------------
# AI ASSISTANT ERROR PATHS & DEFAULT MODEL (TC-973, TC-975, TC-976)
# ---------------------------------------------------------------------------
def test_ai_assistant_default_model_timeout_and_rate_limit(client, student1_token):
    assert settings.OPENAI_MODEL  # TC-973
    # Timeout -> 504 (TC-975)
    cm_timeout = AsyncMock()
    cm_timeout.__aenter__.return_value = cm_timeout
    cm_timeout.post.side_effect = httpx.TimeoutException("timeout")
    with patch.object(settings, "OPENAI_API_KEY", "k"), \
         patch("app.services.exam_assistant.httpx.AsyncClient", return_value=cm_timeout):
        r = client.post("/api/assistant/chat", headers=_h(student1_token), json={"messages": [{"role": "user", "content": "hi"}]})
        assert r.status_code == 504

    # 429 rate limit -> 502 safe message (TC-976)
    req = httpx.Request("POST", "https://api.openai.com/v1/chat/completions")
    resp = httpx.Response(429, request=req)
    cm_429 = AsyncMock()
    cm_429.__aenter__.return_value = cm_429
    cm_429.post.return_value = resp
    with patch.object(settings, "OPENAI_API_KEY", "k"), \
         patch("app.services.exam_assistant.httpx.AsyncClient", return_value=cm_429):
        r2 = client.post("/api/assistant/chat", headers=_h(student1_token), json={"messages": [{"role": "user", "content": "hi"}]})
        assert r2.status_code == 502


# ---------------------------------------------------------------------------
# ANALYTICS & CSV EXPORT EXTENDED (TC-293..303, TC-934, 936, 937, 943, 944, 946..950, 955)
# ---------------------------------------------------------------------------
def test_analytics_and_csv_extended(client, db, admin_token, instructor_token, student1_token, student2_token):
    sid = _subj(client, instructor_token, "ANA200")
    q1 = _q(client, instructor_token, sid, "mcq", "Q1", marks=5.0)["id"]
    q2 = _q(client, instructor_token, sid, "mcq", "Q2", marks=5.0)["id"]
    ex = _exam(client, instructor_token, sid, [q1, q2], total_marks=10, passing_marks=5, title="Ana Exam")

    # Empty CSV (TC-303)
    empty_csv = client.get(f"/api/results/export/csv?exam_id={ex['id']}", headers=_h(admin_token))
    assert empty_csv.status_code == 200
    assert "text/csv" in empty_csv.headers["content-type"]
    rows_empty = list(csv.reader(io.StringIO(empty_csv.content.decode("utf-8-sig"))))
    assert len(rows_empty) == 1
    assert rows_empty[0][0] == "Result ID"

    # Student CSV export denied (TC-299, TC-955)
    assert client.get(f"/api/results/export/csv?exam_id={ex['id']}", headers=_h(student1_token)).status_code == 403
    # Student analytics denied on admin/instructor (TC-944)
    assert client.get(f"/api/analytics/exams/{ex['id']}", headers=_h(student1_token)).status_code == 403

    # Commas, quotes, Unicode in student name (TC-301, TC-302)
    s1 = db.query(User).filter(User.username == "test_student1").one()
    s1.full_name = 'Alice, "Ace" Ñoño'
    db.commit()

    # s1 gets 10/10 (PASS), s2 gets 0/10 (FAIL)
    a1 = client.post(f"/api/exams/{ex['id']}/start", headers=_h(student1_token)).json()["attempt_id"]
    client.post(f"/api/attempts/{a1}/submit", headers=_h(student1_token), json={
        "answers": [{"question_id": q1, "selected_options": ["A"]}, {"question_id": q2, "selected_options": ["A"]}]
    })
    a2 = client.post(f"/api/exams/{ex['id']}/start", headers=_h(student2_token)).json()["attempt_id"]
    client.post(f"/api/attempts/{a2}/submit", headers=_h(student2_token), json={
        "answers": [{"question_id": q1, "selected_options": ["B"]}, {"question_id": q2, "selected_options": ["B"]}]
    })

    # Deep analytics checks (TC-294..296, TC-934, 936, 937)
    ana = client.get(f"/api/analytics/exams/{ex['id']}", headers=_h(instructor_token)).json()
    assert ana["total_submissions"] == 2
    assert ana["passed_count"] == 1 and ana["failed_count"] == 1
    assert sum(b["count"] for b in ana["score_distribution"]) == 2
    assert ana["highest_score"] == 10.0 and ana["lowest_score"] == 0.0 and ana["avg_score"] == 5.0
    assert all(qa["accuracy_rate"] == 50.0 for qa in ana["questions_analysis"])

    # Student scorecard own-only (TC-293, TC-943)
    s1_res = client.get("/api/students/me/results", headers=_h(student1_token)).json()
    assert len(s1_res) == 1 and s1_res[0]["percentage"] == 100.0
    s2_res_id = client.get("/api/students/me/results", headers=_h(student2_token)).json()[0]["id"]
    assert client.get(f"/api/results/{s2_res_id}", headers=_h(student1_token)).status_code == 403

    # CSV parsing preserves commas, quotes, Unicode (TC-300, 301, 302, 946..949)
    full_csv = client.get(f"/api/results/export/csv?exam_id={ex['id']}", headers=_h(admin_token))
    assert full_csv.status_code == 200
    assert "attachment;" in full_csv.headers["content-disposition"]
    rows = list(csv.reader(io.StringIO(full_csv.content.decode("utf-8-sig"))))
    assert len(rows) == 3
    names = {r[1] for r in rows[1:]}
    assert 'Alice, "Ace" Ñoño' in names


# ---------------------------------------------------------------------------
# EVALUATION & SCORING MATRIX (TC-218..223, 230, 232, 771..789, 798, 801, 804, 805, 813)
# ---------------------------------------------------------------------------
def test_evaluation_scoring_matrix(client, db, instructor_token, student1_token, student2_token):
    sid = _subj(client, instructor_token, "EVL200")
    q_mcq1 = _q(client, instructor_token, sid, "mcq", "M1", marks=2.0, neg=0.5)["id"]
    q_mcq2 = _q(client, instructor_token, sid, "mcq", "M2", marks=4.0, neg=1.0)["id"]
    q_ms = _q(client, instructor_token, sid, "multiple_select", "MS", marks=6.0, neg=1.5)["id"]
    q_tf = _q(client, instructor_token, sid, "true_false", "TF", marks=3.0, neg=0.75)["id"]
    ex = _exam(client, instructor_token, sid, [q_mcq1, q_mcq2, q_ms, q_tf],
               total_marks=15.0, passing_marks=8.0, max_attempts=3, title="Matrix Exam")

    # Student 1: M1 correct (+2), M2 blank (0), MS exact reversed order (+6), TF wrong (-0.75) => 7.25 FAIL
    a1 = client.post(f"/api/exams/{ex['id']}/start", headers=_h(student1_token)).json()["attempt_id"]
    # TC-798 / TC-631: Attempt screen exposes NO is_correct or explanation
    screen = client.get(f"/api/attempts/{a1}", headers=_h(student1_token)).json()
    for qv in screen["questions"]:
        assert "explanation" not in qv
        for ov in qv["options"]:
            assert "is_correct" not in ov

    # TC-759 / TC-770: Idempotent save leaves 1 row
    client.put(f"/api/attempts/{a1}/answers", headers=_h(student1_token), json={"question_id": q_mcq1, "selected_options": ["A"], "is_marked_for_review": True})
    client.put(f"/api/attempts/{a1}/answers", headers=_h(student1_token), json={"question_id": q_mcq1, "selected_options": ["A"], "is_marked_for_review": False})
    assert db.query(StudentAnswer).filter(StudentAnswer.attempt_id == a1, StudentAnswer.question_id == q_mcq1).count() == 1

    # TC-708 / TC-801 / TC-804: Submit once, second submit rejected, single result row
    sub1 = client.post(f"/api/attempts/{a1}/submit", headers=_h(student1_token), json={
        "answers": [
            {"question_id": q_mcq1, "selected_options": ["A"]},
            {"question_id": q_ms, "selected_options": ["B", "A"]},
            {"question_id": q_tf, "selected_options": ["B"]},
        ]
    })
    assert sub1.status_code == 200
    assert sub1.json()["score"] == 7.25
    assert sub1.json()["is_passed"] is False
    sub1_dup = client.post(f"/api/attempts/{a1}/submit", headers=_h(student1_token))
    assert sub1_dup.status_code == 400
    assert db.query(ExaminationResult).filter(ExaminationResult.attempt_id == a1).count() == 1

    # TC-805: Student cannot manually grade / modify marks
    res1_id = sub1.json()["result_id"]
    assert client.put(f"/api/results/{res1_id}/grade", headers=_h(student1_token), params={"question_id": q_mcq1, "marks_awarded": 10}).status_code == 403

    # Student 2: all wrong -> negative total clamped to 0.00 (TC-232, TC-787, TC-788)
    # Also partial multiple-select ["A"] is wrong under exact-match (TC-220, TC-777, TC-813)
    a2 = client.post(f"/api/exams/{ex['id']}/start", headers=_h(student2_token)).json()["attempt_id"]
    sub2 = client.post(f"/api/attempts/{a2}/submit", headers=_h(student2_token), json={
        "answers": [
            {"question_id": q_mcq1, "selected_options": ["B"]},
            {"question_id": q_mcq2, "selected_options": ["B"]},
            {"question_id": q_ms, "selected_options": ["A"]},
            {"question_id": q_tf, "selected_options": ["B"]},
        ]
    })
    assert sub2.status_code == 200
    assert sub2.json()["score"] == 0.0
    assert sub2.json()["percentage"] == 0.0


# ---------------------------------------------------------------------------
# EXAMS, SCHEDULE, ATTEMPTS, TIMER, QUESTION BANK & CODING VALIDATION
# ---------------------------------------------------------------------------
def test_exam_window_attempts_and_coding_guards(client, db, instructor_token, student1_token):
    sid = _subj(client, instructor_token, "WIN200")
    qid = _q(client, instructor_token, sid, "mcq", "Q", marks=5.0)["id"]
    now = utc_now()

    # Future exam blocked (TC-163)
    fut = _exam(client, instructor_token, sid, [qid], start_time=(now + timedelta(hours=1)).isoformat(), end_time=(now + timedelta(hours=2)).isoformat(), title="Future")
    assert client.post(f"/api/exams/{fut['id']}/start", headers=_h(student1_token)).status_code == 400

    # Past exam blocked (TC-164, TC-668)
    past = _exam(client, instructor_token, sid, [qid], start_time=(now - timedelta(hours=2)).isoformat(), end_time=(now - timedelta(seconds=1)).isoformat(), title="Past")
    assert client.post(f"/api/exams/{past['id']}/start", headers=_h(student1_token)).status_code == 400

    # Draft exam blocked (TC-162)
    drf = _exam(client, instructor_token, sid, [qid], status="draft", title="Draft")
    assert client.post(f"/api/exams/{drf['id']}/start", headers=_h(student1_token)).status_code == 400

    # Max attempts enforced (TC-166, TC-669, TC-670)
    one = _exam(client, instructor_token, sid, [qid], max_attempts=1, title="One Shot")
    r_start = client.post(f"/api/exams/{one['id']}/start", headers=_h(student1_token))
    assert r_start.status_code == 200
    a_id = r_start.json()["attempt_id"]
    # TC-695 / TC-733: calling start again resumes active attempt
    r_res = client.post(f"/api/exams/{one['id']}/start", headers=_h(student1_token))
    assert r_res.status_code == 200 and r_res.json()["resumed"] is True and r_res.json()["attempt_id"] == a_id
    # TC-706: start_time & end_time_expected & remaining_seconds returned
    att_view = client.get(f"/api/attempts/{a_id}", headers=_h(student1_token)).json()
    assert att_view["remaining_seconds"] > 0 and att_view["end_time_expected"]
    # Submit & retry -> blocked
    client.post(f"/api/attempts/{a_id}/submit", headers=_h(student1_token))
    assert client.post(f"/api/exams/{one['id']}/start", headers=_h(student1_token)).status_code == 400

    # Exam API boundaries (TC-581, 582, 591, 592, 595, 620, 621, 707)
    assert client.post("/api/exams", headers=_h(instructor_token), json={
        "subject_id": sid, "title": "Dur1", "duration_minutes": 1, "total_marks": 1, "passing_marks": 1,
    }).status_code == 201
    assert client.post("/api/exams", headers=_h(instructor_token), json={
        "subject_id": sid, "title": "Dur600", "duration_minutes": 600, "total_marks": 10, "passing_marks": 0,
    }).status_code == 201
    assert client.post("/api/exams", headers=_h(instructor_token), json={
        "subject_id": sid, "title": "EqDates",
        "start_time": now.isoformat(), "end_time": now.isoformat(),
    }).status_code == 400
    assert client.post("/api/exams", headers=_h(instructor_token), json={
        "subject_id": sid, "title": "BadTrack", "course_track_id": 999999,
    }).status_code == 400
    assert client.post("/api/exams", headers=_h(instructor_token), json={
        "subject_id": sid, "title": "BadType", "duration_minutes": "abc",
    }).status_code == 422
    assert client.post("/api/exams/999999/start", headers=_h(student1_token)).status_code == 404

    # Coding API auth & unsupported language (TC-245, TC-857)
    assert client.post(f"/api/attempts/{a_id}/coding/run", json={"question_id": qid, "language": "python", "source_code": "print(1)"}).status_code == 401
    assert client.post(f"/api/attempts/{a_id}/coding/run", headers=_h(student1_token), json={"question_id": qid, "language": "ruby", "source_code": "puts 1"}).status_code == 422

    # TC-1018..1031: Standard 404 & 422 API contracts
    assert client.get("/api/exams/999999", headers=_h(instructor_token)).status_code == 404
    assert client.get("/api/questions/999999", headers=_h(instructor_token)).status_code == 404
    assert client.get("/api/attempts/999999", headers=_h(student1_token)).status_code == 404
    assert client.get("/api/results/999999", headers=_h(instructor_token)).status_code == 404
    assert client.get("/api/questions/abc", headers=_h(instructor_token)).status_code == 422
    assert client.get("/api/results/abc", headers=_h(instructor_token)).status_code == 422
    assert client.post("/api/exams/subjects", headers=_h(instructor_token), json={}).status_code == 422


# ---------------------------------------------------------------------------
# SECURITY, SQLi, AUDIT LOG IMMUTABILITY, MASS ASSIGNMENT, USER API CONTRACTS
# ---------------------------------------------------------------------------
def test_security_sqli_audit_and_user_contracts(client, db, admin_token, instructor_token, student1_token):
    # TC-260, TC-866: SQLi in login identifier/password
    for ident, pw in [("' OR '1'='1", "x"), ("admin", "' OR '1'='1")]:
        r = client.post("/api/auth/login", json={"username_or_email": ident, "password": pw})
        assert r.status_code == 401

    # TC-261, TC-867: SQLi in user search
    r_sqli = client.get("/api/users", headers=_h(admin_token), params={"search": "' OR 1=1; DROP TABLE users; --"})
    assert r_sqli.status_code == 200 and r_sqli.json() == []
    assert db.query(User).count() >= 4

    # TC-551: Password hash never returned by user API
    users = client.get("/api/users", headers=_h(admin_token)).json()
    for u in users:
        assert "hashed_password" not in u and "password" not in u

    # TC-537: Out-of-range pagination returns empty list safely
    assert client.get("/api/users", headers=_h(admin_token), params={"skip": 9999, "limit": 10}).json() == []

    # TC-883: Mass assignment of is_active/role_name via registration ignored
    py = db.query(CourseTrack).filter(CourseTrack.code == "python").one()
    r_mass = client.post("/api/auth/register", json={
        "email": "mass@test.com", "username": "mass_u", "full_name": "Mass User",
        "password": "Password123!", "course_track_id": py.id,
        "is_active": True, "role_name": "super_admin",
    })
    assert r_mass.status_code == 201
    mu = db.query(User).filter(User.email == "mass@test.com").one()
    assert mu.is_active is False and mu.role.name == "student"

    # TC-888: Audit logs never contain raw passwords or JWTs
    logs = db.query(AuditLog).all()
    for l in logs:
        serialized = json.dumps(l.details or {})
        assert "admin123" not in serialized and "student123" not in serialized

    # TC-891 / TC-271: Audit log has no PUT/POST/DELETE endpoint
    assert client.delete("/api/audit", headers=_h(admin_token)).status_code == 405
    assert client.put("/api/audit", headers=_h(admin_token), json={}).status_code == 405
    assert client.delete("/api/audit", headers=_h(student1_token)).status_code == 405

    # TC-1018 / TC-1019 / TC-549 / TC-550: Users API contracts
    assert client.get("/api/users/999999", headers=_h(admin_token)).status_code == 404
    assert client.post("/api/users", headers=_h(admin_token), json={}).status_code == 422
    assert client.post("/api/users", headers=_h(admin_token), json={
        "email": "badrole@test.com", "username": "badrole", "full_name": "Bad Role",
        "password": "Password123!", "role_name": "invalid_role",
    }).status_code == 400
    assert client.get("/api/users/course-tracks").status_code == 200
    assert client.post("/api/exams/subjects", headers=_h(student1_token), json={"name": "Nope", "code": "NO1"}).status_code == 403

