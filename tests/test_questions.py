from app.core.security import get_password_hash
from app.models.models import InstructorProfile, Role, RoleType, User


def test_create_mcq_question(client, instructor_token):
    headers = {"Authorization": f"Bearer {instructor_token}"}
    
    # First create subject
    subj_res = client.post("/api/exams/subjects", json={
        "name": "Operating Systems",
        "code": "OS201",
        "description": "Kernel and Processes"
    }, headers=headers)
    subj_id = subj_res.json()["id"]

    q_payload = {
        "subject_id": subj_id,
        "question_text": "Which CPU scheduling algorithm gives minimum average waiting time for a given set of processes?",
        "question_type": "mcq",
        "topic": "CPU Scheduling",
        "difficulty": "medium",
        "default_marks": 4.0,
        "negative_marks": 1.0,
        "explanation": "Shortest Job First (SJF) is provably optimal for minimizing average waiting time.",
        "options": [
            {"option_key": "A", "option_text": "First Come First Served (FCFS)", "is_correct": False},
            {"option_key": "B", "option_text": "Shortest Job First (SJF)", "is_correct": True},
            {"option_key": "C", "option_text": "Round Robin (RR)", "is_correct": False},
            {"option_key": "D", "option_text": "Priority Scheduling", "is_correct": False}
        ]
    }
    res = client.post("/api/questions", json=q_payload, headers=headers)
    assert res.status_code == 201
    data = res.json()
    assert len(data["options"]) == 4

def test_invalid_question_no_correct_option(client, instructor_token):
    headers = {"Authorization": f"Bearer {instructor_token}"}
    q_payload = {
        "subject_id": 1,
        "question_text": "Broken Question?",
        "question_type": "mcq",
        "options": [
            {"option_key": "A", "option_text": "Option 1", "is_correct": False},
            {"option_key": "B", "option_text": "Option 2", "is_correct": False}
        ]
    }
    res = client.post("/api/questions", json=q_payload, headers=headers)
    assert res.status_code == 400
    assert "must have at least one correct option" in res.json()["detail"]

def test_mcq_with_multiple_correct_rejected(client, instructor_token):
    headers = {"Authorization": f"Bearer {instructor_token}"}
    q_payload = {
        "subject_id": 1,
        "question_text": "Broken MCQ?",
        "question_type": "mcq",
        "options": [
            {"option_key": "A", "option_text": "Option 1", "is_correct": True},
            {"option_key": "B", "option_text": "Option 2", "is_correct": True}
        ]
    }
    res = client.post("/api/questions", json=q_payload, headers=headers)
    assert res.status_code == 400
    assert "can only have exactly one correct answer" in res.json()["detail"]


def test_instructor_question_banks_are_private(client, db, instructor_token, admin_token):
    instructor_headers = {"Authorization": f"Bearer {instructor_token}"}
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    subject = client.post(
        "/api/exams/subjects",
        json={"name": "Private Question Bank", "code": "PRIVATE101"},
        headers=instructor_headers,
    )
    assert subject.status_code == 201
    subject_id = subject.json()["id"]

    def create_question(headers, text):
        response = client.post(
            "/api/questions",
            headers=headers,
            json={
                "subject_id": subject_id,
                "question_text": text,
                "question_type": "mcq",
                "options": [
                    {"option_key": "A", "option_text": "Correct", "is_correct": True},
                    {"option_key": "B", "option_text": "Incorrect", "is_correct": False},
                ],
            },
        )
        assert response.status_code == 201
        return response.json()

    first_question = create_question(instructor_headers, "First instructor question")
    instructor_role = db.query(Role).filter(Role.name == RoleType.INSTRUCTOR.value).first()
    assert instructor_role is not None
    second_instructor = User(
        role_id=instructor_role.id,
        email="private_bank_instructor@example.com",
        username="private_bank_instructor",
        hashed_password=get_password_hash("instructor123"),
        full_name="Private Bank Instructor",
        is_active=True,
    )
    db.add(second_instructor)
    db.flush()
    db.add(
        InstructorProfile(
            user_id=second_instructor.id,
            employee_id="PRIVATE-FAC-1",
        )
    )
    db.commit()

    second_login = client.post(
        "/api/auth/login",
        json={
            "username_or_email": second_instructor.username,
            "password": "instructor123",
        },
    )
    assert second_login.status_code == 200
    second_headers = {"Authorization": f"Bearer {second_login.json()['access_token']}"}
    second_question = create_question(second_headers, "Second instructor question")

    first_bank = client.get("/api/questions", headers=instructor_headers)
    second_bank = client.get("/api/questions", headers=second_headers)
    assert [question["id"] for question in first_bank.json()] == [first_question["id"]]
    assert [question["id"] for question in second_bank.json()] == [second_question["id"]]
    assert client.get(
        f"/api/questions/{second_question['id']}",
        headers=instructor_headers,
    ).status_code == 404
    assert client.put(
        f"/api/questions/{second_question['id']}",
        headers=instructor_headers,
        json={"question_text": "Edited by a different instructor"},
    ).status_code == 404
    assert client.delete(
        f"/api/questions/{second_question['id']}",
        headers=instructor_headers,
    ).status_code == 404

    cross_bank_exam = client.post(
        "/api/exams",
        headers=instructor_headers,
        json={
            "subject_id": subject_id,
            "title": "Cross-bank exam",
            "question_ids": [second_question["id"]],
        },
    )
    assert cross_bank_exam.status_code == 404

    second_exam = client.post(
        "/api/exams",
        headers=second_headers,
        json={
            "subject_id": subject_id,
            "title": "Second instructor exam",
            "question_ids": [second_question["id"]],
        },
    )
    assert second_exam.status_code == 201
    cross_bank_assignment = client.post(
        f"/api/exams/{second_exam.json()['id']}/questions",
        headers=instructor_headers,
        json={"questions": [{"question_id": first_question["id"], "marks": 1}]},
    )
    assert cross_bank_assignment.status_code == 403

    admin_bank = client.get("/api/questions", headers=admin_headers)
    admin_question_ids = {question["id"] for question in admin_bank.json()}
    assert {first_question["id"], second_question["id"]}.issubset(admin_question_ids)

