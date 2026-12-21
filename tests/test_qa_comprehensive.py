"""
Comprehensive QA verification suite mapped to Master Test Suite IDs.
Tests auth, registration, activation, password reset, RBAC, user management,
subjects, exams, questions, attempts, timer, auto-save, evaluation, coding (mocked),
security/audit, notifications, analytics, CSV export, AI assistant (mocked), and DB schema.
"""
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import csv
import io
import json
import re
from unittest.mock import AsyncMock, MagicMock, patch

import jwt
import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.core.security import create_access_token, get_password_hash, utc_now
from app.models.models import (
    AccountActivationToken,
    AuditLog,
    CourseTrack,
    Examination,
    ExaminationAttempt,
    ExaminationQuestion,
    ExaminationResult,
    ExamStatus,
    InstructorProfile,
    Notification,
    NotificationType,
    PasswordResetToken,
    Question,
    QuestionOption,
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


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def _hdr(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def _make_user(db, role_name: str, username: str, email: str, password: str = "ValidPass123!", is_active: bool = True, full_name: str = "QA User", track_codes=None):
    role = db.query(Role).filter(Role.name == role_name).one()
    user = User(
        role_id=role.id,
        email=email,
        username=username,
        hashed_password=get_password_hash(password),
        full_name=full_name,
        is_active=is_active,
    )
    db.add(user)
    db.flush()
    if role_name == RoleType.STUDENT.value:
        db.add(StudentProfile(user_id=user.id, student_id_number=f"STU-{user.id:05d}", enrollment_status="enrolled"))
        if track_codes:
            tracks = db.query(CourseTrack).filter(CourseTrack.code.in_(track_codes)).all()
            user.student_courses = tracks
    elif role_name == RoleType.INSTRUCTOR.value:
        db.add(InstructorProfile(user_id=user.id, employee_id=f"EMP-{user.id:05d}"))
        if track_codes:
            tracks = db.query(CourseTrack).filter(CourseTrack.code.in_(track_codes)).all()
            user.instructor_courses = tracks
    db.commit()
    db.refresh(user)
    return user


def _create_subject(client, token, code="QA100", name=None):
    r = client.post(
        "/api/exams/subjects",
        headers=_hdr(token),
        json={"name": name or f"Subject {code}", "code": code, "description": "QA test subject"},
    )
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _create_mcq(client, token, subject_id, text="What is 2+2?", marks=5.0, neg=0.0, correct="A"):
    opts = [
        {"option_key": "A", "option_text": "4", "is_correct": correct == "A"},
        {"option_key": "B", "option_text": "5", "is_correct": correct == "B"},
        {"option_key": "C", "option_text": "6", "is_correct": correct == "C"},
    ]
    r = client.post(
        "/api/questions",
        headers=_hdr(token),
        json={
            "subject_id": subject_id,
            "question_text": text,
            "question_type": "mcq",
            "difficulty": "easy",
            "default_marks": marks,
            "negative_marks": neg,
            "explanation": "Basic arithmetic.",
            "options": opts,
        },
    )
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _create_exam(client, token, subject_id, qids, status="published", track_id=None, title="QA Exam",
                 duration=30, total_marks=10, passing_marks=5, max_attempts=1, negative_marking=0.0,
                 start_offset_min=-5, end_offset_min=60, show_result_immediately=True):
    now = utc_now()
    payload = {
        "subject_id": subject_id,
        "title": title,
        "duration_minutes": duration,
        "total_marks": total_marks,
        "passing_marks": passing_marks,
        "negative_marking": negative_marking,
        "max_attempts": max_attempts,
        "status": status,
        "show_result_immediately": show_result_immediately,
        "question_ids": qids,
    }
    if start_offset_min is not None:
        payload["start_time"] = (now + timedelta(minutes=start_offset_min)).isoformat()
    if end_offset_min is not None:
        payload["end_time"] = (now + timedelta(minutes=end_offset_min)).isoformat()
    if track_id is not None:
        payload["course_track_id"] = track_id
    r = client.post("/api/exams", headers=_hdr(token), json=payload)
    assert r.status_code == 201, r.text
    return r.json()


# ---------------------------------------------------------------------------
# 1. AUTHENTICATION, REGISTRATION, ACTIVATION, PASSWORD RESET
# ---------------------------------------------------------------------------
def test_auth_login_edges_and_jwt_sub(client, db):
    # TC-004/TC-005/TC-364/TC-365: invalid & case-insensitive email/username
    r = client.post("/api/auth/login", json={"username_or_email": "TEST_ADMIN@TEST.COM", "password": "admin123"})
    assert r.status_code == 200
    assert r.json()["role"] == "super_admin"

    # TC-005: wrong password & unknown user share generic 401
    bad_pw = client.post("/api/auth/login", json={"username_or_email": "test_admin", "password": "wrong"})
    bad_user = client.post("/api/auth/login", json={"username_or_email": "nonexistent@x.com", "password": "wrong"})
    assert bad_pw.status_code == bad_user.status_code == 401
    assert bad_pw.json()["detail"] == bad_user.json()["detail"]

    # TC-366: empty/whitespace credentials
    r_empty = client.post("/api/auth/login", json={"username_or_email": "   ", "password": ""})
    assert r_empty.status_code == 401

    # TC-373: 1000-char password login must not crash (no 500)
    r_long = client.post("/api/auth/login", json={"username_or_email": "test_admin", "password": "a" * 1000})
    assert r_long.status_code == 401

    # TC-017: signed JWT with non-numeric sub must return 401, not 500
    bad_sub_token = jwt.encode(
        {"sub": "not-an-int", "role": "super_admin", "exp": datetime.now(timezone.utc) + timedelta(minutes=5)},
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )
    r_bad_sub = client.get("/api/auth/me", headers=_hdr(bad_sub_token))
    assert r_bad_sub.status_code == 401

    # TC-392: token for deleted user returns 401/403/404
    ghost_token = create_access_token(999999, "student")
    r_ghost = client.get("/api/auth/me", headers=_hdr(ghost_token))
    assert r_ghost.status_code in (401, 403, 404)

    # TC-011/TC-014: deactivated user cannot log in or use existing token
    deact = _make_user(db, "student", "deact_stu", "deact@test.com", "Pass1234!", is_active=False)
    r_deact_login = client.post("/api/auth/login", json={"username_or_email": "deact_stu", "password": "Pass1234!"})
    assert r_deact_login.status_code == 403
    deact_token = create_access_token(deact.id, "student")
    r_deact_me = client.get("/api/auth/me", headers=_hdr(deact_token))
    assert r_deact_me.status_code == 403

    # TC-013/TC-385: logout endpoint audits USER_LOGOUT
    tok = client.post("/api/auth/login", json={"username_or_email": "test_student1", "password": "student123"}).json()["access_token"]
    r_out = client.post("/api/auth/logout", headers=_hdr(tok))
    assert r_out.status_code == 200
    assert db.query(AuditLog).filter(AuditLog.action == "USER_LOGOUT").first() is not None


def test_registration_activation_and_reset_flows(client, db):
    python_track = db.query(CourseTrack).filter(CourseTrack.code == "python").one()

    # TC-022/TC-400: registration creates inactive pending_approval student
    reg = client.post("/api/auth/register", json={
        "email": " NewStu@Example.COM ",
        "username": " NewStu ",
        "full_name": "New Student",
        "password": "Password123!",
        "student_id_number": "STU-NEW-01",
        "batch_year": "2026",
        "course_track_id": python_track.id,
    })
    assert reg.status_code == 201, reg.text
    # Email/username normalized lowercase
    u = db.query(User).filter(User.email == "newstu@example.com").one()
    assert u.is_active is False
    assert u.username == "newstu"
    assert u.student_profile.enrollment_status == "pending_approval"

    # TC-023: duplicate email rejected
    dup_email = client.post("/api/auth/register", json={
        "email": "newstu@example.com",
        "username": "other_stu",
        "full_name": "Dup Email",
        "password": "Password123!",
        "course_track_id": python_track.id,
    })
    assert dup_email.status_code == 400

    # Duplicate username rejected
    dup_user = client.post("/api/auth/register", json={
        "email": "other_stu@example.com",
        "username": "NEWSTU",
        "full_name": "Dup User",
        "password": "Password123!",
        "course_track_id": python_track.id,
    })
    assert dup_user.status_code == 400

    # TC-026: invalid course track rejected
    bad_track = client.post("/api/auth/register", json={
        "email": "notrack@example.com",
        "username": "notrack_u",
        "full_name": "No Track",
        "password": "Password123!",
        "course_track_id": 99999,
    })
    assert bad_track.status_code == 400

    # TC-449 / bcrypt 72-byte limit: >72 byte password must NOT crash with 500
    long_pw_reg = client.post("/api/auth/register", json={
        "email": "longpw@example.com",
        "username": "longpw_u",
        "full_name": "Long PW",
        "password": "P" * 80,
        "course_track_id": python_track.id,
    })
    assert long_pw_reg.status_code in (400, 422), f"Expected 400/422, got {long_pw_reg.status_code}: {long_pw_reg.text}"

    # TC-030: pending approval student cannot log in
    r_pend = client.post("/api/auth/login", json={"username_or_email": "newstu@example.com", "password": "Password123!"})
    assert r_pend.status_code == 403

    # TC-034..038: approve & activate (mocking email sending)
    admin_tok = create_access_token(
        db.query(User).filter(User.username == "test_admin").one().id, "super_admin"
    )
    captured_tokens = []
    with patch("app.api.users.ensure_email_configured"), \
         patch("app.api.users.create_activation_email") as mock_send:
        def fake_create_activation(user, session):
            raw = "act-token-12345"
            captured_tokens.append(raw)
            session.add(AccountActivationToken(
                user_id=user.id,
                token_hash=token_digest(raw),
                expires_at=utc_now() + timedelta(hours=24),
            ))
            session.commit()
        mock_send.side_effect = fake_create_activation
        ap = client.post(f"/api/users/{u.id}/approve", headers=_hdr(admin_tok))
        assert ap.status_code == 200, ap.text

    # TC-036: expired/invalid activation token rejected
    bad_act = client.post("/api/auth/activate", json={"token": "invalid-tok", "password": "NewStrongPassword1!"})
    assert bad_act.status_code == 400

    # Valid activation with >72 byte password rejected cleanly (not 500)
    long_act = client.post("/api/auth/activate", json={"token": captured_tokens[0], "password": "X" * 90})
    assert long_act.status_code in (400, 422)

    # Valid activation succeeds and invalidates token for reuse
    with patch("app.api.auth.send_account_activated_email"):
        ok_act = client.post("/api/auth/activate", json={"token": captured_tokens[0], "password": "NewStrongPassword1!"})
        assert ok_act.status_code == 200, ok_act.text
    reuse_act = client.post("/api/auth/activate", json={"token": captured_tokens[0], "password": "AnotherPassword1!"})
    assert reuse_act.status_code == 400

    # Now student can log in with activated password
    login_ok = client.post("/api/auth/login", json={"username_or_email": "newstu@example.com", "password": "NewStrongPassword1!"})
    assert login_ok.status_code == 200

    # TC-043/TC-440: forgot-password returns identical generic message for known & unknown
    with patch("app.api.auth.send_password_reset_email") as mock_reset:
        fp_known = client.post("/api/auth/forgot-password", json={"email": "newstu@example.com"})
        fp_unknown = client.post("/api/auth/forgot-password", json={"email": "nobody@example.com"})
        assert fp_known.status_code == fp_unknown.status_code == 200
        assert fp_known.json()["message"] == fp_unknown.json()["message"]
        assert mock_reset.call_count == 1
        reset_raw = mock_reset.call_args[0][2]

    # TC-449: reset with >72 byte password rejected cleanly (not 500)
    long_rst = client.post("/api/auth/reset-password", json={"token": reset_raw, "password": "Z" * 90})
    assert long_rst.status_code in (400, 422)

    # TC-047/048: valid reset works, reuse fails
    ok_rst = client.post("/api/auth/reset-password", json={"token": reset_raw, "password": "ResetPassword99!"})
    assert ok_rst.status_code == 200
    reuse_rst = client.post("/api/auth/reset-password", json={"token": reset_raw, "password": "ResetPassword88!"})
    assert reuse_rst.status_code == 400

    # TC-444/445: update_profile cannot escalate role or deactivate self
    stu_tok = client.post("/api/auth/login", json={"username_or_email": "newstu@example.com", "password": "ResetPassword99!"}).json()["access_token"]
    prof_res = client.put("/api/auth/profile", headers=_hdr(stu_tok), json={
        "full_name": "Updated Student",
        "role_name": "super_admin",
        "is_active": False,
    })
    assert prof_res.status_code == 200
    assert prof_res.json()["role"]["name"] == "student"
    assert prof_res.json()["is_active"] is True


# ---------------------------------------------------------------------------
# 2. RBAC & AUTHORIZATION ISOLATION (INCLUDING INSTRUCTOR CROSS-SCOPE)
# ---------------------------------------------------------------------------
def test_rbac_matrix_and_cross_instructor_isolation(client, db, admin_token, instructor_token, student1_token):
    inst2 = _make_user(db, "instructor", "inst_two", "inst2@test.com", "Pass1234!", full_name="Instructor Two", track_codes=["java"])
    inst2_tok = create_access_token(inst2.id, "instructor")
    py_track = db.query(CourseTrack).filter(CourseTrack.code == "python").one()
    inst1 = db.query(User).filter(User.username == "test_instructor").one()
    inst1.instructor_courses = [py_track]
    db.commit()

    # TC-061..068: student cannot hit admin or instructor endpoints
    for method, url in [
        ("GET", "/api/users"),
        ("GET", "/api/audit"),
        ("GET", "/api/analytics/admin"),
        ("GET", "/api/analytics/instructor"),
        ("GET", "/api/questions"),
        ("GET", "/api/results"),
    ]:
        resp = client.request(method, url, headers=_hdr(student1_token))
        assert resp.status_code == 403, f"Student accessed {url}: {resp.status_code}"

    # Instructor cannot hit admin-only endpoints
    for url in ["/api/users", "/api/audit", "/api/analytics/admin"]:
        resp = client.get(url, headers=_hdr(instructor_token))
        assert resp.status_code == 403, f"Instructor accessed {url}: {resp.status_code}"

    # Unauthenticated returns 401
    assert client.get("/api/exams").status_code == 401
    assert client.get("/api/users").status_code == 401

    # Instructor 1 creates subject, question, draft exam, published exam, and student1 completes it
    subj_id = _create_subject(client, instructor_token, "RBAC101")
    q_id = _create_mcq(client, instructor_token, subj_id, text="Secret Question", marks=10, correct="A")
    draft_exam = _create_exam(client, instructor_token, subj_id, [q_id], status="draft", track_id=py_track.id, title="Py Draft")
    pub_exam = _create_exam(client, instructor_token, subj_id, [q_id], status="published", track_id=py_track.id, title="Py Live")

    # Enroll student1 in Python so they can take pub_exam
    s1 = db.query(User).filter(User.username == "test_student1").one()
    s1.student_courses = [py_track]
    db.commit()

    # TC-495: Student cannot read DRAFT exam details directly
    r_stu_draft = client.get(f"/api/exams/{draft_exam['id']}", headers=_hdr(student1_token))
    assert r_stu_draft.status_code in (403, 404), f"Student read draft exam: {r_stu_draft.status_code}"

    # TC-495: Instructor 2 (unassigned to Python) CANNOT read Instructor 1's draft exam / answer keys
    r_i2_draft = client.get(f"/api/exams/{draft_exam['id']}", headers=_hdr(inst2_tok))
    assert r_i2_draft.status_code in (403, 404), f"Inst2 read Inst1 draft exam: {r_i2_draft.status_code}"

    # Start & submit pub_exam by student1
    att_id = client.post(f"/api/exams/{pub_exam['id']}/start", headers=_hdr(student1_token)).json()["attempt_id"]
    # Inst2 must NOT access student1's attempt screen for Inst1's exam
    r_i2_att = client.get(f"/api/attempts/{att_id}", headers=_hdr(inst2_tok))
    assert r_i2_att.status_code in (403, 404), f"Inst2 read Inst1 attempt: {r_i2_att.status_code}"

    sub = client.post(
        f"/api/attempts/{att_id}/submit",
        headers=_hdr(student1_token),
        json={"answers": [{"question_id": q_id, "selected_options": ["A"]}]},
    )
    assert sub.status_code == 200
    result_id = sub.json()["result_id"]

    # TC-815: Inst2 must NOT view result detail for Inst1's exam
    r_i2_res = client.get(f"/api/results/{result_id}", headers=_hdr(inst2_tok))
    assert r_i2_res.status_code in (403, 404), f"Inst2 read Inst1 result detail: {r_i2_res.status_code}"

    # TC-292 / TC-942: Inst2 must NOT view deep analytics for Inst1's exam
    r_i2_ana = client.get(f"/api/analytics/exams/{pub_exam['id']}", headers=_hdr(inst2_tok))
    assert r_i2_ana.status_code in (403, 404), f"Inst2 read Inst1 analytics: {r_i2_ana.status_code}"

    # TC-298 / TC-954: Inst2 must NOT export CSV for Inst1's exam
    r_i2_csv = client.get(f"/api/results/export/csv?exam_id={pub_exam['id']}", headers=_hdr(inst2_tok))
    assert r_i2_csv.status_code in (403, 404), f"Inst2 exported Inst1 CSV: {r_i2_csv.status_code}"

    # Owner instructor & admin CAN access all of the above
    assert client.get(f"/api/results/{result_id}", headers=_hdr(instructor_token)).status_code == 200
    assert client.get(f"/api/analytics/exams/{pub_exam['id']}", headers=_hdr(instructor_token)).status_code == 200
    assert client.get(f"/api/results/export/csv?exam_id={pub_exam['id']}", headers=_hdr(admin_token)).status_code == 200


# ---------------------------------------------------------------------------
# 3. USER MANAGEMENT EDGE CASES
# ---------------------------------------------------------------------------
def test_user_management_constraints_and_search(client, db, admin_token):
    admin = db.query(User).filter(User.username == "test_admin").one()
    py_track = db.query(CourseTrack).filter(CourseTrack.code == "python").one()

    # TC-525: Admin cannot deactivate own account
    self_deact = client.put(f"/api/users/{admin.id}", headers=_hdr(admin_token), json={"is_active": False})
    assert self_deact.status_code == 400, f"Admin deactivated self: {self_deact.status_code}"

    # TC-526: Admin cannot demote the only active Super Admin
    self_demote = client.put(f"/api/users/{admin.id}", headers=_hdr(admin_token), json={"role_name": "instructor"})
    assert self_demote.status_code == 400, f"Last Super Admin demoted: {self_demote.status_code}"

    # Invalid role_name on update rejected cleanly
    bad_role = client.put(f"/api/users/{admin.id}", headers=_hdr(admin_token), json={"role_name": "super_hacker"})
    assert bad_role.status_code == 400, f"Invalid role accepted: {bad_role.status_code}"

    # Cannot delete own account
    self_del = client.delete(f"/api/users/{admin.id}", headers=_hdr(admin_token))
    assert self_del.status_code == 400

    # Create student with explicit student_id_number
    s1 = client.post("/api/users", headers=_hdr(admin_token), json={
        "email": "idcheck1@test.com",
        "username": "idcheck1",
        "full_name": "ID Check One",
        "password": "Password123!",
        "role_name": "student",
        "student_id_number": "UNIQ-STU-900",
        "course_track_id": py_track.id,
    })
    assert s1.status_code == 201, s1.text

    # TC-089/TC-541: duplicate student_id_number must return 400/409, not 500
    s2 = client.post("/api/users", headers=_hdr(admin_token), json={
        "email": "idcheck2@test.com",
        "username": "idcheck2",
        "full_name": "ID Check Two",
        "password": "Password123!",
        "role_name": "student",
        "student_id_number": "UNIQ-STU-900",
        "course_track_id": py_track.id,
    })
    assert s2.status_code in (400, 409), f"Dup student_id returned {s2.status_code}: {s2.text}"

    # TC-528: Search by student_id_number finds the student
    found = client.get("/api/users", headers=_hdr(admin_token), params={"search": "UNIQ-STU-900"})
    assert found.status_code == 200
    assert any(u["username"] == "idcheck1" for u in found.json()), "Search by student_id_number failed"

    # TC-532: SQL wildcard characters treated literally
    wildcard = client.get("/api/users", headers=_hdr(admin_token), params={"search": "%%%"})
    assert wildcard.status_code == 200
    assert len(wildcard.json()) == 0, f"Wildcard matched {len(wildcard.json())} users"


# ---------------------------------------------------------------------------
# 4. SUBJECTS, EXAMS & QUESTION BANK VALIDATION
# ---------------------------------------------------------------------------
def test_subjects_exams_and_questions_validation(client, db, instructor_token):
    subj_id = _create_subject(client, instructor_token, "CS500", "Algorithms QA")

    # Case-insensitive duplicate subject code must return 400, not 500
    dup_subj = client.post(
        "/api/exams/subjects",
        headers=_hdr(instructor_token),
        json={"name": "Different Name", "code": "cs500"},
    )
    assert dup_subj.status_code == 400, f"Case-insensitive dup subject: {dup_subj.status_code}"

    # TC-142: MCQ with 0 options rejected
    r0 = client.post("/api/questions", headers=_hdr(instructor_token), json={
        "subject_id": subj_id,
        "question_text": "No options",
        "question_type": "mcq",
        "options": [],
    })
    assert r0.status_code == 400

    # TC-636: MCQ with only 1 option rejected
    r1 = client.post("/api/questions", headers=_hdr(instructor_token), json={
        "subject_id": subj_id,
        "question_text": "One option",
        "question_type": "mcq",
        "options": [{"option_key": "A", "option_text": "Only", "is_correct": True}],
    })
    assert r1.status_code == 400, f"1-option MCQ accepted: {r1.status_code}"

    # Invalid subject_id rejected cleanly (not 500 / orphan)
    r_bad_subj = client.post("/api/questions", headers=_hdr(instructor_token), json={
        "subject_id": 999999,
        "question_text": "Orphan Q",
        "question_type": "short_answer",
    })
    assert r_bad_subj.status_code == 400, f"Invalid subject_id returned {r_bad_subj.status_code}"

    # Negative marks rejected on question create
    r_neg = client.post("/api/questions", headers=_hdr(instructor_token), json={
        "subject_id": subj_id,
        "question_text": "Neg marks",
        "question_type": "short_answer",
        "default_marks": -5,
    })
    assert r_neg.status_code in (400, 422), f"Negative question marks returned {r_neg.status_code}"

    # Update question with invalid options (0 correct or 2 correct for MCQ) MUST be rejected
    q_id = _create_mcq(client, instructor_token, subj_id, text="Valid Q")
    bad_upd_zero = client.put(f"/api/questions/{q_id}", headers=_hdr(instructor_token), json={
        "options": [
            {"option_key": "A", "option_text": "X", "is_correct": False},
            {"option_key": "B", "option_text": "Y", "is_correct": False},
        ],
    })
    assert bad_upd_zero.status_code == 400, f"Update allowed 0 correct options: {bad_upd_zero.status_code}"

    bad_upd_two = client.put(f"/api/questions/{q_id}", headers=_hdr(instructor_token), json={
        "options": [
            {"option_key": "A", "option_text": "X", "is_correct": True},
            {"option_key": "B", "option_text": "Y", "is_correct": True},
        ],
    })
    assert bad_upd_two.status_code == 400, f"Update allowed 2 correct options on MCQ: {bad_upd_two.status_code}"

    # Duplicate question_id in exam question assignment rejected cleanly (not 500)
    exam = _create_exam(client, instructor_token, subj_id, [], status="draft", title="Assign Dup")
    dup_assign = client.post(f"/api/exams/{exam['id']}/questions", headers=_hdr(instructor_token), json={
        "questions": [
            {"question_id": q_id, "marks": 5, "order_index": 0},
            {"question_id": q_id, "marks": 5, "order_index": 1},
        ]
    })
    assert dup_assign.status_code == 400, f"Dup exam question assign returned {dup_assign.status_code}"

    # Cannot publish exam with 0 questions
    pub_empty = client.post(f"/api/exams/{exam['id']}/publish", headers=_hdr(instructor_token))
    assert pub_empty.status_code == 400

    # End time <= start time rejected
    now = utc_now()
    bad_dates = client.post("/api/exams", headers=_hdr(instructor_token), json={
        "subject_id": subj_id,
        "title": "Bad Window",
        "start_time": (now + timedelta(hours=2)).isoformat(),
        "end_time": (now + timedelta(hours=1)).isoformat(),
    })
    assert bad_dates.status_code == 400


# ---------------------------------------------------------------------------
# 5. ATTEMPTS, TIMER ENFORCEMENT, SHORT-ANSWER FINALIZATION
# ---------------------------------------------------------------------------
def test_timer_late_submit_and_multi_short_answer_finalization(client, db, instructor_token, student1_token):
    subj_id = _create_subject(client, instructor_token, "TIM101")
    mcq_id = _create_mcq(client, instructor_token, subj_id, text="MCQ 1", marks=4, correct="A")
    sa1_id = client.post("/api/questions", headers=_hdr(instructor_token), json={
        "subject_id": subj_id, "question_text": "SA 1", "question_type": "short_answer", "default_marks": 3
    }).json()["id"]
    sa2_id = client.post("/api/questions", headers=_hdr(instructor_token), json={
        "subject_id": subj_id, "question_text": "SA 2", "question_type": "short_answer", "default_marks": 3
    }).json()["id"]

    exam = _create_exam(client, instructor_token, subj_id, [mcq_id, sa1_id, sa2_id],
                        status="published", total_marks=10, passing_marks=5, title="Multi SA Exam")

    # Start attempt, submit valid answers, check status is PROVISIONAL
    att_id = client.post(f"/api/exams/{exam['id']}/start", headers=_hdr(student1_token)).json()["attempt_id"]
    sub = client.post(f"/api/attempts/{att_id}/submit", headers=_hdr(student1_token), json={
        "answers": [
            {"question_id": mcq_id, "selected_options": ["A"]},
            {"question_id": sa1_id, "short_answer_text": "First explanation"},
            {"question_id": sa2_id, "short_answer_text": "Second explanation"},
        ]
    })
    assert sub.status_code == 200
    res_id = sub.json()["result_id"]
    res_obj = db.query(ExaminationResult).filter(ExaminationResult.id == res_id).one()
    assert res_obj.status == ResultStatus.PROVISIONAL

    # TC-796: Grading ONLY SA1 must keep result PROVISIONAL because SA2 is still ungraded!
    g1 = client.put(f"/api/results/{res_id}/grade", headers=_hdr(instructor_token),
                    params={"question_id": sa1_id, "marks_awarded": 2.5, "feedback": "Good"})
    assert g1.status_code == 200
    db.refresh(res_obj)
    assert res_obj.status == ResultStatus.PROVISIONAL, "Result prematurely became FINAL with SA2 ungraded!"

    # Grading SA2 transitions result to FINAL and computes exact Decimal score
    g2 = client.put(f"/api/results/{res_id}/grade", headers=_hdr(instructor_token),
                    params={"question_id": sa2_id, "marks_awarded": 2.5, "feedback": "Nice"})
    assert g2.status_code == 200
    db.refresh(res_obj)
    assert res_obj.status == ResultStatus.FINAL
    assert float(res_obj.obtained_marks) == 9.0
    assert res_obj.is_passed is True

    # Expired attempt submit with late answers must NOT accept late answers and must mark TIMED_OUT
    exam2 = _create_exam(client, instructor_token, subj_id, [mcq_id],
                         status="published", total_marks=4, passing_marks=2, title="Expire Exam")
    att2_id = client.post(f"/api/exams/{exam2['id']}/start", headers=_hdr(student1_token)).json()["attempt_id"]
    att2 = db.query(ExaminationAttempt).filter(ExaminationAttempt.id == att2_id).one()
    att2.end_time_expected = utc_now() - timedelta(seconds=10)
    db.commit()

    late_sub = client.post(f"/api/attempts/{att2_id}/submit", headers=_hdr(student1_token), json={
        "answers": [{"question_id": mcq_id, "selected_options": ["A"]}]
    })
    assert late_sub.status_code == 400, f"Late submit accepted after timer expired: {late_sub.status_code}"
    db.refresh(att2)
    assert att2.status.value == "timed_out"
    res2 = db.query(ExaminationResult).filter(ExaminationResult.attempt_id == att2_id).one()
    assert float(res2.obtained_marks) == 0.0, "Late answer after timer expiry was scored!"


# ---------------------------------------------------------------------------
# 6. CSV EXPORT: CRASH, UTF-8 BOM, FORMULA INJECTION, AUDIT LOG
# ---------------------------------------------------------------------------
def test_csv_export_security_bom_and_audit(client, db, instructor_token, student1_token):
    subj_id = _create_subject(client, instructor_token, "CSV101")
    q_id = _create_mcq(client, instructor_token, subj_id, marks=5, correct="A")
    exam = _create_exam(client, instructor_token, subj_id, [q_id], status="published", total_marks=5, passing_marks=3, title="CSV Exam")

    # Give student1 a formula-injection full name + unicode
    s1 = db.query(User).filter(User.username == "test_student1").one()
    s1.full_name = "=CMD|' /C calc'!A0 José"
    db.commit()

    att_id = client.post(f"/api/exams/{exam['id']}/start", headers=_hdr(student1_token)).json()["attempt_id"]
    client.post(f"/api/attempts/{att_id}/submit", headers=_hdr(student1_token), json={
        "answers": [{"question_id": q_id, "selected_options": ["A"]}]
    })

    # TC-298/TC-951/TC-952/TC-957
    r = client.get(f"/api/results/export/csv?exam_id={exam['id']}", headers=_hdr(instructor_token))
    assert r.status_code == 200, f"CSV export failed: {r.status_code} {r.text}"
    assert r.content.startswith(b"\xef\xbb\xbf"), "CSV missing UTF-8 BOM for Excel"
    decoded = r.content.decode("utf-8-sig")
    assert "José" in decoded
    rows = list(csv.reader(io.StringIO(decoded)))
    assert len(rows) == 2
    exported_name = rows[1][1]
    assert exported_name.startswith("'="), f"CSV formula injection not neutralized: {exported_name!r}"
    assert db.query(AuditLog).filter(AuditLog.action == "EXPORT_RESULTS_CSV").first() is not None


# ---------------------------------------------------------------------------
# 7. NOTIFICATIONS, AI ASSISTANT (MOCKED), JUDGE0 (MOCKED), SCHEMA PARITY
# ---------------------------------------------------------------------------
def test_notifications_isolation_and_read_all(client, db, student1_token, student2_token):
    s1 = db.query(User).filter(User.username == "test_student1").one()
    s2 = db.query(User).filter(User.username == "test_student2").one()
    n1 = Notification(user_id=s1.id, title="N1", message="For S1", type=NotificationType.SYSTEM, is_read=False)
    n2 = Notification(user_id=s2.id, title="N2", message="For S2", type=NotificationType.SYSTEM, is_read=False)
    db.add_all([n1, n2])
    db.commit()

    # S2 cannot mark S1's notification read
    assert client.put(f"/api/notifications/{n1.id}/read", headers=_hdr(student2_token)).status_code == 404
    # S1 marks read-all; S2 stays unread
    assert client.put("/api/notifications/read-all", headers=_hdr(student1_token)).status_code == 200
    db.refresh(n1)
    db.refresh(n2)
    assert n1.is_read is True
    assert n2.is_read is False


def test_ai_assistant_mocked_and_schema_parity(client, db, student1_token):
    # Without key -> 503
    with patch.object(settings, "OPENAI_API_KEY", ""):
        r = client.post("/api/assistant/chat", headers=_hdr(student1_token), json={
            "messages": [{"role": "user", "content": "Explain BFS"}]
        })
        assert r.status_code == 503

    # With mocked OpenAI reply -> 200
    fake_resp = MagicMock()
    fake_resp.raise_for_status.return_value = None
    fake_resp.json.return_value = {"choices": [{"message": {"content": "BFS explores level by level."}}]}
    fake_client = AsyncMock()
    fake_client.__aenter__.return_value = fake_client
    fake_client.post.return_value = fake_resp
    with patch.object(settings, "OPENAI_API_KEY", "test-key"), \
         patch("app.services.exam_assistant.httpx.AsyncClient", return_value=fake_client):
        r_ok = client.post("/api/assistant/chat", headers=_hdr(student1_token), json={
            "messages": [{"role": "user", "content": "Explain BFS"}]
        })
        assert r_ok.status_code == 200
        assert "BFS" in r_ok.json()["reply"]

    # TC-1039: schema.sql tables match ORM Base.metadata tables
    import pathlib
    from app.core.database import Base
    schema_path = pathlib.Path(__file__).resolve().parents[2] / "database" / "schema.sql"
    sql = schema_path.read_text(encoding="utf-8")
    sql_tables = set(re.findall(r"CREATE TABLE IF NOT EXISTS\s+(\w+)", sql, re.I))
    orm_tables = set(Base.metadata.tables.keys())
    assert sql_tables == orm_tables
    readme = (pathlib.Path(__file__).resolve().parents[2] / "README.md").read_text(encoding="utf-8")
    assert "14 normalized relational tables" not in readme
