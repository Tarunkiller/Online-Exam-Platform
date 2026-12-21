import pytest


@pytest.mark.parametrize(
    ("token_fixture", "expected_role"),
    [
        ("student1_token", "student"),
        ("instructor_token", "instructor"),
        ("admin_token", "super_admin"),
    ],
)
def test_assistant_is_available_with_role_specific_context(
    request, client, monkeypatch, token_fixture, expected_role
):
    from app.api import assistant as assistant_api
    from app.core.config import settings

    monkeypatch.setattr(settings, "OPENAI_API_KEY", "test-key")
    monkeypatch.setattr(assistant_api, "has_active_exam_attempt", lambda db, user_id: False)
    calls = []

    async def fake_reply(role_name, messages):
        calls.append((role_name, messages))
        return "Practice response"

    monkeypatch.setattr(assistant_api, "get_assistant_reply", fake_reply)
    token = request.getfixturevalue(token_fixture)
    response = client.post(
        "/api/assistant/chat",
        headers={"Authorization": f"Bearer {token}"},
        json={"messages": [{"role": "user", "content": "Help me practice."}]},
    )

    assert response.status_code == 200
    assert response.json() == {"reply": "Practice response"}
    assert calls[0][0] == expected_role


def test_student_assistant_is_blocked_during_active_exam(client, student1_token, monkeypatch):
    from app.api import assistant as assistant_api
    from app.core.config import settings

    monkeypatch.setattr(settings, "OPENAI_API_KEY", "test-key")
    monkeypatch.setattr(assistant_api, "has_active_exam_attempt", lambda db, user_id: True)
    response = client.post(
        "/api/assistant/chat",
        headers={"Authorization": f"Bearer {student1_token}"},
        json={"messages": [{"role": "user", "content": "Give me the exam answer."}]},
    )

    assert response.status_code == 403
    assert "unavailable during an active exam" in response.json()["detail"]


def test_assistant_reports_missing_openai_configuration(client, student1_token, monkeypatch):
    from app.api import assistant as assistant_api
    from app.core.config import settings

    monkeypatch.setattr(settings, "OPENAI_API_KEY", "")
    monkeypatch.setattr(assistant_api, "has_active_exam_attempt", lambda db, user_id: False)
    response = client.post(
        "/api/assistant/chat",
        headers={"Authorization": f"Bearer {student1_token}"},
        json={"messages": [{"role": "user", "content": "Help me practice."}]},
    )

    assert response.status_code == 503
    assert "OPENAI_API_KEY" in response.json()["detail"]
