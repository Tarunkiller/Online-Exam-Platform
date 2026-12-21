from datetime import datetime, timedelta, timezone

from app.core.security import get_password_hash
from app.models.models import (
    CourseTrack,
    ExamStatus,
    Examination,
    InstructorProfile,
    StudentProfile,
    User,
)


def test_student_only_sees_and_starts_tests_for_enrolled_course(
    client, db, instructor_token, student1_token, student2_token, admin_token
):
    instructor_headers = {"Authorization": f"Bearer {instructor_token}"}
    student_headers = {"Authorization": f"Bearer {student1_token}"}
    matching_student_headers = {"Authorization": f"Bearer {student2_token}"}
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    tracks = client.get("/api/users/course-tracks")
    assert tracks.status_code == 200
    track_ids = {track["code"]: track["id"] for track in tracks.json()}

    student = db.query(User).filter(User.username == "test_student1").first()
    second_student = db.query(User).filter(User.username == "test_student2").first()
    instructor = db.query(User).filter(User.username == "test_instructor").first()
    assert student is not None and second_student is not None and instructor is not None
    python_track = db.query(CourseTrack).filter(CourseTrack.code == "python").first()
    java_track = db.query(CourseTrack).filter(CourseTrack.code == "java").first()
    assert python_track is not None and java_track is not None
    student.student_courses = [python_track]
    second_student.student_courses = [java_track]
    if not second_student.student_profile:
        db.add(
            StudentProfile(
                user_id=second_student.id,
                student_id_number="TRACK-STU-2",
                enrollment_status="enrolled",
            )
        )
    if not instructor.instructor_profile:
        db.add(InstructorProfile(user_id=instructor.id, employee_id="TRACK-FAC-1"))
    instructor.phone_number = "+1-555-0101"
    db.commit()

    assignment = client.put(
        f"/api/users/{instructor.id}/course-tracks",
        headers=admin_headers,
        json={"course_track_ids": [track_ids["java"]]},
    )
    assert assignment.status_code == 200
    assert [track["code"] for track in assignment.json()["assigned_course_tracks"]] == ["java"]

    second_instructor = User(
        role_id=instructor.role_id,
        email="second_track_instructor@test.com",
        username="second_track_instructor",
        hashed_password=get_password_hash("instructor123"),
        full_name="Second Track Instructor",
        is_active=True,
    )
    second_instructor.instructor_courses = [java_track]
    db.add(second_instructor)
    db.flush()
    db.add(InstructorProfile(user_id=second_instructor.id, employee_id="TRACK-FAC-3"))
    db.commit()

    roster = client.get("/api/users/my-students", headers=instructor_headers)
    assert roster.status_code == 200
    assert [student["username"] for student in roster.json()] == ["test_student2"]

    second_instructor_login = client.post(
        "/api/auth/login",
        json={
            "username_or_email": second_instructor.username,
            "password": "instructor123",
        },
    )
    assert second_instructor_login.status_code == 200
    second_instructor_headers = {
        "Authorization": f"Bearer {second_instructor_login.json()['access_token']}"
    }
    second_roster = client.get("/api/users/my-students", headers=second_instructor_headers)
    assert second_roster.status_code == 200
    assert [student["username"] for student in second_roster.json()] == ["test_student2"]

    student_profile = client.get("/api/auth/me", headers=matching_student_headers)
    assert student_profile.status_code == 200
    assert student_profile.json()["course_track"]["code"] == "java"
    assert {
        (faculty["full_name"], faculty["email"], faculty["phone_number"])
        for faculty in student_profile.json()["course_faculty"]
    } == {
        ("Test Instructor", "test_instructor@test.com", "+1-555-0101"),
        ("Second Track Instructor", "second_track_instructor@test.com", None),
    }

    admin_created_student = client.post(
        "/api/users",
        headers=admin_headers,
        json={
            "email": "admin-java-student@test.com",
            "username": "admin_java_student",
            "full_name": "Admin Java Student",
            "phone_number": "+1-555-0199",
            "password": "student123",
            "role_name": "student",
            "student_id_number": "ADMIN-JAVA-1",
            "department": "Software Engineering",
            "batch_year": "2028",
            "course_track_id": track_ids["java"],
        },
    )
    assert admin_created_student.status_code == 201
    assert admin_created_student.json()["course_track"]["code"] == "java"
    assert {
        (faculty["full_name"], faculty["email"], faculty["phone_number"])
        for faculty in admin_created_student.json()["course_faculty"]
    } == {
        ("Test Instructor", "test_instructor@test.com", "+1-555-0101"),
        ("Second Track Instructor", "second_track_instructor@test.com", None),
    }
    admin_student = db.query(User).filter(User.username == "admin_java_student").first()
    assert admin_student is not None
    assert [track.code for track in admin_student.student_courses] == ["java"]
    assert admin_student.phone_number == "+1-555-0199"
    assert admin_student.student_profile.student_id_number == "ADMIN-JAVA-1"
    assert admin_student.student_profile.department == "Software Engineering"
    assert admin_student.student_profile.batch_year == "2028"

    second_roster = client.get("/api/users/my-students", headers=second_instructor_headers)
    assert second_roster.status_code == 200
    assert {student["username"] for student in second_roster.json()} == {
        "test_student2",
        "admin_java_student",
    }

    subject = client.post(
        "/api/exams/subjects",
        json={"name": "Track Assignment Subject", "code": "TRACK101"},
        headers=instructor_headers,
    )
    assert subject.status_code == 201
    other_instructor = User(
        role_id=instructor.role_id,
        email="other_track_instructor@test.com",
        username="other_track_instructor",
        hashed_password=get_password_hash("instructor123"),
        full_name="Other Track Instructor",
        is_active=True,
    )
    db.add(other_instructor)
    db.flush()
    db.add(InstructorProfile(user_id=other_instructor.id, employee_id="TRACK-FAC-2"))
    assigned_draft = Examination(
        subject_id=subject.json()["id"],
        created_by=other_instructor.id,
        title="Assigned Java Draft",
        status=ExamStatus.DRAFT,
        course_tracks=[java_track],
    )
    db.add(assigned_draft)
    db.commit()

    listed_exams = client.get("/api/exams", headers=instructor_headers)
    assert listed_exams.status_code == 200
    assert any(item["id"] == assigned_draft.id for item in listed_exams.json())

    dashboard = client.get("/api/analytics/instructor", headers=instructor_headers)
    assert dashboard.status_code == 200
    assert dashboard.json()["total_assigned_exams"] == 1
    assert dashboard.json()["total_created_exams"] == 0
    assert [item["title"] for item in dashboard.json()["exams_overview"]] == ["Assigned Java Draft"]

    toggle_assigned_exam = client.post(
        f"/api/exams/{assigned_draft.id}/publish",
        headers=instructor_headers,
    )
    assert toggle_assigned_exam.status_code == 403

    question = client.post(
        "/api/questions",
        json={
            "subject_id": subject.json()["id"],
            "question_text": "Select the correct answer.",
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
        headers=instructor_headers,
        json={
            "subject_id": subject.json()["id"],
            "title": "Java Track Exam",
            "duration_minutes": 15,
            "total_marks": 1,
            "passing_marks": 1,
            "max_attempts": 1,
            "start_time": (now - timedelta(minutes=1)).isoformat(),
            "end_time": (now + timedelta(hours=1)).isoformat(),
            "status": "published",
            "question_ids": [question.json()["id"]],
            "course_track_id": track_ids["java"],
        },
    )
    assert exam.status_code == 201

    visible_exams = client.get("/api/exams", headers=student_headers)
    assert visible_exams.status_code == 200
    assert all(item["id"] != exam.json()["id"] for item in visible_exams.json())

    matching_exams = client.get("/api/exams", headers=matching_student_headers)
    assert matching_exams.status_code == 200
    assert any(item["id"] == exam.json()["id"] for item in matching_exams.json())

    start = client.post(f"/api/exams/{exam.json()['id']}/start", headers=student_headers)
    assert start.status_code == 403
    assert "selected course" in start.json()["detail"]

    update = client.put(
        f"/api/exams/{exam.json()['id']}",
        headers=instructor_headers,
        json={"title": "Updated Java Track Exam"},
    )
    assert update.status_code == 200
    assert update.json()["course_track_name"] == "Java"


def test_instructor_cannot_create_exam_for_unassigned_track(client, db, instructor_token):
    instructor_headers = {"Authorization": f"Bearer {instructor_token}"}
    tracks = client.get("/api/users/course-tracks").json()
    python_track = next(track for track in tracks if track["code"] == "python")
    subject = client.post(
        "/api/exams/subjects",
        json={"name": "Unassigned Track Subject", "code": "UNASSIGNED1"},
        headers=instructor_headers,
    )
    assert subject.status_code == 201

    response = client.post(
        "/api/exams",
        headers=instructor_headers,
        json={
            "subject_id": subject.json()["id"],
            "title": "Unauthorized Course Exam",
            "course_track_id": python_track["id"],
        },
    )
    assert response.status_code == 403
