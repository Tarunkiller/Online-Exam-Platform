from datetime import datetime, timedelta, timezone


def test_proctoring_warnings_are_logged_and_fourth_submits_exam(
    client, instructor_token, student1_token, student2_token
):
    instructor_headers = {"Authorization": f"Bearer {instructor_token}"}
    student_headers = {"Authorization": f"Bearer {student1_token}"}
    other_student_headers = {"Authorization": f"Bearer {student2_token}"}

    subject = client.post(
        "/api/exams/subjects",
        json={"name": "Proctoring Test Subject", "code": "PROC101"},
        headers=instructor_headers,
    )
    assert subject.status_code == 201
    subject_id = subject.json()["id"]

    question = client.post(
        "/api/questions",
        json={
            "subject_id": subject_id,
            "question_text": "Choose the correct answer.",
            "question_type": "mcq",
            "options": [
                {"option_key": "A", "option_text": "Correct", "is_correct": True},
                {"option_key": "B", "option_text": "Incorrect", "is_correct": False},
            ],
        },
        headers=instructor_headers,
    )
    assert question.status_code == 201

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    exam = client.post(
        "/api/exams",
        json={
            "subject_id": subject_id,
            "title": "Proctoring Test",
            "duration_minutes": 20,
            "total_marks": 1,
            "passing_marks": 1,
            "max_attempts": 1,
            "start_time": (now - timedelta(minutes=1)).isoformat(),
            "end_time": (now + timedelta(hours=1)).isoformat(),
            "status": "published",
            "question_ids": [question.json()["id"]],
        },
        headers=instructor_headers,
    )
    assert exam.status_code == 201

    attempt = client.post(
        f"/api/exams/{exam.json()['id']}/start",
        headers=student_headers,
    )
    assert attempt.status_code == 200
    attempt_id = attempt.json()["attempt_id"]

    unauthorized = client.post(
        f"/api/attempts/{attempt_id}/proctoring-events",
        json={"event_type": "tab_hidden"},
        headers=other_student_headers,
    )
    assert unauthorized.status_code == 403

    camera_event = client.post(
        f"/api/attempts/{attempt_id}/proctoring-events",
        json={"event_type": "camera_unavailable"},
        headers=student_headers,
    )
    assert camera_event.status_code == 200
    assert camera_event.json()["warning_count"] == 0

    for warning_number in range(1, 5):
        response = client.post(
            f"/api/attempts/{attempt_id}/proctoring-events",
            json={"event_type": "tab_hidden"},
            headers=student_headers,
        )
        assert response.status_code == 200
        assert response.json()["warning_count"] == warning_number
        assert response.json()["auto_submitted"] is (warning_number == 4)

    assert response.json()["result_id"] is not None
    attempt_screen = client.get(
        f"/api/attempts/{attempt_id}",
        headers=student_headers,
    )
    assert attempt_screen.status_code == 200
    assert attempt_screen.json()["proctoring_warning_count"] == 4
    assert attempt_screen.json()["status"] == "completed"
