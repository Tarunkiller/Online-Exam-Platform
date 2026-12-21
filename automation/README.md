# QA automation

One test function per test case (1,060). Only the cases with a real function body run real checks. All others SKIP, so they are never reported as passed.

Run from this folder:

    pip install pytest
    set DB_PATH=..\online_exam.db
    python -m pytest -rs --junitxml=results.xml

API checks need the backend running on http://localhost:8001 (override with BASE_URL).
Run one priority with: python -m pytest -m critical
