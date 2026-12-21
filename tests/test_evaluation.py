from datetime import datetime, timedelta, timezone

def test_full_exam_lifecycle_and_evaluation(client, instructor_token, student1_token, student2_token):
    inst_headers = {"Authorization": f"Bearer {instructor_token}"}
    stu1_headers = {"Authorization": f"Bearer {student1_token}"}
    stu2_headers = {"Authorization": f"Bearer {student2_token}"}

    # 1. Instructor creates subject, questions, and published exam
    subj_res = client.post("/api/exams/subjects", json={"name": "Networking", "code": "NET101"}, headers=inst_headers)
    subj_id = subj_res.json()["id"]

    # Q1: MCQ (5 marks, -1 neg)
    q1_res = client.post("/api/questions", json={
        "subject_id": subj_id,
        "question_text": "Which OSI layer is responsible for routing packets across networks?",
        "question_type": "mcq",
        "default_marks": 5.0,
        "negative_marks": 1.0,
        "explanation": "Network Layer (Layer 3) handles routing via IP.",
        "options": [
            {"option_key": "A", "option_text": "Transport Layer", "is_correct": False},
            {"option_key": "B", "option_text": "Network Layer", "is_correct": True},
            {"option_key": "C", "option_text": "Data Link Layer", "is_correct": False}
        ]
    }, headers=inst_headers)
    q1_id = q1_res.json()["id"]

    # Q2: MCQ (5 marks, -1 neg)
    q2_res = client.post("/api/questions", json={
        "subject_id": subj_id,
        "question_text": "What is the standard port for HTTPS?",
        "question_type": "mcq",
        "default_marks": 5.0,
        "negative_marks": 1.0,
        "explanation": "HTTPS runs on port 443.",
        "options": [
            {"option_key": "A", "option_text": "80", "is_correct": False},
            {"option_key": "B", "option_text": "8080", "is_correct": False},
            {"option_key": "C", "option_text": "443", "is_correct": True}
        ]
    }, headers=inst_headers)
    q2_id = q2_res.json()["id"]

    # Create published Exam
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    exam_res = client.post("/api/exams", json={
        "subject_id": subj_id,
        "title": "Computer Networks Quiz",
        "duration_minutes": 15,
        "total_marks": 10.0,
        "passing_marks": 5.0,
        "negative_marking": 1.0,
        "max_attempts": 1,
        "start_time": (now - timedelta(minutes=5)).isoformat(),
        "end_time": (now + timedelta(hours=2)).isoformat(),
        "status": "published",
        "question_ids": [q1_id, q2_id]
    }, headers=inst_headers)
    exam_id = exam_res.json()["id"]

    # 2. Student 1 starts exam
    start_res = client.post(f"/api/exams/{exam_id}/start", headers=stu1_headers)
    assert start_res.status_code == 200
    attempt_id = start_res.json()["attempt_id"]

    # 3. Student fetches attempt screen
    screen_res = client.get(f"/api/attempts/{attempt_id}", headers=stu1_headers)
    assert screen_res.status_code == 200
    screen_data = screen_res.json()
    assert screen_data["remaining_seconds"] > 0
    assert len(screen_data["questions"]) == 2

    # SECURITY CHECK: Verify answer keys and explanations are NEVER exposed during exam!
    for q in screen_data["questions"]:
        assert "explanation" not in q or q.get("explanation") is None
        for opt in q["options"]:
            assert "is_correct" not in opt

    # 4. Student 1 saves answers:
    # Q1: B (Correct -> +5 marks)
    save_q1 = client.put(f"/api/attempts/{attempt_id}/answers", json={
        "question_id": q1_id,
        "selected_options": ["B"]
    }, headers=stu1_headers)
    assert save_q1.status_code == 200

    # Q2: A (Incorrect -> -1 neg mark)
    save_q2 = client.put(f"/api/attempts/{attempt_id}/answers", json={
        "question_id": q2_id,
        "selected_options": ["A"]
    }, headers=stu1_headers)
    assert save_q2.status_code == 200

    # 5. Student 1 submits attempt
    sub_res = client.post(f"/api/attempts/{attempt_id}/submit", headers=stu1_headers)
    assert sub_res.status_code == 200
    sub_data = sub_res.json()
    assert sub_data["score"] == 4.0 # 5 - 1 = 4.0
    assert sub_data["total_marks"] == 10.0
    assert sub_data["percentage"] == 40.0
    assert sub_data["is_passed"] == False # Passing marks is 5.0
    result_id = sub_data["result_id"]

    # 6. Verify attempt lock: Student cannot modify submitted attempt
    tamper_res = client.put(f"/api/attempts/{attempt_id}/answers", json={
        "question_id": q2_id,
        "selected_options": ["C"]
    }, headers=stu1_headers)
    assert tamper_res.status_code == 400

    # 7. Student 1 views their scorecard
    result_res = client.get(f"/api/results/{result_id}", headers=stu1_headers)
    assert result_res.status_code == 200
    res_data = result_res.json()
    assert res_data["obtained_marks"] == 4.0
    assert len(res_data["questions_review"]) == 2
    # In review screen, correct answers and explanations ARE displayed
    assert res_data["questions_review"][0]["correct_options"] == ["B"]
    assert res_data["questions_review"][0]["explanation"] is not None

    # 8. SECURITY CHECK: Student 2 cannot access Student 1's result
    unauthorized_res = client.get(f"/api/results/{result_id}", headers=stu2_headers)
    assert unauthorized_res.status_code == 403

