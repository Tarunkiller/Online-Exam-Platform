# Online-Exam-Platform
Role-based online examination platform with timed exams, automated grading, coding questions and analytics. Built with React, TypeScript, FastAPI and SQLAlchemy.
# Online Examination and Management Platform

An enterprise-grade, responsive, secure, and production-ready web platform for educational institutions, academies, and assessment authorities to conduct online examinations with role-based access control, real-time server-synchronized timers, automated evaluation engines, and interactive analytics.

---

## 1. System Architecture

```
                       +------------------------------------------+
                       |    React 18 + Vite + TypeScript (SPA)    |
                       | Tailwind CSS + Lucide Icons + Recharts   |
                       +--------------------+---------------------+
                                            |
                                   REST APIs (JSON / JWT)
                                            |
                       +--------------------v---------------------+
                       |            FastAPI Micro-Engine          |
                       |  Pydantic V2 Validation + Security Guard |
                       +--------------------+---------------------+
                                            |
                                  SQLAlchemy 2.0 ORM
                                            |
                       +--------------------v---------------------+
                       |  Relational Database (MySQL 8 / SQLite)  |
                       | 21 Normalized Tables + Foreign Keys |
                       +------------------------------------------+
```

---

## 2. Technology Stack

### Frontend
- **Framework**: React 18 with Vite & TypeScript
- **Styling**: Tailwind CSS with custom educational SaaS design tokens
- **Routing**: React Router v6 with strict Role-Based Access Control guards
- **Data Fetching**: TanStack React Query v5 & Fetch Client with Bearer token interceptor
- **Visual Analytics**: Recharts (Interactive bar charts, pie charts, percentile distributions)
- **Icons**: Lucide React

### Backend
- **Framework**: Python 3.12 with FastAPI
- **Architecture**: RESTful API with structured routers and dependency injection
- **Validation**: Pydantic V2 schemas
- **ORM & Migrations**: SQLAlchemy 2.0 with Alembic and raw SQL schema export
- **Authentication**: JWT (JSON Web Tokens) via `PyJWT` with `bcrypt` password hashing
- **Testing**: Pytest with in-memory isolated test database

### Database
- **Schema**: 21 normalized relational tables with foreign keys, cascaded deletes, indexes, and unique constraints
- **Engines**: Out-of-the-box zero-config SQLite (`online_exam.db`) for development; 1-line configuration switch to MySQL 8.0 via `DATABASE_URL`

---

## 3. Role-Based Access Control (RBAC)

The platform provides dedicated, isolated interfaces and API authorization for three distinct roles:

| Feature / Domain | Super Admin | Instructor | Student Candidate |
|---|:---:|:---:|:---:|
| **Platform Analytics & Health** | Full Access | Subject/Exam Scope | Personal Scorecard |
| **User Directory Management** | Full CRUD | None | Self Profile |
| **Role Assignment** | Yes | None | None |
| **Examination Creation & Scheduling** | Yes | Yes (Own Scope) | None |
| **Question Bank Authoring** | Yes | Yes | None |
| **Live Exam Room & Session Runner** | Audit Mode | Preview Mode | Full Attempt |
| **Server-Synchronized Timer** | Monitored | Configured | Real-Time Countdown |
| **Real-Time Answer Auto-Save** | Monitored | None | Yes |
| **Automated Grading Engine** | Oversee | Oversee | Instant Result |
| **Subjective Short-Answer Grading** | Yes | Yes | None |
| **CSV Export of Results** | Yes | Yes | None |
| **Security & Audit Logs** | Yes | None | None |

---

## 4. Normalized Relational Database Schema

The system includes a normalized 21-table schema (available in [`database/schema.sql`](database/schema.sql)):

1. `roles`: Role definitions (`super_admin`, `instructor`, `student`).
2. `users`: Core identity, hashed credentials, activation status, and contact info.
3. `student_profiles`: Academic metadata (Student ID, department, batch year, enrollment status).
4. `instructor_profiles`: Faculty metadata (Employee ID, department, designation, biography).
5. `subjects`: Academic courses and subject codes (e.g., `CS101`, `DB201`, `WEB301`).
6. `examinations`: Exam configurations, durations, passing/negative marks, attempt limits, and schedules.
7. `questions`: Reusable question bank (MCQs, Multi-select, True/False, Short Answer).
8. `question_options`: Option text and correctness keys for objective questions.
9. `examination_questions`: Junction linking questions to exams with custom marks and order indexes.
10. `examination_attempts`: Candidate exam sessions with start time, server deadline, and status.
11. `student_answers`: Real-time saved selections, marked-for-review status, and awarded points.
12. `examination_results`: Graded scorecards, total marks, percentage, and Pass/Fail status.
13. `notifications`: In-app notification center for deadlines, published exams, and results.
14. `audit_logs`: Security audit log recording administrative operations, attempts, and IP addresses.
15. `coding_question_configs`: Programming language templates and sample/hidden grading test cases for coding questions.
16. `account_activation_tokens`: Hashed, expiring, single-use student activation tokens.
17. `password_reset_tokens`: Hashed, expiring, single-use password recovery tokens.
18. `course_tracks`: Python, Java, Full Stack, and SQL learning tracks.
19. `student_course_enrollments`: Student-to-track enrollment.
20. `instructor_course_assignments`: Instructor-to-track assignments.
21. `examination_course_tracks`: Track targeting for exams.

### Password recovery

Users can request a password reset from the sign-in page. The reset link is emailed only for an active account, expires after one hour, and can be used once. The request response is the same whether or not an account exists for the submitted email. Configure SMTP in the root `.env` for delivery.

---

## Exam fullscreen and integrity checks

Before starting or resuming an exam, students must enable browser fullscreen and consent to camera access. The live preview stays in the student's browser; video and images are not recorded or uploaded. The app records detected tab-hidden, window-blur, and fullscreen-exit events in the audit log. Three focus/fullscreen warnings are allowed; the fourth detected event automatically submits the attempt. The server-set exam timer continues unchanged during focus loss.

These are best-effort browser signals, not a secure lockdown: browsers cannot prevent switching to another device or operating-system app, and focus changes can be accidental. Integrity events should be reviewed in context and are not proof of misconduct. Camera checks only indicate whether the camera stream remains available; they do not detect or identify faces.

---

## 5. Pre-Seeded Demo Accounts

The database comes pre-seeded with realistic courses, question banks, and accounts:

| Role | Username | Email | Password | Full Name |
|---|---|---|---|---|
| **Super Admin** | `admin` | `admin@examportal.com` | `admin123` | Dr. Eleanor Vance |
| **Instructor** | `instructor` | `instructor@examportal.com` | `instructor123` | Prof. Alan Turing |
| **Instructor 2**| `ada_lovelace`| `ada.lovelace@examportal.com`| `instructor123` | Prof. Ada Lovelace |
| **Student** | `student` | `student@examportal.com` | `student123` | Alex Mercer (Active Candidate) |
| **Student 2** | `maria_g` | `maria@examportal.com` | `student123` | Maria Gonzalez (Past Attempts) |
| **Student 3** | `david_k` | `david@examportal.com` | `student123` | David Kim (Past Attempts) |

> **Tip**: The login page features **1-Click Quick Login** buttons for all three roles!

---

## 6. Installation & Quickstart

### Prerequisites
- Python 3.10+ (Python 3.12 recommended)
- Node.js 18+ (Node.js 20 recommended)

### Quick One-Click Launch (Windows)
Double-click `run_all.bat` in the project root:
```bat
run_all.bat
```
This automatically initializes the database, checks seeds, starts the FastAPI server on `http://localhost:8001`, and starts the React Vite frontend on `http://localhost:5173`.

---

### Manual Launch

#### 1. Backend Setup
```bash
# Navigate to project root
cd "online exam platform"

# Activate virtual environment
# Windows:
.venv\Scripts\activate
# Linux/macOS:
# source .venv/bin/activate

# Install dependencies (if not already installed)
pip install -r backend/requirements.txt

# Seed the database
python backend/seed.py

# Launch FastAPI backend
uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload --app-dir backend
```
- API Base: `http://localhost:8001/api`
- Interactive Swagger Documentation: `http://localhost:8001/api/docs`

### Coding execution (Judge0 API)

Coding exercises use the hosted Judge0 CE RapidAPI service. Copy the root `.env.example` to `.env` and set `JUDGE0_API_KEY` to your Judge0 RapidAPI subscription key. Keep it separate from `OPENAI_API_KEY`; OpenAI keys cannot authenticate with Judge0. Never put this token in frontend configuration or test fixtures.

### Firebase client services (optional)

Firebase Authentication, Firestore, and Storage clients are available from the optional `frontend/src/services/firebase.ts` module. Copy `frontend/.env.example` to `frontend/.env.local` and enter the web app configuration there; Vite exposes these values in the client bundle, so Firebase API keys must be restricted to deployed domains and protected by Firebase security rules. The current app keeps FastAPI/JWT and SQL as its source of truth; Firebase does not migrate or replace existing accounts or exam data.

The platform's REST API is the existing FastAPI service. Do not configure a generic REST token without its provider, base URL, and intended feature. Judge0 credentials belong only in the backend `.env`, never in frontend code or test fixtures.

### Student Account Approval and Activation

Student self-registration creates an inactive account in `pending_approval` status. A super admin can approve it from **User Directory**; approval sends a single-use, 24-hour activation link to the registered email address. The student sets their password through that link, and the platform sends an account-activated confirmation email. Admin-created instructor accounts also remain inactive until the instructor sets a password through the emailed activation link; admins can resend the invitation from the user directory. Passwords are never sent by email.

Students choose one course track during registration, and administrators select a course track when creating a student account. That course selection automatically connects the student to every active instructor assigned to the track; the instructors see the student under **My Students**, and the student can see the faculty names, email addresses, and available phone numbers in their dashboard. Administrators assign one or more tracks to instructors. Instructors create tests for a track they are assigned to and can see all tests for those tracks (including drafts) in their portal; only the test creator or an administrator can edit, publish, or delete a test. Published track tests appear only to enrolled students. Existing exams without a track remain available as general legacy exams.

Student registrations retain the submitted contact, student ID, department, batch year, and course track; administrators can review these profile details from **User Directory**. Passwords are stored only as hashes. Instructor question banks are scoped to the signed-in instructor; only administrators can browse all instructors' questions.

For Gmail, create a Google App Password (requires 2-Step Verification), then set `SMTP_USERNAME` to your Gmail address and `SMTP_PASSWORD` to that App Password in the root `.env`. The Gmail host, port, and TLS defaults are already set; `SMTP_FROM_EMAIL` can be left blank to send from the username address. Restart the backend after changing `.env`; it is loaded from the project root regardless of the server's working directory. Never use your normal Gmail password or commit `.env`. For other SMTP providers, set `SMTP_HOST`, `SMTP_PORT`, and `SMTP_USE_TLS` to the provider's values. Set `FRONTEND_BASE_URL` to the URL students use to open the frontend. If delivery fails after approval, the admin can use **Resend Email** in the user directory.

For deployments outside local development, set `BACKEND_CORS_ORIGINS` in the root `.env` to a JSON array containing only trusted frontend origins, for example `["https://exam.example.com"]`.

## AI assistant

The role-aware AI assistant appears as a sleepy floating bot in the lower-right corner of authenticated dashboard pages; click it to wake the assistant and open its chat panel. Students can use it for study and practice outside an active exam; the API blocks student chat while an attempt is in progress. Instructor and admin guidance is advisory only and does not access or modify platform records. Chat history remains in browser memory and is sent to OpenAI to generate responses; users should not submit passwords, credentials, or sensitive student data. Configure `OPENAI_API_KEY` in the root `.env` and optionally `OPENAI_MODEL` (defaults to `gpt-4o-mini`), then restart the backend. The API key is never sent to the browser or stored in source control.

When upgrading an existing MySQL database, update its question type enum once before creating coding questions:
```sql
ALTER TABLE questions
MODIFY COLUMN question_type ENUM('mcq', 'multiple_select', 'true_false', 'short_answer', 'coding') NOT NULL;
```
The application creates the new `coding_question_configs` table automatically.

#### 2. Frontend Setup
```bash
# In a new terminal window:
cd "online exam platform/frontend"

# Install npm dependencies (if not already installed)
npm install

# Start Vite development server
npm run dev
```
- Web Application: `http://localhost:5173`

---

## 7. Running Tests

Run all available automated checks on Windows from the project root:

```bash
run_tests.bat
```

The script runs the backend API tests and then type-checks and builds the frontend. It uses `.venv\Scripts\python.exe` when the project virtual environment exists; otherwise, it uses the Python available on `PATH`. Install backend requirements with `pip install -r backend\requirements.txt` and frontend dependencies with `cd frontend && npm install` if needed.

To run either check separately:

```bash
# Backend tests, from the project root:
.venv\Scripts\python.exe -m pytest backend\tests -v

# Frontend type-check and production build, from the frontend directory:
npm run build
```

The backend tests verify authentication, RBAC, exam eligibility, question validation, live session scoring, negative marking, attempt locks, and privacy rules. Coverage includes:
- `test_auth.py`: Valid logins, wrong password rejections, duplicate registration prevention, token payloads.
- `test_exams.py`: Subject and exam creation, invalid date validation, role guard enforcement.
- `test_questions.py`: MCQ creation, validation preventing objective questions without correct answer keys, validation preventing single-choice questions with multiple answers.
- `test_coding.py`: Coding-question creation, student-safe hiding of test cases, sample execution, and automatic hidden-case grading.
- `test_evaluation.py`: Full end-to-end exam lifecycle: starting an attempt, sanitizing questions (preventing exposure of answer keys and explanations during active sessions), real-time response auto-save, decimal-accurate grading with positive and negative marks, attempt locking, and student privacy isolation.

---

## 8. Key Workflow Highlights

### 1. Distraction-Free Student Examination Room
- **Server-Authoritative Timer**: Prevents cheating via client system clock manipulation. If a candidate leaves and re-enters, the exact server remaining time is restored. When time expires, auto-submission is triggered.
- **Color-Coded Question Palette**:
  - Green: Answered
  - Red / Amber: Visited & Unanswered
  - Purple: Marked for Review
  - Slate: Not Visited
  - Ring: Current Active Question
- **Real-Time Answer Persistence**: Responses save asynchronously without interrupting test-taking.
- **Anti-Tamper Lock**: Once submitted, attempts cannot be re-opened or modified.

### 2. Automated Scoring Engine
- **Single-choice MCQs & True/False**: Immediate evaluation with positive marks for correct and negative deductions for incorrect choices.
- **Multiple-Select Questions**: Evaluates exact match set policies.
- **Short-Answer Questions**: Stored securely for faculty subjective evaluation and feedback.
- **Coding Exercises**: Instructors can author Python/Java starter code and sample/hidden stdin/stdout test cases. The exam editor switches syntax highlighting, indentation, and file name between Python (`main.py`) and Java (`Main.java`), while execution uses the selected Judge0 compiler/runtime. Students can run sample tests during an attempt; final submissions are automatically graded against all test cases through Judge0 CE.
- **Detailed Scorecard**: Post-submission scorecard highlights candidate selection vs correct answer key, marks awarded per question, and solution explanations.

Coding exercises require a Judge0 CE API key configured in the backend `.env`:
`JUDGE0_API_URL`, `JUDGE0_API_KEY`, and `JUDGE0_API_HOST`. Submissions are sent to that hosted execution service and are never run inside the FastAPI process. Students receive a blank editor rather than instructor reference code. Sample cases are for practice; only hidden test cases determine coding marks, and hidden inputs and expected outputs are not returned to students.

### 3. Analytics & Export
- **Interactive Recharts Charts**: Score distribution percentiles, pass/fail ratios, and per-question accuracy indexes.
- **One-Click CSV Export**: Faculty can download spreadsheet reports containing all candidate marks, percentages, timestamps, and pass/fail statuses.
