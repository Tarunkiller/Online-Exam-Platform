from datetime import datetime, timedelta, timezone

def test_subject_and_exam_creation(client, instructor_token):
    headers = {"Authorization": f"Bearer {instructor_token}"}

    # 1. Create subject
    subj_res = client.post("/api/exams/subjects", json={
        "name": "Machine Learning",
        "code": "ML101",
        "description": "Foundations of Statistical Learning"
    }, headers=headers)
    assert subj_res.status_code == 201
    subj_id = subj_res.json()["id"]

    # 2. Create exam
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    exam_payload = {
        "subject_id": subj_id,
        "title": "Machine Learning Midterm",
        "description": "Covers regression, classification, and trees.",
        "duration_minutes": 30,
        "total_marks": 50.0,
        "passing_marks": 25.0,
        "negative_marking": 0.5,
        "max_attempts": 1,
        "start_time": (now - timedelta(hours=1)).isoformat(),
        "end_time": (now + timedelta(days=5)).isoformat(),
        "status": "published"
    }
    exam_res = client.post("/api/exams", json=exam_payload, headers=headers)
    assert exam_res.status_code == 201
    assert exam_res.json()["title"] == "Machine Learning Midterm"

def test_invalid_exam_dates(client, instructor_token):
    headers = {"Authorization": f"Bearer {instructor_token}"}
    now = datetime.now(timezone.utc).replace(tzinfo=None)

    # End time before start time
    exam_payload = {
        "subject_id": 1,
        "title": "Faulty Exam",
        "duration_minutes": 30,
        "total_marks": 50.0,
        "passing_marks": 25.0,
        "start_time": (now + timedelta(days=5)).isoformat(),
        "end_time": (now + timedelta(days=2)).isoformat(),
        "status": "draft"
    }
    res = client.post("/api/exams", json=exam_payload, headers=headers)
    assert res.status_code == 400
    assert "End time must be later than start time" in res.json()["detail"]

def test_student_cannot_create_exam(client, student1_token):
    headers = {"Authorization": f"Bearer {student1_token}"}
    res = client.post("/api/exams", json={"title": "Hack Exam", "subject_id": 1}, headers=headers)
    assert res.status_code == 403

