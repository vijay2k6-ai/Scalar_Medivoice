import os
import sys
import tempfile
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import pytest
from fastapi.testclient import TestClient

# Ensure backend directory is on sys.path
BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)


@pytest.fixture()
def client():
    with tempfile.TemporaryDirectory() as tmpdir:
        db_file = os.path.join(tmpdir, "test_medivoice.db")
        with patch("database.DB_PATH", db_file):
            from main import app
            with TestClient(app) as test_client:
                yield test_client


def test_health_and_status(client: TestClient):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}

    status = client.get("/api/status")
    assert status.status_code == 200
    body = status.json()
    assert body["app_name"] == "MediVoice AI"
    assert "active_mode" in body
    assert body["wispr_flow"]["integrated"] is False


def test_demo_seed_and_patient_registration(client: TestClient):
    # Demo data seeded on startup
    initial = client.get("/api/patients")
    assert initial.status_code == 200
    assert len(initial.json()["patients"]) >= 3

    # Step extraction: invalid age triggers follow-up
    bad_age = client.post(
        "/api/patients/extract",
        json={"step_field": "age", "user_input": "unknown", "source_language": "en-IN"},
    )
    assert bad_age.status_code == 200
    assert bad_age.json()["needs_followup"] is True

    # Step extraction: valid age
    good_age = client.post(
        "/api/patients/extract",
        json={"step_field": "age", "user_input": "I am 41 years old", "source_language": "en-IN"},
    )
    assert good_age.status_code == 200
    assert good_age.json()["value"] == 41

    # Create patient
    created = client.post(
        "/api/patients",
        json={
            "name": "QA Test Patient",
            "age": 41,
            "preferred_language": "hi-IN",
            "symptoms": "Fever",
            "symptom_duration": "2 days",
            "allergies": "None",
        },
    )
    assert created.status_code == 200
    pid = created.json()["patient"]["id"]

    # Summary & update
    summary = client.get(f"/api/patients/{pid}/summary")
    assert summary.status_code == 200
    assert "requires professional clinical verification" in summary.json()["summary"]["ai_assisted_label"]

    updated = client.put(f"/api/patients/{pid}", json={"allergies": "Penicillin"})
    assert updated.status_code == 200
    assert updated.json()["patient"]["allergies"] == "Penicillin"

    # 404 on non-existent patient
    assert client.get("/api/patients/99999/summary").status_code == 404
    assert client.put("/api/patients/99999", json={"allergies": "None"}).status_code == 404


def test_appointments_workflow_and_errors(client: TestClient):
    slots = client.get("/api/appointments/slots")
    assert slots.status_code == 200
    assert slots.json()["simulated_availability"] is True

    created = client.post(
        "/api/appointments",
        json={
            "patient_name": "QA Patient",
            "department": "General Medicine",
            "doctor_name": "Dr. Meera Nair (Demo)",
            "appointment_date": "2026-12-05",
            "appointment_time": "09:30 AM",
        },
    )
    assert created.status_code == 200
    aid = created.json()["appointment"]["id"]

    # Duplicate slot conflict -> 409
    dup = client.post(
        "/api/appointments",
        json={
            "patient_name": "Another Patient",
            "department": "General Medicine",
            "doctor_name": "Dr. Meera Nair (Demo)",
            "appointment_date": "2026-12-05",
            "appointment_time": "09:30 AM",
        },
    )
    assert dup.status_code == 409

    # Cancel
    cancelled = client.patch(f"/api/appointments/{aid}/cancel")
    assert cancelled.status_code == 200
    assert cancelled.json()["appointment"]["status"] == "cancelled"

    # 404 on unknown appointment
    assert client.patch("/api/appointments/99999/cancel").status_code == 404


def test_voice_and_conversation_history_and_errors(client: TestClient):
    # Empty audio -> 400
    empty_audio = client.post(
        "/api/voice/stt",
        files={"audio": ("empty.webm", b"", "audio/webm")},
    )
    assert empty_audio.status_code == 400

    # Two-way text turn
    turn = client.post(
        "/api/voice/turn-text",
        json={
            "speaker": "patient",
            "text": "मुझे कल से बुखार और सिरदर्द है।",
            "source_language": "hi-IN",
            "target_language": "en-IN",
            "generate_audio": True,
        },
    )
    assert turn.status_code == 200
    conv_id = turn.json()["message"]["conversation_id"]
    assert turn.json()["is_demo"] is True

    # Two-way audio turn (Demo Mode fallback)
    audio_turn = client.post(
        "/api/voice/turn-audio",
        data={
            "speaker": "doctor",
            "source_language": "en-IN",
            "target_language": "hi-IN",
            "conversation_id": str(conv_id),
        },
        files={"audio": ("sample.webm", b"fake-audio-bytes", "audio/webm")},
    )
    assert audio_turn.status_code == 200

    # Retrieve conversation history
    hist = client.get(f"/api/conversations/{conv_id}")
    assert hist.status_code == 200
    assert len(hist.json()["messages"]) == 2
    assert client.get("/api/conversations/99999").status_code == 404


def test_emergency_and_guidance(client: TestClient):
    em = client.post(
        "/api/emergency/report",
        json={
            "symptoms_text": "Severe chest pain and difficulty breathing",
            "source_language": "en-IN",
            "target_language": "hi-IN",
            "known_allergies": "Penicillin",
            "patient_name": "QA Patient",
        },
    )
    assert em.status_code == 200
    assert em.json()["urgent_indicators_detected"] is True
    assert "does NOT diagnose" in em.json()["safety_disclaimer"]

    topics = client.get("/api/guidance/topics?language_code=en-IN")
    assert topics.status_code == 200
    assert len(topics.json()["topics"]) >= 4

    ask = client.post(
        "/api/guidance/ask",
        json={"question": "How do I register?", "language_code": "hi-IN"},
    )
    assert ask.status_code == 200
    assert "not medical advice" in ask.json()["disclaimer"].lower()


def test_sarvam_error_and_timeout_handling_mocked(client: TestClient):
    # Simulate SARVAM_API_KEY configured + Sarvam 401 invalid key response
    mock_resp = MagicMock()
    mock_resp.status_code = 401
    mock_resp.text = "Invalid API key"

    mock_client = AsyncMock()
    mock_client.post.return_value = mock_resp
    mock_client.__aenter__.return_value = mock_client
    mock_client.__aexit__.return_value = None

    with patch.dict(os.environ, {"SARVAM_API_KEY": "test-invalid-key"}):
        # Demo Mode must remain active even with key present until Live Mode is selected
        assert client.get("/api/status").json()["active_mode"] == "demo"
        client.put("/api/settings", json={"mode_preference": "live"})
        assert client.get("/api/status").json()["active_mode"] == "live"

        with patch("services.sarvam_service.httpx.AsyncClient", return_value=mock_client):
            res = client.post(
                "/api/voice/translate",
                json={
                    "text": "Hello",
                    "source_language_code": "en-IN",
                    "target_language_code": "hi-IN",
                },
            )
            assert res.status_code == 401
            assert "Sarvam Translate error" in res.json()["detail"]

        # Simulate network timeout / RequestError -> 503
        mock_client_timeout = AsyncMock()
        mock_client_timeout.post.side_effect = httpx.ReadTimeout("Timed out")
        mock_client_timeout.__aenter__.return_value = mock_client_timeout
        mock_client_timeout.__aexit__.return_value = None

        with patch("services.sarvam_service.httpx.AsyncClient", return_value=mock_client_timeout):
            res_timeout = client.post(
                "/api/voice/tts",
                json={"text": "Hello", "language_code": "en-IN"},
            )
            assert res_timeout.status_code == 503
            assert "Unable to reach Sarvam TTS service" in res_timeout.json()["detail"]
