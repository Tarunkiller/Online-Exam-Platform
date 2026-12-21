def test_valid_login(client):
    res = client.post("/api/auth/login", json={"username_or_email": "test_admin", "password": "admin123"})
    assert res.status_code == 200
    data = res.json()
    assert "access_token" in data
    assert data["role"] == "super_admin"
    assert data["username"] == "test_admin"

def test_invalid_login_wrong_password(client):
    res = client.post("/api/auth/login", json={"username_or_email": "test_admin", "password": "wrongpassword"})
    assert res.status_code == 401
    assert "Invalid credentials" in res.json()["detail"]

def test_invalid_login_user_not_found(client):
    res = client.post("/api/auth/login", json={"username_or_email": "nonexistent_user", "password": "password"})
    assert res.status_code == 401

def test_password_reset_flow(client, db, monkeypatch):
    from urllib.parse import parse_qs, urlparse

    from app.models.models import PasswordResetToken, User
    from app.services import account_email

    sent_emails = []
    monkeypatch.setattr(account_email, "_send_email", lambda *args: sent_emails.append(args))

    requested = client.post(
        "/api/auth/forgot-password",
        json={"email": "test_student1@test.com"},
    )
    assert requested.status_code == 200
    assert "If an active account exists" in requested.json()["message"]
    assert len(sent_emails) == 1

    user = db.query(User).filter(User.email == "test_student1@test.com").one()
    reset_token = db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id,
    ).one()
    assert reset_token.token_hash not in sent_emails[0][2]
    reset_url = next(
        line for line in sent_emails[0][2].splitlines()
        if "/reset-password?token=" in line
    )
    token = parse_qs(urlparse(reset_url).query)["token"][0]

    changed = client.post(
        "/api/auth/reset-password",
        json={"token": token, "password": "NewSecurePassword123!"},
    )
    assert changed.status_code == 200
    assert "updated" in changed.json()["message"]
    assert reset_token.used_at is not None

    old_password = client.post(
        "/api/auth/login",
        json={"username_or_email": "test_student1", "password": "student123"},
    )
    assert old_password.status_code == 401
    new_password = client.post(
        "/api/auth/login",
        json={"username_or_email": "test_student1", "password": "NewSecurePassword123!"},
    )
    assert new_password.status_code == 200

    reused = client.post(
        "/api/auth/reset-password",
        json={"token": token, "password": "AnotherSecurePassword123!"},
    )
    assert reused.status_code == 400

def test_password_reset_request_does_not_disclose_unknown_email(client, monkeypatch):
    from app.services import account_email

    sent_emails = []
    monkeypatch.setattr(account_email, "_send_email", lambda *args: sent_emails.append(args))
    known = client.post(
        "/api/auth/forgot-password",
        json={"email": "test_student1@test.com"},
    )
    unknown = client.post(
        "/api/auth/forgot-password",
        json={"email": "nobody@example.com"},
    )

    assert known.status_code == unknown.status_code == 200
    assert known.json() == unknown.json()
    assert len(sent_emails) == 1

def test_password_reset_rejects_expired_token(client, db):
    from datetime import timedelta

    from app.core.security import utc_now
    from app.models.models import PasswordResetToken, User
    from app.services.account_email import token_digest

    user = db.query(User).filter(User.email == "test_student1@test.com").one()
    db.add(
        PasswordResetToken(
            user_id=user.id,
            token_hash=token_digest("expired-reset-token"),
            expires_at=utc_now() - timedelta(minutes=1),
        )
    )
    db.commit()

    response = client.post(
        "/api/auth/reset-password",
        json={"token": "expired-reset-token", "password": "NewSecurePassword123!"},
    )
    assert response.status_code == 400
    assert "invalid or has expired" in response.json()["detail"]

def test_student_registration_and_duplicate_prevention(client, db, admin_token):
    # First registration
    new_student = {
        "email": "newbie@student.com",
        "username": "newbie_stu",
        "full_name": "Newbie Student",
        "phone_number": "+1234567890",
        "department": "Computer Science",
        "student_id_number": "STU-REG-007",
        "batch_year": "2027",
        "course_track_id": 1,
    }
    res = client.post("/api/auth/register", json=new_student)
    assert res.status_code == 201
    data = res.json()
    assert "pending administrator approval" in data["message"]

    from app.models.models import User

    registered_user = db.query(User).filter(User.email == new_student["email"]).first()
    assert registered_user is not None
    assert registered_user.is_active is False
    assert registered_user.student_profile.enrollment_status == "pending_approval"
    assert [track.code for track in registered_user.student_courses] == ["python"]
    assert registered_user.student_profile.student_id_number == "STU-REG-007"
    assert registered_user.student_profile.department == "Computer Science"
    assert registered_user.student_profile.batch_year == "2027"
    admin_users = client.get(
        "/api/users",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert admin_users.status_code == 200
    admin_student = next(user for user in admin_users.json() if user["id"] == registered_user.id)
    assert admin_student["phone_number"] == "+1234567890"
    assert admin_student["student_profile"]["batch_year"] == "2027"
    assert admin_student["course_track"]["code"] == "python"

    # Duplicate email attempt
    dup_res = client.post("/api/auth/register", json=new_student)
    assert dup_res.status_code == 400
    assert "already exists" in dup_res.json()["detail"]


def test_student_registration_approval_and_email_activation(client, db, admin_token, monkeypatch):
    from urllib.parse import parse_qs, urlparse

    from app.core.config import settings
    from app.models.models import User
    from app.services import account_email

    sent_emails = []
    monkeypatch.setattr(settings, "SMTP_HOST", "smtp.test")
    monkeypatch.setattr(settings, "SMTP_FROM_EMAIL", "noreply@example.com")
    monkeypatch.setattr(account_email, "_send_email", lambda *args: sent_emails.append(args))

    registration = client.post(
        "/api/auth/register",
        json={
            "email": "activate@student.com",
            "username": "activate_student",
            "full_name": "Activate Student",
            "course_track_id": 1,
        },
    )
    assert registration.status_code == 201
    assert "access_token" not in registration.json()

    user = client.post(
        "/api/auth/login",
        json={"username_or_email": "activate@student.com", "password": "anything"},
    )
    assert user.status_code == 401

    student = db.query(User).filter(User.email == "activate@student.com").first()
    assert student is not None
    student_id = student.id
    assert student.is_active is False
    assert student.student_profile.enrollment_status == "pending_approval"
    pending_users = client.get(
        "/api/users?account_status=pending_approval",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert pending_users.status_code == 200
    assert any(item["id"] == student_id for item in pending_users.json())

    approve = client.post(
        f"/api/users/{student_id}/approve",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert approve.status_code == 200
    assert len(sent_emails) == 1
    activation_pending_users = client.get(
        "/api/users?account_status=approved_pending_activation",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert activation_pending_users.status_code == 200
    assert any(item["id"] == student_id for item in activation_pending_users.json())
    activation_url = sent_emails[0][2].split("link:\n", 1)[1].splitlines()[0]
    token = parse_qs(urlparse(activation_url).query)["token"][0]

    activation = client.post(
        "/api/auth/activate",
        json={"token": token, "password": "NewPassword123!"},
    )
    assert activation.status_code == 200
    assert activation.json()["confirmation_email_sent"] is True
    assert len(sent_emails) == 2

    login = client.post(
        "/api/auth/login",
        json={"username_or_email": "activate_student", "password": "NewPassword123!"},
    )
    assert login.status_code == 200

    reused_token = client.post(
        "/api/auth/activate",
        json={"token": token, "password": "AnotherPassword123!"},
    )
    assert reused_token.status_code == 400


def test_student_approval_requires_email_configuration(client, db, admin_token, monkeypatch):
    from app.core.config import settings
    from app.models.models import User

    monkeypatch.setattr(settings, "SMTP_HOST", "")
    monkeypatch.setattr(settings, "SMTP_FROM_EMAIL", "")
    registration = client.post(
        "/api/auth/register",
        json={
            "email": "no-mail@student.com",
            "username": "no_mail_student",
            "full_name": "No Mail Student",
            "course_track_id": 1,
        },
    )
    assert registration.status_code == 201
    student = db.query(User).filter(User.email == "no-mail@student.com").first()
    assert student is not None

    approval = client.post(
        f"/api/users/{student.id}/approve",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert approval.status_code == 503
    assert student.student_profile.enrollment_status == "pending_approval"


def test_gmail_approval_requires_app_password(client, db, admin_token, monkeypatch):
    from app.core.config import settings
    from app.models.models import User

    monkeypatch.setattr(settings, "SMTP_HOST", "smtp.gmail.com")
    monkeypatch.setattr(settings, "SMTP_USERNAME", "admin@gmail.com")
    monkeypatch.setattr(settings, "SMTP_PASSWORD", "")
    monkeypatch.setattr(settings, "SMTP_FROM_EMAIL", "admin@gmail.com")
    registration = client.post(
        "/api/auth/register",
        json={
            "email": "gmail-config@student.com",
            "username": "gmail_config_student",
            "full_name": "Gmail Config Student",
            "course_track_id": 1,
        },
    )
    assert registration.status_code == 201
    student = db.query(User).filter(User.email == "gmail-config@student.com").first()
    assert student is not None

    approval = client.post(
        f"/api/users/{student.id}/approve",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert approval.status_code == 503
    assert "Google App Password" in approval.json()["detail"]
    assert student.student_profile.enrollment_status == "pending_approval"


def test_admin_created_instructor_activation_email_flow(client, db, admin_token, monkeypatch):
    from urllib.parse import parse_qs, urlparse

    from app.core.config import settings
    from app.models.models import AccountActivationToken, User
    from app.services import account_email

    sent_emails = []
    monkeypatch.setattr(settings, "SMTP_HOST", "smtp.test")
    monkeypatch.setattr(settings, "SMTP_FROM_EMAIL", "noreply@example.com")
    monkeypatch.setattr(account_email, "_send_email", lambda *args: sent_emails.append(args))

    created = client.post(
        "/api/users",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "email": "new.instructor@example.com",
            "username": "new_instructor",
            "full_name": "New Instructor",
            "role_name": "instructor",
            "employee_id": "EMP-NEW-1",
            "department": "Computer Science",
            "designation": "Lecturer",
        },
    )
    assert created.status_code == 201
    instructor_id = created.json()["id"]
    instructor = db.query(User).filter(User.id == instructor_id).first()
    assert instructor is not None
    assert instructor.is_active is False
    assert instructor.instructor_profile.employee_id == "EMP-NEW-1"
    assert len(sent_emails) == 1
    assert "instructor account" in sent_emails[0][1].lower()

    pending = client.get(
        "/api/users?account_status=instructor_pending_activation",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert pending.status_code == 200
    instructor_data = next(user for user in pending.json() if user["id"] == instructor_id)
    assert instructor_data["activation_pending"] is True

    resent = client.post(
        f"/api/users/{instructor_id}/resend-activation",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert resent.status_code == 200
    assert len(sent_emails) == 2

    activation = (
        db.query(AccountActivationToken)
        .filter(AccountActivationToken.user_id == instructor_id, AccountActivationToken.used_at.is_(None))
        .first()
    )
    assert activation is not None
    activation_url = sent_emails[-1][2].split("link:\n", 1)[1].splitlines()[0]
    token = parse_qs(urlparse(activation_url).query)["token"][0]
    activated = client.post(
        "/api/auth/activate",
        json={"token": token, "password": "InstructorPassword123!"},
    )
    assert activated.status_code == 200
    assert activated.json()["confirmation_email_sent"] is True
    assert len(sent_emails) == 3
    assert "instructor account is active" in sent_emails[-1][1].lower()

    login = client.post(
        "/api/auth/login",
        json={"username_or_email": "new_instructor", "password": "InstructorPassword123!"},
    )
    assert login.status_code == 200


def test_get_current_user_profile(client, student1_token):
    headers = {"Authorization": f"Bearer {student1_token}"}
    res = client.get("/api/auth/me", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["username"] == "test_student1"
    assert data["role"]["name"] == "student"

def test_unauthorized_access_without_token(client):
    res = client.get("/api/auth/me")
    assert res.status_code == 401
