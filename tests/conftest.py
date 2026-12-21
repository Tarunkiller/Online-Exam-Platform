import pytest
import os
import sys

# Add backend directory to sys.path
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.main import app
from app.core.database import Base, get_db
from app.models.models import CourseTrack, Role, RoleType, User
from app.core.security import get_password_hash

# Use in-memory SQLite database for isolated testing
SQLALCHEMY_TEST_DATABASE_URL = "sqlite:///:memory:"

engine_test = create_engine(
    SQLALCHEMY_TEST_DATABASE_URL,
    connect_args={"check_same_thread": False}
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine_test)

@pytest.fixture(scope="session")
def db_session_setup():
    Base.metadata.create_all(bind=engine_test)
    db = TestingSessionLocal()

    # Seed roles
    roles = [
        Role(name=RoleType.SUPER_ADMIN.value, description="Super Admin"),
        Role(name=RoleType.INSTRUCTOR.value, description="Instructor"),
        Role(name=RoleType.STUDENT.value, description="Student"),
    ]
    db.add_all(roles)
    db.add_all([
        CourseTrack(code="python", name="Python"),
        CourseTrack(code="java", name="Java"),
        CourseTrack(code="full_stack", name="Full Stack"),
        CourseTrack(code="sql", name="SQL"),
    ])
    db.commit()

    # Seed base test users
    admin_role = db.query(Role).filter(Role.name == RoleType.SUPER_ADMIN.value).first()
    inst_role = db.query(Role).filter(Role.name == RoleType.INSTRUCTOR.value).first()
    stu_role = db.query(Role).filter(Role.name == RoleType.STUDENT.value).first()

    admin = User(
        role_id=admin_role.id,
        email="test_admin@test.com",
        username="test_admin",
        hashed_password=get_password_hash("admin123"),
        full_name="Test Super Admin",
        is_active=True
    )
    instructor = User(
        role_id=inst_role.id,
        email="test_instructor@test.com",
        username="test_instructor",
        hashed_password=get_password_hash("instructor123"),
        full_name="Test Instructor",
        is_active=True
    )
    student1 = User(
        role_id=stu_role.id,
        email="test_student1@test.com",
        username="test_student1",
        hashed_password=get_password_hash("student123"),
        full_name="Test Student One",
        is_active=True
    )
    student2 = User(
        role_id=stu_role.id,
        email="test_student2@test.com",
        username="test_student2",
        hashed_password=get_password_hash("student123"),
        full_name="Test Student Two",
        is_active=True
    )
    db.add_all([admin, instructor, student1, student2])
    db.commit()
    db.close()

    yield

    Base.metadata.drop_all(bind=engine_test)

@pytest.fixture
def db(db_session_setup):
    connection = engine_test.connect()
    transaction = connection.begin()
    session = TestingSessionLocal(bind=connection)
    try:
        yield session
    finally:
        session.close()
        transaction.rollback()
        connection.close()

@pytest.fixture
def client(db):
    def override_get_db():
        try:
            yield db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()

@pytest.fixture
def admin_token(client):
    res = client.post("/api/auth/login", json={"username_or_email": "test_admin", "password": "admin123"})
    assert res.status_code == 200
    return res.json()["access_token"]

@pytest.fixture
def instructor_token(client):
    res = client.post("/api/auth/login", json={"username_or_email": "test_instructor", "password": "instructor123"})
    assert res.status_code == 200
    return res.json()["access_token"]

@pytest.fixture
def student1_token(client):
    res = client.post("/api/auth/login", json={"username_or_email": "test_student1", "password": "student123"})
    assert res.status_code == 200
    return res.json()["access_token"]

@pytest.fixture
def student2_token(client):
    res = client.post("/api/auth/login", json={"username_or_email": "test_student2", "password": "student123"})
    assert res.status_code == 200
    return res.json()["access_token"]
