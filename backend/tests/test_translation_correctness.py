"""
Translation correctness tests for Demo Mode.

These tests verify that:
1. Demo Mode never returns fabricated / unrelated translations.
2. Exact-match phrases in DEMO_PHRASE_TRANSLATIONS are translated correctly.
3. Non-exact-match input is returned UNCHANGED (not invented content).
4. Same-language passthrough works.
5. Empty input is rejected with 422.

NOTE: All tests run without SARVAM_API_KEY, so Demo Mode is active.
Real Sarvam AI translations require SARVAM_API_KEY to be set in the environment.
"""
import os
import sys
import tempfile
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)


@pytest.fixture()
def client():
    """Isolated test client using a fresh temp database; no SARVAM_API_KEY set."""
    with tempfile.TemporaryDirectory() as tmpdir:
        db_file = os.path.join(tmpdir, "test_medivoice.db")
        env_without_key = {k: v for k, v in os.environ.items() if k != "SARVAM_API_KEY"}
        with patch.dict(os.environ, env_without_key, clear=True):
            with patch("database.DB_PATH", db_file):
                from main import app
                with TestClient(app) as test_client:
                    yield test_client


# ---------------------------------------------------------------------------
# EXACT-MATCH translations (Demo Mode should return the mapped translation)
# ---------------------------------------------------------------------------

def test_hindi_fever_headache_to_english_exact_match(client: TestClient):
    """Known Demo phrase: Hindi fever/headache → English."""
    res = client.post(
        "/api/voice/translate",
        json={
            "text": "मुझे कल से बुखार और सिरदर्द है।",
            "source_language_code": "hi-IN",
            "target_language_code": "en-IN",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["is_demo"] is True
    assert "fever" in body["translated_text"].lower()
    assert "headache" in body["translated_text"].lower()


def test_english_doctor_phrase_to_hindi_exact_match(client: TestClient):
    """Known Demo phrase: English doctor prompt → Hindi."""
    res = client.post(
        "/api/voice/translate",
        json={
            "text": "Please take a deep breath and tell me where it hurts.",
            "source_language_code": "en-IN",
            "target_language_code": "hi-IN",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["is_demo"] is True
    # Must be a Hindi translation, not the English original
    assert body["translated_text"] != "Please take a deep breath and tell me where it hurts."


# ---------------------------------------------------------------------------
# NON-EXACT-MATCH inputs — Demo Mode must return ORIGINAL text, not fabricated
# ---------------------------------------------------------------------------

def test_hindi_to_english_non_exact_returns_original(client: TestClient):
    """
    'Aap kaise ho?' in Demo Mode must NOT return 'I have a headache' or any
    unrelated content. It must return the original text unchanged.
    Root cause of the original bug: STT replaced user input with a hardcoded
    sample, which then got translated to unrelated content.
    """
    res = client.post(
        "/api/voice/translate",
        json={
            "text": "Aap kaise ho?",
            "source_language_code": "hi-IN",
            "target_language_code": "en-IN",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["is_demo"] is True
    # Must NOT be "I have a headache" or any fabricated medical phrase
    assert "headache" not in body["translated_text"].lower()
    assert "fever" not in body["translated_text"].lower()
    # Must preserve the original user text
    assert body["translated_text"] == "Aap kaise ho?"
    # Must include a demo_note explaining the limitation
    assert "demo_note" in body
    assert body["demo_note"] is not None


def test_kannada_to_english_how_are_you_non_fabricated(client: TestClient):
    """ನೀವು ಹೇಗಿದ್ದೀರಾ? → Demo Mode must return original text, not fabricated content."""
    res = client.post(
        "/api/voice/translate",
        json={
            "text": "ನೀವು ಹೇಗಿದ್ದೀರಾ?",
            "source_language_code": "kn-IN",
            "target_language_code": "en-IN",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["is_demo"] is True
    assert body["translated_text"] == "ನೀವು ಹೇಗಿದ್ದೀರಾ?"
    assert "demo_note" in body


def test_kannada_headache_non_fabricated(client: TestClient):
    """ನನಗೆ ತಲೆನೋವು ಇದೆ → Demo Mode must return original text unchanged."""
    res = client.post(
        "/api/voice/translate",
        json={
            "text": "ನನಗೆ ತಲೆನೋವು ಇದೆ",
            "source_language_code": "kn-IN",
            "target_language_code": "en-IN",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["is_demo"] is True
    # Original Kannada text must be preserved — not replaced with unrelated English
    assert body["translated_text"] == "ನನಗೆ ತಲೆನೋವು ಇದೆ"
    assert "demo_note" in body


def test_english_to_kannada_non_fabricated(client: TestClient):
    """'How are you?' → kn-IN. Demo Mode must return original English text unchanged."""
    res = client.post(
        "/api/voice/translate",
        json={
            "text": "How are you?",
            "source_language_code": "en-IN",
            "target_language_code": "kn-IN",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["is_demo"] is True
    # No exact match exists for en-IN → kn-IN "How are you?" in demo dict
    assert body["translated_text"] == "How are you?"
    assert "demo_note" in body


# ---------------------------------------------------------------------------
# Edge cases
# ---------------------------------------------------------------------------

def test_empty_input_rejected(client: TestClient):
    """Empty text must be rejected with 422 (Pydantic min_length validation)."""
    res = client.post(
        "/api/voice/translate",
        json={
            "text": "",
            "source_language_code": "hi-IN",
            "target_language_code": "en-IN",
        },
    )
    assert res.status_code == 422


def test_same_language_passthrough(client: TestClient):
    """Same source and target language → passthrough, text unchanged."""
    res = client.post(
        "/api/voice/translate",
        json={
            "text": "Hello there",
            "source_language_code": "en-IN",
            "target_language_code": "en-IN",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["translated_text"] == "Hello there"
    assert body["provider"] == "passthrough"


def test_demo_stt_returns_note_not_fabricated(client: TestClient):
    """
    Demo Mode STT (fake audio bytes) must return a sample phrase WITH a note
    warning the user this is simulated, not an actual transcription.
    """
    res = client.post(
        "/api/voice/stt",
        files={"audio": ("sample.webm", b"fake-audio-bytes", "audio/webm")},
        data={"language_code": "hi-IN"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["is_demo"] is True
    assert "note" in body
    assert "Simulated" in body["note"] or "Demo" in body["note"]
    # Must be a Hindi sample phrase (not an unrelated language's phrase)
    assert isinstance(body["transcript"], str)
    assert len(body["transcript"]) > 0


def test_turn_text_demo_note_propagated(client: TestClient):
    """
    turn-text endpoint must propagate demo_note from translate result
    when input doesn't match an exact-match phrase.
    """
    res = client.post(
        "/api/voice/turn-text",
        json={
            "speaker": "patient",
            "text": "Aap kaise ho?",
            "source_language": "hi-IN",
            "target_language": "en-IN",
            "generate_audio": False,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["is_demo"] is True
    # demo_note must be present in response
    assert "demo_note" in body
    assert body["demo_note"] is not None
    # translated_text must be original (not fabricated)
    assert body["message"]["translated_text"] == "Aap kaise ho?"


def test_demo_remains_default_even_with_api_key(client: TestClient):
    """Demo Mode must stay active when SARVAM_API_KEY is set unless Live Mode is explicitly selected."""
    with patch.dict(os.environ, {"SARVAM_API_KEY": "dummy-key-never-called"}):
        status = client.get("/api/status")
        assert status.status_code == 200
        assert status.json()["active_mode"] == "demo"
        assert status.json()["is_demo"] is True

        tr = client.post(
            "/api/voice/translate",
            json={
                "text": "Aap kaise ho?",
                "source_language_code": "hi-IN",
                "target_language_code": "en-IN",
            },
        )
        assert tr.status_code == 200
        assert tr.json()["is_demo"] is True
        assert tr.json()["translated_text"] == "Aap kaise ho?"


def test_input_length_and_audio_duration_limits(client: TestClient):
    """Enforce 500-char translate limit, 300-char TTS limit, and 15s audio limit."""
    # Translate > 500 chars rejected
    long_translate = client.post(
        "/api/voice/translate",
        json={
            "text": "a" * 501,
            "source_language_code": "en-IN",
            "target_language_code": "hi-IN",
        },
    )
    assert long_translate.status_code == 422

    # TTS > 300 chars rejected
    long_tts = client.post(
        "/api/voice/tts",
        json={"text": "a" * 301, "language_code": "en-IN"},
    )
    assert long_tts.status_code == 422

    # Audio duration > 30s rejected
    over_duration = client.post(
        "/api/voice/stt",
        files={"audio": ("sample.webm", b"fake-audio-bytes", "audio/webm")},
        data={"language_code": "hi-IN", "duration_seconds": "31"},
    )
    assert over_duration.status_code == 400
    assert "30-second" in over_duration.json()["detail"]

    # Audio duration within 30s (e.g., 25s) accepted in Demo Mode
    within_duration = client.post(
        "/api/voice/stt",
        files={"audio": ("sample.webm", b"fake-audio-bytes", "audio/webm")},
        data={"language_code": "hi-IN", "duration_seconds": "25"},
    )
    assert within_duration.status_code == 200


def test_automatic_tts_is_disabled_on_turns(client: TestClient):
    """turn-text and turn-audio must default generate_audio=False and never auto-call TTS."""
    with patch("services.sarvam_service.sarvam_service.text_to_speech") as mock_tts:
        text_res = client.post(
            "/api/voice/turn-text",
            json={
                "speaker": "patient",
                "text": "मुझे कल से बुखार और सिरदर्द है।",
                "source_language": "hi-IN",
                "target_language": "en-IN",
            },
        )
        assert text_res.status_code == 200
        assert text_res.json()["message"]["audio_base64"] is None

        audio_res = client.post(
            "/api/voice/turn-audio",
            data={
                "speaker": "patient",
                "source_language": "hi-IN",
                "target_language": "en-IN",
            },
            files={"audio": ("sample.webm", b"fake-audio-bytes", "audio/webm")},
        )
        assert audio_res.status_code == 200
        assert audio_res.json()["message"]["audio_base64"] is None
        mock_tts.assert_not_called()


def test_two_way_live_pipeline_hindi_kannada_mocked(client: TestClient):
    """
    Verify complete two-way pipeline with mocked Sarvam Live API (zero real calls):
    1. Patient speaks Hindi ("Aap kaise ho?") -> Doctor receives Kannada ("ನೀವು ಹೇಗಿದ್ದೀರಾ?").
    2. Doctor speaks Kannada ("ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ") -> Patient receives Hindi ("मैं ठीक हूँ").
    3. Explicit TTS speaks the translated_text in target_language, NOT original_text.
    """
    from unittest.mock import MagicMock

    captured_calls = []

    async def fake_post(url, headers=None, files=None, data=None, json=None):
        captured_calls.append({"url": url, "data": data, "json": json})
        resp = MagicMock()
        resp.status_code = 200
        if url.endswith("/speech-to-text"):
            lang = (data or {}).get("language_code")
            if lang == "hi-IN":
                resp.json.return_value = {"transcript": "Aap kaise ho?", "language_code": "hi-IN"}
            else:
                resp.json.return_value = {"transcript": "ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ", "language_code": "kn-IN"}
        elif url.endswith("/translate"):
            src = json["source_language_code"]
            tgt = json["target_language_code"]
            if src == "hi-IN" and tgt == "kn-IN" and json["input"] == "Aap kaise ho?":
                resp.json.return_value = {
                    "translated_text": "ನೀವು ಹೇಗಿದ್ದೀರಾ?",
                    "source_language_code": "hi-IN",
                }
            elif src == "kn-IN" and tgt == "hi-IN" and json["input"] == "ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ":
                resp.json.return_value = {
                    "translated_text": "मैं ठीक हूँ",
                    "source_language_code": "kn-IN",
                }
            else:
                raise AssertionError(f"Unexpected translate payload: {json}")
        elif url.endswith("/text-to-speech"):
            resp.json.return_value = {"audios": ["UklGRg=="]}
        return resp

    from unittest.mock import AsyncMock
    mock_client = AsyncMock()
    mock_client.post.side_effect = fake_post
    mock_client.__aenter__.return_value = mock_client
    mock_client.__aexit__.return_value = None

    with patch.dict(os.environ, {"SARVAM_API_KEY": "mock-key-no-real-calls"}):
        client.put("/api/settings", json={"mode_preference": "live"})
        with patch("services.sarvam_service.httpx.AsyncClient", return_value=mock_client):
            # Direction 1: Patient speaks Hindi -> Doctor receives Kannada
            p_res = client.post(
                "/api/voice/turn-audio",
                data={
                    "speaker": "patient",
                    "source_language": "hi-IN",
                    "target_language": "kn-IN",
                },
                files={"audio": ("patient.webm", b"audio-bytes", "audio/webm")},
            )
            assert p_res.status_code == 200
            p_msg = p_res.json()["message"]
            assert p_msg["original_text"] == "Aap kaise ho?"
            assert p_msg["translated_text"] == "ನೀವು ಹೇಗಿದ್ದೀರಾ?"
            assert p_msg["source_language"] == "hi-IN"
            assert p_msg["target_language"] == "kn-IN"
            assert p_msg["audio_base64"] is None  # no auto-TTS
            conv_id = p_msg["conversation_id"]

            # Direction 2: Doctor speaks Kannada -> Patient receives Hindi
            d_res = client.post(
                "/api/voice/turn-audio",
                data={
                    "speaker": "doctor",
                    "source_language": "kn-IN",
                    "target_language": "hi-IN",
                    "conversation_id": str(conv_id),
                },
                files={"audio": ("doctor.webm", b"audio-bytes", "audio/webm")},
            )
            assert d_res.status_code == 200
            d_msg = d_res.json()["message"]
            assert d_msg["original_text"] == "ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ"
            assert d_msg["translated_text"] == "मैं ठीक हूँ"
            assert d_msg["source_language"] == "kn-IN"
            assert d_msg["target_language"] == "hi-IN"

            # Explicit TTS speaks translated_text in target_language
            tts_res = client.post(
                "/api/voice/tts",
                json={"text": p_msg["translated_text"], "language_code": p_msg["target_language"]},
            )
            assert tts_res.status_code == 200
            tts_call = [c for c in captured_calls if c["url"].endswith("/text-to-speech")][-1]
            assert tts_call["json"]["text"] == "ನೀವು ಹೇಗಿದ್ದೀರಾ?"
            assert tts_call["json"]["language_code"] == "kn-IN"


def test_translation_failure_preserves_recognized_speech(client: TestClient):
    """If translation fails after STT, original recognized text and clear error are returned."""
    from unittest.mock import AsyncMock, MagicMock

    async def fake_post(url, headers=None, files=None, data=None, json=None):
        resp = MagicMock()
        if url.endswith("/speech-to-text"):
            resp.status_code = 200
            resp.json.return_value = {"transcript": "Aap kaise ho?", "language_code": "hi-IN"}
            return resp
        resp.status_code = 503
        resp.text = "Translate service unavailable"
        return resp

    mock_client = AsyncMock()
    mock_client.post.side_effect = fake_post
    mock_client.__aenter__.return_value = mock_client
    mock_client.__aexit__.return_value = None

    with patch.dict(os.environ, {"SARVAM_API_KEY": "mock-key-no-real-calls"}):
        client.put("/api/settings", json={"mode_preference": "live"})
        with patch("services.sarvam_service.httpx.AsyncClient", return_value=mock_client):
            res = client.post(
                "/api/voice/turn-audio",
                data={
                    "speaker": "patient",
                    "source_language": "hi-IN",
                    "target_language": "kn-IN",
                },
                files={"audio": ("patient.webm", b"audio-bytes", "audio/webm")},
            )
            assert res.status_code == 200
            body = res.json()
            assert body["message"]["original_text"] == "Aap kaise ho?"
            assert body["message"]["translated_text"] == "Aap kaise ho?"
            assert "Sarvam Translate error" in body["translation_error"]


def test_unsupported_language_code_rejected(client: TestClient):
    """Unsupported source or target language codes must be rejected with 400."""
    res = client.post(
        "/api/voice/translate",
        json={
            "text": "Hello",
            "source_language_code": "xx-XX",
            "target_language_code": "kn-IN",
        },
    )
    assert res.status_code == 400
    assert "Unsupported" in res.json()["detail"]


def test_stt_normalizes_webm_codecs_opus_mime_type(client: TestClient):
    """
    Browser MediaRecorder sends 'audio/webm;codecs=opus'.
    Backend must preserve original bytes and forward 'audio/webm' with '.webm' filename.
    """
    from unittest.mock import AsyncMock, MagicMock

    captured_files = []

    async def fake_post(url, headers=None, files=None, data=None, json=None):
        captured_files.append(files)
        resp = MagicMock()
        resp.status_code = 200
        resp.json.return_value = {"transcript": "Aap kaise ho?", "language_code": "hi-IN"}
        return resp

    mock_client = AsyncMock()
    mock_client.post.side_effect = fake_post
    mock_client.__aenter__.return_value = mock_client
    mock_client.__aexit__.return_value = None

    sample_bytes = b"\x1a\x45\xdf\xa3fake-webm-opus-bytes"
    with patch.dict(os.environ, {"SARVAM_API_KEY": "mock-key-no-real-calls"}):
        client.put("/api/settings", json={"mode_preference": "live"})
        with patch("services.sarvam_service.httpx.AsyncClient", return_value=mock_client):
            res = client.post(
                "/api/voice/stt",
                files={"audio": ("recording.webm", sample_bytes, "audio/webm;codecs=opus")},
                data={"language_code": "hi-IN"},
            )
            assert res.status_code == 200
            assert res.json()["transcript"] == "Aap kaise ho?"
            forwarded_name, forwarded_bytes, forwarded_mime = captured_files[0]["file"]
            assert forwarded_name.endswith(".webm")
            assert forwarded_bytes == sample_bytes
            assert forwarded_mime == "audio/webm"


def _make_pcm_wav_bytes(duration_sec: float, sample_rate: int = 16000) -> bytes:
    import io
    import wave

    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(b"\x00\x00" * int(sample_rate * duration_sec))
    return buf.getvalue()


def test_wav_pcm_stt_accepted_and_over_30s_rejected(client: TestClient):
    """Valid 16 kHz PCM WAV <= 30s forwards audio/wav; WAV > 30s is rejected with 400."""
    from unittest.mock import AsyncMock, MagicMock

    captured_files = []

    async def fake_post(url, headers=None, files=None, data=None, json=None):
        captured_files.append(files)
        resp = MagicMock()
        resp.status_code = 200
        resp.json.return_value = {"transcript": "ನನಗೆ ಜ್ವರ ಇದೆ", "language_code": "kn-IN"}
        return resp

    mock_client = AsyncMock()
    mock_client.post.side_effect = fake_post
    mock_client.__aenter__.return_value = mock_client
    mock_client.__aexit__.return_value = None

    valid_wav = _make_pcm_wav_bytes(20.0)
    too_long_wav = _make_pcm_wav_bytes(31.0)

    with patch.dict(os.environ, {"SARVAM_API_KEY": "mock-key-no-real-calls"}):
        client.put("/api/settings", json={"mode_preference": "live"})
        with patch("services.sarvam_service.httpx.AsyncClient", return_value=mock_client):
            ok_res = client.post(
                "/api/voice/stt",
                files={"audio": ("recording.wav", valid_wav, "audio/wav")},
                data={"language_code": "kn-IN"},
            )
            assert ok_res.status_code == 200
            assert ok_res.json()["transcript"] == "ನನಗೆ ಜ್ವರ ಇದೆ"
            forwarded_name, forwarded_bytes, forwarded_mime = captured_files[0]["file"]
            assert forwarded_name.endswith(".wav")
            assert forwarded_bytes == valid_wav
            assert forwarded_mime == "audio/wav"

            bad_res = client.post(
                "/api/voice/stt",
                files={"audio": ("too_long.wav", too_long_wav, "audio/wav")},
                data={"language_code": "kn-IN"},
            )
            assert bad_res.status_code == 400
            assert "30-second" in bad_res.json()["detail"]


def test_demo_mode_supports_all_11_languages_and_tts(client: TestClient):
    """Verify Demo Mode exact-match translations across all 11 languages and Demo TTS."""
    from services.sarvam_service import _DEMO_ENGLISH_TRANSLATIONS

    for lang_code, phrases in _DEMO_ENGLISH_TRANSLATIONS.items():
        first_phrase, expected_en = next(iter(phrases.items()))
        res = client.post(
            "/api/voice/translate",
            json={
                "text": first_phrase,
                "source_language_code": lang_code,
                "target_language_code": "en-IN",
            },
        )
        assert res.status_code == 200
        assert res.json()["translated_text"] == expected_en
        assert res.json()["is_demo"] is True

    # Bidirectional Hindi <-> Kannada Demo Mode
    hi_to_kn = client.post(
        "/api/voice/translate",
        json={
            "text": "मुझे कल से बुखार और सिरदर्द है।",
            "source_language_code": "hi-IN",
            "target_language_code": "kn-IN",
        },
    )
    assert hi_to_kn.status_code == 200
    assert hi_to_kn.json()["translated_text"] == "ನನಗೆ ನಿನ್ನೆಯಿಂದ ಜ್ವರ ಮತ್ತು ತಲೆನೋವು ಇದೆ."

    # Demo TTS across multiple target languages
    for target_lang in ("hi-IN", "kn-IN", "ta-IN"):
        tts_res = client.post(
            "/api/voice/tts",
            json={"text": "Test message", "language_code": target_lang},
        )
        assert tts_res.status_code == 200
        assert tts_res.json()["use_browser_tts"] is True
        assert tts_res.json()["language_code"] == target_lang


def test_live_tts_empty_audio_returns_clear_error(client: TestClient):
    """If Live Sarvam TTS returns an empty audios list, backend raises 502 with clear message."""
    from unittest.mock import AsyncMock, MagicMock

    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = {"request_id": "req_1", "audios": []}

    mock_client = AsyncMock()
    mock_client.post.return_value = mock_resp
    mock_client.__aenter__.return_value = mock_client
    mock_client.__aexit__.return_value = None

    with patch.dict(os.environ, {"SARVAM_API_KEY": "mock-key-no-real-calls"}):
        client.put("/api/settings", json={"mode_preference": "live"})
        with patch("services.sarvam_service.httpx.AsyncClient", return_value=mock_client):
            res = client.post(
                "/api/voice/tts",
                json={"text": "ನಮಸ್ಕಾರ", "language_code": "kn-IN"},
            )
            assert res.status_code == 502
            assert "empty audio" in res.json()["detail"].lower()
