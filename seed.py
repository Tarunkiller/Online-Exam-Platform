import sys
import os
from datetime import datetime, timedelta, timezone


def utc_now():
    return datetime.now(timezone.utc).replace(tzinfo=None)

# Add backend directory to sys.path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.core.database import SessionLocal, Base, engine
from app.core.security import get_password_hash
from app.models.models import (
    Role, RoleType, User, StudentProfile, InstructorProfile, Subject,
    Examination, Question, QuestionOption, ExaminationQuestion,
    ExaminationAttempt, StudentAnswer, ExaminationResult,
    ExamStatus, QuestionType, DifficultyLevel, AttemptStatus, ResultStatus,
    Notification, NotificationType, AuditLog
)

def seed():
    print("Creating tables in database...")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        # Check if already seeded
        admin_user = db.query(User).filter(User.email == "admin@examportal.com").first()
        if admin_user:
            print("Database already contains seed data. Skipping.")
            return

        print("Seeding Roles...")
        roles_data = [
            (RoleType.SUPER_ADMIN.value, "Super Administrator with full platform governance"),
            (RoleType.INSTRUCTOR.value, "Examination Manager / Instructor"),
            (RoleType.STUDENT.value, "Student Examinee / Candidate")
        ]
        role_map = {}
        for name, desc in roles_data:
            role = db.query(Role).filter(Role.name == name).first()
            if not role:
                role = Role(name=name, description=desc)
                db.add(role)
                db.flush()
            role_map[name] = role

        print("Seeding Users...")
        # 1. Super Admin
        admin = User(
            role_id=role_map[RoleType.SUPER_ADMIN.value].id,
            email="admin@examportal.com",
            username="admin",
            hashed_password=get_password_hash("admin123"),
            full_name="Dr. Eleanor Vance (Super Admin)",
            phone_number="+1-555-0100",
            is_active=True
        )
        db.add(admin)
        db.flush()

        # 2. Instructors
        instructor1 = User(
            role_id=role_map[RoleType.INSTRUCTOR.value].id,
            email="instructor@examportal.com",
            username="instructor",
            hashed_password=get_password_hash("instructor123"),
            full_name="Prof. Alan Turing",
            phone_number="+1-555-0101",
            is_active=True
        )
        db.add(instructor1)
        db.flush()
        db.add(InstructorProfile(
            user_id=instructor1.id,
            employee_id="FAC-001",
            department="Computer Science",
            designation="Senior Professor",
            biography="Specialist in Algorithms, Computational Theory, and Database Architectures."
        ))

        instructor2 = User(
            role_id=role_map[RoleType.INSTRUCTOR.value].id,
            email="ada.lovelace@examportal.com",
            username="ada_lovelace",
            hashed_password=get_password_hash("instructor123"),
            full_name="Prof. Ada Lovelace",
            phone_number="+1-555-0102",
            is_active=True
        )
        db.add(instructor2)
        db.flush()
        db.add(InstructorProfile(
            user_id=instructor2.id,
            employee_id="FAC-002",
            department="Software Engineering",
            designation="Associate Professor",
            biography="Expert in Full-Stack Web Protocols, Reactive Architectures, and Security."
        ))

        # 3. Students
        student1 = User(
            role_id=role_map[RoleType.STUDENT.value].id,
            email="student@examportal.com",
            username="student",
            hashed_password=get_password_hash("student123"),
            full_name="Alex Mercer (Active Candidate)",
            phone_number="+1-555-0201",
            is_active=True
        )
        db.add(student1)
        db.flush()
        db.add(StudentProfile(
            user_id=student1.id,
            student_id_number="STU-2026-001",
            department="Computer Science",
            batch_year="2026"
        ))

        student2 = User(
            role_id=role_map[RoleType.STUDENT.value].id,
            email="maria@examportal.com",
            username="maria_g",
            hashed_password=get_password_hash("student123"),
            full_name="Maria Gonzalez",
            phone_number="+1-555-0202",
            is_active=True
        )
        db.add(student2)
        db.flush()
        db.add(StudentProfile(
            user_id=student2.id,
            student_id_number="STU-2026-002",
            department="Data Science",
            batch_year="2026"
        ))

        student3 = User(
            role_id=role_map[RoleType.STUDENT.value].id,
            email="david@examportal.com",
            username="david_k",
            hashed_password=get_password_hash("student123"),
            full_name="David Kim",
            phone_number="+1-555-0203",
            is_active=True
        )
        db.add(student3)
        db.flush()
        db.add(StudentProfile(
            user_id=student3.id,
            student_id_number="STU-2026-003",
            department="Computer Science",
            batch_year="2025"
        ))

        print("Seeding Subjects...")
        subj_cs = Subject(name="Computer Science & Data Structures", code="CS101", description="Core algorithmic logic, memory models, and complexity.")
        subj_db = Subject(name="Relational Database Systems", code="DB201", description="SQL relational algebra, indexing, ACID transactions, and normalization.")
        subj_web = Subject(name="Web Architecture & Distributed APIs", code="WEB301", description="REST APIs, HTTP/3, authentication protocols, and web security.")
        db.add_all([subj_cs, subj_db, subj_web])
        db.flush()

        print("Seeding Question Bank...")
        # Questions for CS
        q1 = Question(
            subject_id=subj_cs.id,
            created_by=instructor1.id,
            question_text="What is the average time complexity for searching an element in a balanced Binary Search Tree (BST) with N nodes?",
            question_type=QuestionType.MCQ,
            topic="Binary Trees",
            difficulty=DifficultyLevel.EASY,
            default_marks=5.00,
            negative_marks=1.00,
            explanation="In a balanced binary search tree, the height is O(log N), so search operations require O(log N) time on average."
        )
        db.add(q1)
        db.flush()
        db.add_all([
            QuestionOption(question_id=q1.id, option_key="A", option_text="O(1)", is_correct=False),
            QuestionOption(question_id=q1.id, option_key="B", option_text="O(log N)", is_correct=True),
            QuestionOption(question_id=q1.id, option_key="C", option_text="O(N)", is_correct=False),
            QuestionOption(question_id=q1.id, option_key="D", option_text="O(N log N)", is_correct=False),
        ])

        q2 = Question(
            subject_id=subj_cs.id,
            created_by=instructor1.id,
            question_text="Which of the following sorting algorithms exhibit guaranteed O(N log N) worst-case time complexity? (Select all that apply)",
            question_type=QuestionType.MULTIPLE_SELECT,
            topic="Sorting Algorithms",
            difficulty=DifficultyLevel.MEDIUM,
            default_marks=6.00,
            negative_marks=1.50,
            explanation="Merge Sort and Heap Sort are guaranteed O(N log N) in all cases. Quick Sort has a worst-case of O(N^2) if unrandomized."
        )
        db.add(q2)
        db.flush()
        db.add_all([
            QuestionOption(question_id=q2.id, option_key="A", option_text="Merge Sort", is_correct=True),
            QuestionOption(question_id=q2.id, option_key="B", option_text="Heap Sort", is_correct=True),
            QuestionOption(question_id=q2.id, option_key="C", option_text="Quick Sort", is_correct=False),
            QuestionOption(question_id=q2.id, option_key="D", option_text="Bubble Sort", is_correct=False),
        ])

        q3 = Question(
            subject_id=subj_cs.id,
            created_by=instructor1.id,
            question_text="A hash collision in an open-addressing hash table can be resolved using quadratic probing.",
            question_type=QuestionType.TRUE_FALSE,
            topic="Hashing",
            difficulty=DifficultyLevel.EASY,
            default_marks=4.00,
            negative_marks=1.00,
            explanation="True: Quadratic probing is an open-addressing method that checks intervals based on a quadratic polynomial."
        )
        db.add(q3)
        db.flush()
        db.add_all([
            QuestionOption(question_id=q3.id, option_key="A", option_text="True", is_correct=True),
            QuestionOption(question_id=q3.id, option_key="B", option_text="False", is_correct=False),
        ])

        q4 = Question(
            subject_id=subj_cs.id,
            created_by=instructor1.id,
            question_text="Explain briefly how a circular queue differs from a linear array queue when handling enqueue and dequeue operations.",
            question_type=QuestionType.SHORT_ANSWER,
            topic="Queues",
            difficulty=DifficultyLevel.MEDIUM,
            default_marks=5.00,
            negative_marks=0.00,
            explanation="A circular queue reuses vacated array positions by wrapping front/rear pointers using modulo arithmetic ((rear + 1) % capacity), preventing false queue full errors."
        )
        db.add(q4)
        db.flush()

        # Questions for DB
        q5 = Question(
            subject_id=subj_db.id,
            created_by=instructor1.id,
            question_text="Which SQL clause is used to filter records after aggregate groupings have been computed?",
            question_type=QuestionType.MCQ,
            topic="SQL Aggregation",
            difficulty=DifficultyLevel.EASY,
            default_marks=5.00,
            negative_marks=1.00,
            explanation="HAVING filters groups post-aggregation, while WHERE filters rows prior to grouping."
        )
        db.add(q5)
        db.flush()
        db.add_all([
            QuestionOption(question_id=q5.id, option_key="A", option_text="WHERE", is_correct=False),
            QuestionOption(question_id=q5.id, option_key="B", option_text="HAVING", is_correct=True),
            QuestionOption(question_id=q5.id, option_key="C", option_text="GROUP BY", is_correct=False),
            QuestionOption(question_id=q5.id, option_key="D", option_text="ORDER BY", is_correct=False),
        ])

        q6 = Question(
            subject_id=subj_db.id,
            created_by=instructor1.id,
            question_text="What does the 'I' represent in the ACID transactional guarantees?",
            question_type=QuestionType.MCQ,
            topic="Transactions",
            difficulty=DifficultyLevel.EASY,
            default_marks=5.00,
            negative_marks=1.00,
            explanation="ACID stands for Atomicity, Consistency, Isolation, and Durability."
        )
        db.add(q6)
        db.flush()
        db.add_all([
            QuestionOption(question_id=q6.id, option_key="A", option_text="Integrity", is_correct=False),
            QuestionOption(question_id=q6.id, option_key="B", option_text="Isolation", is_correct=True),
            QuestionOption(question_id=q6.id, option_key="C", option_text="Immutability", is_correct=False),
            QuestionOption(question_id=q6.id, option_key="D", option_text="Indexation", is_correct=False),
        ])

        q7 = Question(
            subject_id=subj_web.id,
            created_by=instructor2.id,
            question_text="Which HTTP status code confirms that a new resource has been successfully created on the server?",
            question_type=QuestionType.MCQ,
            topic="HTTP Protocols",
            difficulty=DifficultyLevel.EASY,
            default_marks=5.00,
            negative_marks=0.50,
            explanation="HTTP 201 Created indicates the request succeeded and resulted in one or more new resources being created."
        )
        db.add(q7)
        db.flush()
        db.add_all([
            QuestionOption(question_id=q7.id, option_key="A", option_text="200 OK", is_correct=False),
            QuestionOption(question_id=q7.id, option_key="B", option_text="201 Created", is_correct=True),
            QuestionOption(question_id=q7.id, option_key="C", option_text="204 No Content", is_correct=False),
            QuestionOption(question_id=q7.id, option_key="D", option_text="301 Moved Permanently", is_correct=False),
        ])

        print("Seeding Examinations...")
        # Exam 1: Data Structures Certification
        exam1 = Examination(
            subject_id=subj_cs.id,
            created_by=instructor1.id,
            title="Data Structures & Algorithmic Complexity Benchmark",
            description="Official assessment testing knowledge of tree structures, asymptotic analysis, hashing, and queue architectures.",
            instructions="1. Read all questions carefully.\n2. Negative marks are applied for incorrect MCQ responses.\n3. Timer begins immediately upon clicking 'Start Examination'.\n4. Answers are auto-saved in real-time.",
            duration_minutes=20,
            total_marks=20.00,
            passing_marks=12.00,
            negative_marking=1.00,
            max_attempts=2,
            start_time=utc_now() - timedelta(days=1),
            end_time=utc_now() + timedelta(days=30),
            status=ExamStatus.PUBLISHED,
            shuffle_questions=True,
            shuffle_options=True,
            show_result_immediately=True
        )
        db.add(exam1)
        db.flush()

        # Link questions to Exam 1
        db.add_all([
            ExaminationQuestion(examination_id=exam1.id, question_id=q1.id, order_index=0, marks=5.00),
            ExaminationQuestion(examination_id=exam1.id, question_id=q2.id, order_index=1, marks=6.00),
            ExaminationQuestion(examination_id=exam1.id, question_id=q3.id, order_index=2, marks=4.00),
            ExaminationQuestion(examination_id=exam1.id, question_id=q4.id, order_index=3, marks=5.00),
        ])

        # Exam 2: Database Systems Mastery
        exam2 = Examination(
            subject_id=subj_db.id,
            created_by=instructor1.id,
            title="Relational Databases & SQL Query Engine Assessment",
            description="Covers relational database normalization, ACID concurrency, indexing tradeoffs, and complex SQL joins.",
            instructions="Standard examination rules apply. No external references allowed.",
            duration_minutes=15,
            total_marks=10.00,
            passing_marks=6.00,
            negative_marking=1.00,
            max_attempts=1,
            start_time=utc_now() - timedelta(hours=5),
            end_time=utc_now() + timedelta(days=15),
            status=ExamStatus.PUBLISHED,
            shuffle_questions=False,
            shuffle_options=True,
            show_result_immediately=True
        )
        db.add(exam2)
        db.flush()

        db.add_all([
            ExaminationQuestion(examination_id=exam2.id, question_id=q5.id, order_index=0, marks=5.00),
            ExaminationQuestion(examination_id=exam2.id, question_id=q6.id, order_index=1, marks=5.00),
        ])

        # Exam 3: Web Architecture
        exam3 = Examination(
            subject_id=subj_web.id,
            created_by=instructor2.id,
            title="Full-Stack Web Protocols & Distributed REST APIs",
            description="Tests understanding of HTTP specifications, security headers, CORS, and stateless authentication.",
            instructions="Answer all questions before the timer elapses.",
            duration_minutes=10,
            total_marks=5.00,
            passing_marks=3.00,
            negative_marking=0.50,
            max_attempts=3,
            start_time=utc_now() - timedelta(days=2),
            end_time=utc_now() + timedelta(days=20),
            status=ExamStatus.PUBLISHED,
            shuffle_questions=True,
            shuffle_options=False,
            show_result_immediately=True
        )
        db.add(exam3)
        db.flush()
        db.add(ExaminationQuestion(examination_id=exam3.id, question_id=q7.id, order_index=0, marks=5.00))

        print("Seeding Past Completed Attempts and Results...")
        # Maria Gonzalez attempt on Exam 1
        att_maria = ExaminationAttempt(
            examination_id=exam1.id,
            user_id=student2.id,
            attempt_number=1,
            start_time=utc_now() - timedelta(days=1, hours=3),
            end_time_expected=utc_now() - timedelta(days=1, hours=2, minutes=40),
            submit_time=utc_now() - timedelta(days=1, hours=2, minutes=48),
            status=AttemptStatus.COMPLETED,
            time_taken_seconds=720
        )
        db.add(att_maria)
        db.flush()

        # Answers for Maria: Q1 (B - Correct), Q2 (["A", "B"] - Correct), Q3 (A - Correct), Q4 (Short answer)
        db.add_all([
            StudentAnswer(attempt_id=att_maria.id, question_id=q1.id, selected_options=["B"], is_correct=True, marks_awarded=5.00),
            StudentAnswer(attempt_id=att_maria.id, question_id=q2.id, selected_options=["A", "B"], is_correct=True, marks_awarded=6.00),
            StudentAnswer(attempt_id=att_maria.id, question_id=q3.id, selected_options=["A"], is_correct=True, marks_awarded=4.00),
            StudentAnswer(
                attempt_id=att_maria.id,
                question_id=q4.id,
                short_answer_text="Circular queues wrap around using the modulo operator to prevent memory exhaustion at the front.",
                is_correct=True,
                marks_awarded=4.00,
                instructor_feedback="Solid concise explanation. Good mention of modulo arithmetic."
            )
        ])

        db.add(ExaminationResult(
            attempt_id=att_maria.id,
            examination_id=exam1.id,
            user_id=student2.id,
            total_questions=4,
            attempted_questions=4,
            unattempted_questions=0,
            correct_answers=4,
            incorrect_answers=0,
            total_marks=20.00,
            obtained_marks=19.00,
            percentage=95.00,
            is_passed=True,
            status=ResultStatus.FINAL,
            published_at=utc_now() - timedelta(days=1, hours=2, minutes=45)
        ))

        # David Kim attempt on Exam 1 (Scored 10.0 / 20.0)
        att_david = ExaminationAttempt(
            examination_id=exam1.id,
            user_id=student3.id,
            attempt_number=1,
            start_time=utc_now() - timedelta(hours=14),
            end_time_expected=utc_now() - timedelta(hours=13, minutes=40),
            submit_time=utc_now() - timedelta(hours=13, minutes=44),
            status=AttemptStatus.COMPLETED,
            time_taken_seconds=960
        )
        db.add(att_david)
        db.flush()

        # Answers for David: Q1 (B - Correct), Q2 (["A", "C"] - Wrong), Q3 (A - Correct), Q4 (Unanswered)
        db.add_all([
            StudentAnswer(attempt_id=att_david.id, question_id=q1.id, selected_options=["B"], is_correct=True, marks_awarded=5.00),
            StudentAnswer(attempt_id=att_david.id, question_id=q2.id, selected_options=["A", "C"], is_correct=False, marks_awarded=-1.50),
            StudentAnswer(attempt_id=att_david.id, question_id=q3.id, selected_options=["A"], is_correct=True, marks_awarded=4.00),
            StudentAnswer(attempt_id=att_david.id, question_id=q4.id, selected_options=[], is_correct=False, marks_awarded=0.00)
        ])

        db.add(ExaminationResult(
            attempt_id=att_david.id,
            examination_id=exam1.id,
            user_id=student3.id,
            total_questions=4,
            attempted_questions=3,
            unattempted_questions=1,
            correct_answers=2,
            incorrect_answers=1,
            total_marks=20.00,
            obtained_marks=7.50,
            percentage=37.50,
            is_passed=False,
            status=ResultStatus.FINAL,
            published_at=utc_now() - timedelta(hours=13, minutes=40)
        ))

        # Add sample Notifications
        db.add_all([
            Notification(
                user_id=student1.id,
                title="New Examination Published",
                message="Data Structures & Algorithmic Complexity Benchmark is now open for submissions.",
                type=NotificationType.EXAM_SCHEDULED,
                is_read=False
            ),
            Notification(
                user_id=student2.id,
                title="Examination Results Available",
                message="Your results for Data Structures & Algorithmic Complexity Benchmark (Score: 95%) have been approved.",
                type=NotificationType.RESULT_PUBLISHED,
                is_read=True
            ),
            Notification(
                user_id=student1.id,
                title="Upcoming Examination Reminder",
                message="Relational Databases & SQL Query Engine Assessment deadline is approaching in 15 days.",
                type=NotificationType.REMINDER,
                is_read=False
            )
        ])

        # Add sample Audit Logs
        db.add_all([
            AuditLog(user_id=admin.id, action="INITIALIZE_PLATFORM", entity_type="System", details={"version": "2.0.0"}),
            AuditLog(user_id=instructor1.id, action="CREATE_EXAM", entity_type="Examination", entity_id=exam1.id),
            AuditLog(user_id=student2.id, action="SUBMIT_EXAM_ATTEMPT", entity_type="ExaminationAttempt", entity_id=att_maria.id),
        ])

        db.commit()
        print("Database seeding completed successfully with all 14 tables populated!")

    except Exception as e:
        db.rollback()
        print(f"Error during seeding: {e}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    seed()

