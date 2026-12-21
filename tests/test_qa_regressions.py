from datetime import datetime, timedelta, timezone
import jwt
from time import perf_counter

from app.core.config import settings
from app.core.security import create_access_token, decode_access_token, get_password_hash, verify_password
from app.models.models import Role, RoleType, User, StudentAnswer


def _create_subject(client, headers, code="QA101"):
    response = client.post(
        "/api/exams/subjects",
        headers=headers,
        json={"name": f"QA Subject {code}", "code": code},
    )
    assert response.status_code == 201
    return response.json()["id"]


def _create_question(client, headers, subject_id, question_type="mcq", text="QA question"):
    options = []
    if question_type == "mcq":
        options = [
            {"option_key": "A", "option_text": "Option A", "is_correct": True},
            {"option_key": "B", "option_text": "Option B", "is_correct": False},
        ]
    response = client.post(
        "/api/questions",
        headers=headers,
        json={
            "subject_id": subject_id,
            "question_text": text,
            "question_type": question_type,
            "default_marks": 5,
            "options": options,
        },
    )
    assert response.status_code == 201
    return response.json()["id"]


def _create_exam(client, headers, subject_id, question_ids, title="QA Exam"):
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    response = client.post(
        "/api/exams",
        headers=headers,
        json={
            "subject_id": subject_id,
            "title": title,
            "duration_minutes": 30,
            "total_marks": 10,
            "passing_marks": 5,
            "status": "published",
            "start_time": (now - timedelta(minutes=1)).isoformat(),
            "end_time": (now + timedelta(hours=1)).isoformat(),
            "question_ids": question_ids,
        },
    )
    assert response.status_code == 201
    return response.json()["id"]


def _start_attempt(client, student_token, exam_id):
    response = client.post(
        f"/api/exams/{exam_id}/start",
        headers={"Authorization": f"Bearer {student_token}"},
    )
    assert response.status_code == 200
    return response.json()["attempt_id"]


def test_answer_api_rejects_questions_and_options_outside_exam(client, db, instructor_token, student1_token):
    instructor_headers = {"Authorization": f"Bearer {instructor_token}"}
    subject_id = _create_subject(client, instructor_headers, "ANS101")
    included_question = _create_question(client, instructor_headers, subject_id, text="Included")
    excluded_question = _create_question(client, instructor_headers, subject_id, text="Excluded")
    exam_id = _create_exam(client, instructor_headers, subject_id, [included_question])
    attempt_id = _start_attempt(client, student1_token, exam_id)
    student_headers = {"Authorization": f"Bearer {student1_token}"}

    unrelated = client.put(
        f"/api/attempts/{attempt_id}/answers",
        headers=student_headers,
        json={"question_id": excluded_question, "selected_options": ["A"]},
    )
    wrong_option = client.put(
        f"/api/attempts/{attempt_id}/answers",
        headers=student_headers,
        json={"question_id": included_question, "selected_options": ["Z"]},
    )
    multiple_options = client.put(
        f"/api/attempts/{attempt_id}/answers",
        headers=student_headers,
        json={"question_id": included_question, "selected_options": ["A", "B"]},
    )
    assert unrelated.status_code == wrong_option.status_code == multiple_options.status_code == 400

    first_save = client.put(
        f"/api/attempts/{attempt_id}/answers",
        headers=student_headers,
        json={"question_id": included_question, "selected_options": ["a"]},
    )
    second_save = client.put(
        f"/api/attempts/{attempt_id}/answers",
        headers=student_headers,
        json={"question_id": included_question, "selected_options": ["A"]},
    )
    assert first_save.status_code == second_save.status_code == 200
    assert "is_correct" not in first_save.json()
    assert db.query(StudentAnswer).filter(
        StudentAnswer.attempt_id == attempt_id,
        StudentAnswer.question_id == included_question,
    ).count() == 1


def test_submit_rejects_invalid_answers_without_completing_attempt(client, instructor_token, student1_token):
    instructor_headers = {"Authorization": f"Bearer {instructor_token}"}
    subject_id = _create_subject(client, instructor_headers, "SUB101")
    question_id = _create_question(client, instructor_headers, subject_id)
    exam_id = _create_exam(client, instructor_headers, subject_id, [question_id])
    attempt_id = _start_attempt(client, student1_token, exam_id)

    response = client.post(
        f"/api/attempts/{attempt_id}/submit",
        headers={"Authorization": f"Bearer {student1_token}"},
        json={"answers": [{"question_id": question_id, "selected_options": ["not-an-option"]}]},
    )
    assert response.status_code == 400
    attempt = client.get(
        f"/api/attempts/{attempt_id}",
        headers={"Authorization": f"Bearer {student1_token}"},
    )
    assert attempt.status_code == 200
    assert attempt.json()["status"] == "in_progress"


def test_answer_api_rejects_wrong_types_and_oversized_text(client, student1_token):
    headers = {"Authorization": f"Bearer {student1_token}"}
    wrong_type = client.put(
        "/api/attempts/1/answers",
        headers=headers,
        json={"question_id": 1, "selected_options": "A"},
    )
    non_string_option = client.put(
        "/api/attempts/1/answers",
        headers=headers,
        json={"question_id": 1, "selected_options": [1]},
    )
    oversized = client.put(
        "/api/attempts/1/answers",
        headers=headers,
        json={"question_id": 1, "short_answer_text": "x" * 1_000_000},
    )
    assert wrong_type.status_code == non_string_option.status_code == oversized.status_code == 422


def _submit_short_answer(client, instructor_token, student_token, suffix):
    instructor_headers = {"Authorization": f"Bearer {instructor_token}"}
    subject_id = _create_subject(client, instructor_headers, f"GRA{suffix}")
    question_id = _create_question(
        client,
        instructor_headers,
        subject_id,
        question_type="short_answer",
        text=f"Explain {suffix}",
    )
    exam_id = _create_exam(client, instructor_headers, subject_id, [question_id], title=f"Grade {suffix}")
    attempt_id = _start_attempt(client, student_token, exam_id)
    student_headers = {"Authorization": f"Bearer {student_token}"}
    saved = client.put(
        f"/api/attempts/{attempt_id}/answers",
        headers=student_headers,
        json={"question_id": question_id, "short_answer_text": "A written response"},
    )
    assert saved.status_code == 200
    submitted = client.post(f"/api/attempts/{attempt_id}/submit", headers=student_headers)
    assert submitted.status_code == 200
    return question_id, submitted.json()["result_id"]


def test_short_answer_grading_enforces_owner_and_mark_range(
    client, db, instructor_token, student1_token
):
    question_id, result_id = _submit_short_answer(
        client, instructor_token, student1_token, "OWN"
    )
    instructor_headers = {"Authorization": f"Bearer {instructor_token}"}
    endpoint = f"/api/results/{result_id}/grade"

    negative = client.put(
        endpoint,
        headers=instructor_headers,
        params={"question_id": question_id, "marks_awarded": -1},
    )
    over_max = client.put(
        endpoint,
        headers=instructor_headers,
        params={"question_id": question_id, "marks_awarded": 6},
    )
    assert negative.status_code == over_max.status_code == 400

    role = db.query(Role).filter(Role.name == RoleType.INSTRUCTOR.value).one()
    other_instructor = User(
        role_id=role.id,
        email="other-instructor@example.com",
        username="other_instructor",
        hashed_password=get_password_hash("AnotherPassword123!"),
        full_name="Other Instructor",
        is_active=True,
    )
    db.add(other_instructor)
    db.commit()
    other_token = create_access_token(other_instructor.id, RoleType.INSTRUCTOR.value)
    other_question, other_result = _submit_short_answer(
        client, other_token, student1_token, "OTHER"
    )
    forbidden = client.put(
        f"/api/results/{other_result}/grade",
        headers=instructor_headers,
        params={"question_id": other_question, "marks_awarded": 2},
    )
    assert forbidden.status_code == 403

    graded = client.put(
        endpoint,
        headers=instructor_headers,
        params={"question_id": question_id, "marks_awarded": 4},
    )
    assert graded.status_code == 200
    assert graded.json()["updated_score"] == 4


def test_invalid_user_role_filter_is_rejected(client, admin_token):
    response = client.get(
        "/api/users",
        headers={"Authorization": f"Bearer {admin_token}"},
        params={"role": "not-a-role"},
    )
    assert response.status_code == 400


def test_login_p95_under_two_seconds_for_twenty_requests(client):
    durations = []
    for _ in range(20):
        started = perf_counter()
        response = client.post(
            "/api/auth/login",
            json={"username_or_email": "test_admin", "password": "admin123"},
        )
        durations.append(perf_counter() - started)
        assert response.status_code == 200

    p95 = sorted(durations)[18]
    assert p95 < 2


def test_exam_rejects_invalid_mark_ranges_on_create_and_update(client, instructor_token):
    headers = {"Authorization": f"Bearer {instructor_token}"}
    subject_id = _create_subject(client, headers, "MRK101")
    invalid_payloads = [
        {"title": "   "},
        {"title": "Zero duration", "duration_minutes": 0},
        {"title": "Negative duration", "duration_minutes": -1},
        {"title": "Negative passing marks", "passing_marks": -1},
    ]
    for fields in invalid_payloads:
        response = client.post(
            "/api/exams",
            headers=headers,
            json={"subject_id": subject_id, "title": "Valid title", **fields},
        )
        assert response.status_code == 422

    invalid_create = client.post(
        "/api/exams",
        headers=headers,
        json={"subject_id": subject_id, "title": "Invalid marks", "total_marks": 10, "passing_marks": 11},
    )
    assert invalid_create.status_code == 422

    exam_id = _create_exam(client, headers, subject_id, [], title="Valid marks")
    invalid_update = client.put(
        f"/api/exams/{exam_id}",
        headers=headers,
        json={"passing_marks": 11},
    )
    assert invalid_update.status_code == 400


def test_api_responses_include_security_headers(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["content-security-policy"] == "frame-ancestors 'none'"
    assert response.headers["referrer-policy"] == "strict-origin-when-cross-origin"


def test_jwt_rejects_unapproved_algorithm_wrong_signature_and_expiry():
    claims = {
        "sub": "1",
        "role": "super_admin",
        "exp": datetime.now(timezone.utc) + timedelta(minutes=5),
    }
    none_algorithm = jwt.encode(claims, key="", algorithm="none")
    wrong_signature = jwt.encode(
        claims,
        key="not-the-secret-key-with-at-least-32-bytes",
        algorithm="HS256",
    )
    expired = jwt.encode(
        {**claims, "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
        key=settings.SECRET_KEY,
        algorithm="HS256",
    )

    assert decode_access_token(none_algorithm) is None
    assert decode_access_token(wrong_signature) is None
    assert decode_access_token(expired) is None


def test_password_hashes_use_independent_bcrypt_salts():
    first = get_password_hash("SamePassword123!")
    second = get_password_hash("SamePassword123!")

    assert first.startswith(("$2a$", "$2b$", "$2y$"))
    assert first != second
    assert verify_password("SamePassword123!", first)
