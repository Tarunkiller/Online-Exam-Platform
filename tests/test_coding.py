import json
from datetime import datetime, timedelta, timezone

import pytest
from fastapi import HTTPException


def test_coding_question_runs_samples_and_grades_hidden_cases(
    client, instructor_token, student1_token, monkeypatch
):
    instructor_headers = {"Authorization": f"Bearer {instructor_token}"}
    student_headers = {"Authorization": f"Bearer {student1_token}"}
    subject_response = client.post(
        "/api/exams/subjects",
        json={"name": "Coding Test Subject", "code": "CODE101"},
        headers=instructor_headers,
    )
    assert subject_response.status_code == 201
    subject_id = subject_response.json()["id"]

    question_response = client.post(
        "/api/questions",
        json={
            "subject_id": subject_id,
            "question_text": "Read two integers and print their sum.",
            "question_type": "coding",
            "default_marks": 4,
            "coding_config": {
                "languages": ["python", "java"],
                "starter_code": {"python": "print(sum(map(int, input().split())))", "java": "class Main {}"},
                "test_cases": [
                    {"input": "2 3\n", "expected_output": "5\n", "is_sample": True},
                    {"input": "10 15\n", "expected_output": "25\n", "is_sample": False},
                ],
            },
        },
        headers=instructor_headers,
    )
    assert question_response.status_code == 201
    question_id = question_response.json()["id"]

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    exam_response = client.post(
        "/api/exams",
        json={
            "subject_id": subject_id,
            "title": "Coding Assessment",
            "duration_minutes": 20,
            "total_marks": 4,
            "passing_marks": 2,
            "max_attempts": 1,
            "start_time": (now - timedelta(minutes=5)).isoformat(),
            "end_time": (now + timedelta(hours=1)).isoformat(),
            "status": "published",
            "question_ids": [question_id],
        },
        headers=instructor_headers,
    )
    assert exam_response.status_code == 201
    exam_id = exam_response.json()["id"]

    attempt_response = client.post(f"/api/exams/{exam_id}/start", headers=student_headers)
    assert attempt_response.status_code == 200
    attempt_id = attempt_response.json()["attempt_id"]

    screen_response = client.get(f"/api/attempts/{attempt_id}", headers=student_headers)
    assert screen_response.status_code == 200
    question_view = screen_response.json()["questions"][0]
    assert question_view["coding_languages"] == ["python", "java"]
    assert question_view["starter_code"] == {}
    assert "test_cases" not in question_view

    from app.services import code_execution

    submitted_sources = []

    def fake_submit_one(language, source_code, test_case):
        submitted_sources.append((language, source_code))
        return {
            "status": {"id": 3, "description": "Accepted"},
            "stdout": test_case["expected_output"],
        }
    monkeypatch.setattr(code_execution, "_submit_one", fake_submit_one)
    run_response = client.post(
        f"/api/attempts/{attempt_id}/coding/run",
        json={"question_id": question_id, "language": "python", "source_code": "print(1)"},
        headers=student_headers,
    )
    assert run_response.status_code == 200
    assert run_response.json()["passed"] == 1
    assert run_response.json()["total"] == 1

    java_source = (
        "import java.util.Scanner;\n"
        "public class Main { public static void main(String[] args) { "
        "Scanner in = new Scanner(System.in); "
        "System.out.println(in.nextInt() + in.nextInt()); } }"
    )
    java_run_response = client.post(
        f"/api/attempts/{attempt_id}/coding/run",
        json={"question_id": question_id, "language": "java", "source_code": java_source},
        headers=student_headers,
    )
    assert java_run_response.status_code == 200
    assert java_run_response.json()["passed"] == 1
    assert submitted_sources == [
        ("python", "print(1)"),
        ("java", java_source),
    ]

    saved_answer = {
        "language": "python",
        "source_code": "print(sum(map(int, input().split())))",
    }
    save_response = client.put(
        f"/api/attempts/{attempt_id}/answers",
        json={
            "question_id": question_id,
            "selected_options": [],
            "short_answer_text": json.dumps(saved_answer),
        },
        headers=student_headers,
    )
    assert save_response.status_code == 200

    from app.services import evaluation

    graded_cases = []

    def fake_grade_code(language, source_code, cases):
        graded_cases.extend(cases)
        return len(cases), len(cases)

    monkeypatch.setattr(evaluation, "grade_code", fake_grade_code)
    submit_response = client.post(
        f"/api/attempts/{attempt_id}/submit",
        headers=student_headers,
    )
    assert submit_response.status_code == 200
    assert [case["input"] for case in graded_cases] == ["10 15\n"]
    assert submit_response.json()["score"] == 4
    assert submit_response.json()["total_marks"] == 4


def test_coding_question_requires_hidden_test_case(client, instructor_token):
    response = client.post(
        "/api/exams/subjects",
        json={"name": "Visible Tests Only", "code": "VISIBLE101"},
        headers={"Authorization": f"Bearer {instructor_token}"},
    )
    subject_id = response.json()["id"]
    question_response = client.post(
        "/api/questions",
        json={
            "subject_id": subject_id,
            "question_text": "Print the given input.",
            "question_type": "coding",
            "coding_config": {
                "languages": ["python"],
                "starter_code": {"python": ""},
                "test_cases": [{"input": "x", "expected_output": "x", "is_sample": True}],
            },
        },
        headers={"Authorization": f"Bearer {instructor_token}"},
    )
    assert question_response.status_code == 400
    assert "hidden test case" in question_response.json()["detail"]

def test_unanswered_coding_question_submits_without_running_code(
    client, instructor_token, student1_token, monkeypatch
):
    instructor_headers = {"Authorization": f"Bearer {instructor_token}"}
    student_headers = {"Authorization": f"Bearer {student1_token}"}
    subject = client.post(
        "/api/exams/subjects",
        json={"name": "Blank Coding Answer", "code": "BLANK101"},
        headers=instructor_headers,
    )
    question = client.post(
        "/api/questions",
        json={
            "subject_id": subject.json()["id"],
            "question_text": "Write a program that prints the given input.",
            "question_type": "coding",
            "coding_config": {
                "languages": ["python"],
                "starter_code": {"python": ""},
                "test_cases": [{"input": "hello", "expected_output": "hello", "is_sample": False}],
            },
        },
        headers=instructor_headers,
    )
    exam = client.post(
        "/api/exams",
        json={
            "subject_id": subject.json()["id"],
            "title": "Blank Coding Answer Exam",
            "status": "published",
            "question_ids": [question.json()["id"]],
        },
        headers=instructor_headers,
    )
    attempt = client.post(f"/api/exams/{exam.json()['id']}/start", headers=student_headers)

    from app.services import evaluation

    def unexpected_execution(*args):
        raise AssertionError("Code should not run when the student submits an empty answer.")

    monkeypatch.setattr(evaluation, "grade_code", unexpected_execution)
    submitted = client.post(
        f"/api/attempts/{attempt.json()['attempt_id']}/submit",
        headers=student_headers,
    )

    assert submitted.status_code == 200
    assert submitted.json()["score"] == 0


def test_code_execution_requires_judge0_api_key(monkeypatch):
    from app.core.config import settings
    from app.services.code_execution import _submit_one

    monkeypatch.setattr(settings, "JUDGE0_API_KEY", "")
    with pytest.raises(HTTPException) as exc_info:
        _submit_one("python", "print(1)", {"input": "", "expected_output": "1"})
    assert exc_info.value.status_code == 503


def test_code_execution_rejects_openai_key_in_judge0_setting(monkeypatch):
    from app.core.config import settings
    from app.services.code_execution import _submit_one

    monkeypatch.setattr(settings, "JUDGE0_API_KEY", "sk-test-key")
    with pytest.raises(HTTPException) as exc_info:
        _submit_one("python", "print(1)", {"input": "", "expected_output": "1"})

    assert exc_info.value.status_code == 503
    assert "OpenAI-style key" in exc_info.value.detail
    assert "Judge0 CE RapidAPI" in exc_info.value.detail


def test_code_execution_reports_judge0_access_errors(monkeypatch):
    import httpx

    from app.core.config import settings
    from app.services import code_execution

    request = httpx.Request("POST", "https://judge0.example/submissions")
    response = httpx.Response(403, request=request)

    def reject_request(*args, **kwargs):
        raise httpx.HTTPStatusError("Forbidden", request=request, response=response)

    monkeypatch.setattr(settings, "JUDGE0_API_KEY", "test-key")
    monkeypatch.setattr(code_execution.httpx, "post", reject_request)

    with pytest.raises(HTTPException) as exc_info:
        code_execution._submit_one("python", "print(1)", {"input": "", "expected_output": "1"})

    assert exc_info.value.status_code == 502
    assert "HTTP 403" in exc_info.value.detail
    assert "Judge0 API key" in exc_info.value.detail


@pytest.mark.parametrize(
    ("language", "language_id", "source_code"),
    [
        ("python", 71, "print(input())"),
        ("java", 62, "public class Main {}"),
    ],
)
def test_code_execution_uses_selected_judge0_compiler(
    monkeypatch, language, language_id, source_code
):
    from app.core.config import settings
    from app.services import code_execution

    captured = {}

    class FakeResponse:
        def raise_for_status(self):
            pass

        def json(self):
            return {"status": {"id": 3, "description": "Accepted"}}

    def fake_post(url, **kwargs):
        captured["url"] = url
        captured.update(kwargs)
        return FakeResponse()

    monkeypatch.setattr(settings, "JUDGE0_API_KEY", "test-key")
    monkeypatch.setattr(code_execution.httpx, "post", fake_post)
    code_execution._submit_one(
        language,
        source_code,
        {"input": "test input", "expected_output": "test output"},
    )

    assert captured["json"]["language_id"] == language_id
    assert captured["json"]["source_code"] == source_code
    assert captured["json"]["stdin"] == "test input"
    assert captured["json"]["expected_output"] == "test output"
    assert captured["headers"] == {
        "X-RapidAPI-Key": "test-key",
        "X-RapidAPI-Host": settings.JUDGE0_API_HOST,
    }
