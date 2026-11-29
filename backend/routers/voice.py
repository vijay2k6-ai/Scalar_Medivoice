import io
import wave
from typing import Optional
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from database import get_db, utc_now
from schemas import TTSRequest, TranslateRequest, VoiceTurnTextRequest
from services.sarvam_service import (
    MAX_LIVE_AUDIO_BYTES,
    MAX_LIVE_AUDIO_SECONDS,
    SarvamServiceError,
    sarvam_service,
)
from services.settings_service import get_mode_preference

router = APIRouter(prefix="/api/voice", tags=["voice"])

MAX_AUDIO_BYTES = 10 * 1024 * 1024  # 10 MB limit


def _validate_audio_upload(
    content: bytes,
    duration_seconds: Optional[float],
    active_mode: str,
) -> None:
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded audio file is empty.")
    if len(content) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="Audio file exceeds 10 MB limit.")
    if duration_seconds is not None and duration_seconds > MAX_LIVE_AUDIO_SECONDS:
        raise HTTPException(
            status_code=400,
            detail=f"Audio recording exceeds {MAX_LIVE_AUDIO_SECONDS}-second limit.",
        )
    if content[:4] == b"RIFF":
        try:
            with wave.open(io.BytesIO(content), "rb") as wav:
                rate = wav.getframerate()
                if rate > 0 and (wav.getnframes() / rate) > MAX_LIVE_AUDIO_SECONDS:
                    raise HTTPException(
                        status_code=400,
                        detail=f"WAV audio duration exceeds {MAX_LIVE_AUDIO_SECONDS}-second limit.",
                    )
        except wave.Error:
            pass
    if active_mode == "live" and len(content) > MAX_LIVE_AUDIO_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"Live Mode audio exceeds {MAX_LIVE_AUDIO_BYTES // 1024} KB limit for {MAX_LIVE_AUDIO_SECONDS}s recordings.",
        )


@router.post("/stt")
async def speech_to_text(
    audio: UploadFile = File(...),
    language_code: Optional[str] = Form(default=None),
    duration_seconds: Optional[float] = Form(default=None),
):
    content = await audio.read()
    pref = get_mode_preference()
    active_mode = sarvam_service.resolve_mode(pref)
    _validate_audio_upload(content, duration_seconds, active_mode)
    try:
        return await sarvam_service.speech_to_text(
            audio_bytes=content,
            filename=audio.filename or "recording.webm",
            content_type=audio.content_type or "audio/webm",
            language_code=language_code,
            mode_preference=pref,
        )
    except SarvamServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/translate")
async def translate_text(payload: TranslateRequest):
    pref = get_mode_preference()
    try:
        return await sarvam_service.translate(
            text=payload.text,
            source_language_code=payload.source_language_code,
            target_language_code=payload.target_language_code,
            mode_preference=pref,
        )
    except SarvamServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/tts")
async def text_to_speech(payload: TTSRequest):
    pref = get_mode_preference()
    try:
        return await sarvam_service.text_to_speech(
            text=payload.text,
            language_code=payload.language_code,
            speaker=payload.speaker,
            mode_preference=pref,
        )
    except SarvamServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


def _save_turn_to_db(
    conversation_id: Optional[int],
    speaker: str,
    original_text: str,
    translated_text: str,
    source_language: str,
    target_language: str,
    audio_base64: Optional[str],
    mode: str,
    is_demo: bool,
) -> dict:
    now = utc_now()
    with get_db() as conn:
        if conversation_id is None:
            title = f"Consultation ({source_language} ↔ {target_language})"
            cur = conn.execute(
                """
                INSERT INTO conversations (title, patient_language, doctor_language, mode, is_demo, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    title,
                    source_language if speaker == "patient" else target_language,
                    target_language if speaker == "patient" else source_language,
                    mode,
                    1 if is_demo else 0,
                    now,
                    now,
                ),
            )
            conversation_id = cur.lastrowid
        else:
            conn.execute(
                "UPDATE conversations SET updated_at = ? WHERE id = ?",
                (now, conversation_id),
            )

        cur = conn.execute(
            """
            INSERT INTO conversation_messages (
                conversation_id, speaker, original_text, translated_text,
                source_language, target_language, audio_base64, is_demo, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                conversation_id,
                speaker,
                original_text,
                translated_text,
                source_language,
                target_language,
                audio_base64,
                1 if is_demo else 0,
                now,
            ),
        )
        msg_id = cur.lastrowid

    return {
        "id": msg_id,
        "conversation_id": conversation_id,
        "speaker": speaker,
        "original_text": original_text,
        "translated_text": translated_text,
        "source_language": source_language,
        "target_language": target_language,
        "audio_base64": audio_base64,
        "is_demo": is_demo,
        "created_at": now,
    }


@router.post("/turn-text")
async def process_text_turn(payload: VoiceTurnTextRequest):
    pref = get_mode_preference()
    active_mode = sarvam_service.resolve_mode(pref)
    translation_error = None
    demo_note = None
    provider = None
    translated_text = payload.text
    is_demo = active_mode == "demo"
    mode = active_mode

    try:
        tr = await sarvam_service.translate(
            text=payload.text,
            source_language_code=payload.source_language,
            target_language_code=payload.target_language,
            mode_preference=pref,
        )
        translated_text = tr["translated_text"]
        mode = tr["mode"]
        is_demo = tr["is_demo"]
        demo_note = tr.get("demo_note")
        provider = tr.get("provider")
    except SarvamServiceError as exc:
        translation_error = exc.message

    tts_res = {"audio_base64": None, "use_browser_tts": True}
    if payload.generate_audio and not translation_error:
        try:
            tts_res = await sarvam_service.text_to_speech(
                text=translated_text,
                language_code=payload.target_language,
                mode_preference=pref,
            )
        except SarvamServiceError as exc:
            translation_error = exc.message

    saved = _save_turn_to_db(
        conversation_id=payload.conversation_id,
        speaker=payload.speaker,
        original_text=payload.text,
        translated_text=translated_text,
        source_language=payload.source_language,
        target_language=payload.target_language,
        audio_base64=tts_res.get("audio_base64"),
        mode=mode,
        is_demo=is_demo,
    )
    return {
        "message": saved,
        "use_browser_tts": tts_res.get("use_browser_tts", True),
        "mode": mode,
        "is_demo": is_demo,
        "demo_note": demo_note,
        "translation_error": translation_error,
        "provider": provider,
    }


@router.post("/turn-audio")
async def process_audio_turn(
    audio: UploadFile = File(...),
    speaker: str = Form(default="patient"),
    source_language: str = Form(default="hi-IN"),
    target_language: str = Form(default="en-IN"),
    conversation_id: Optional[int] = Form(default=None),
    generate_audio: bool = Form(default=False),
    duration_seconds: Optional[float] = Form(default=None),
):
    content = await audio.read()
    pref = get_mode_preference()
    active_mode = sarvam_service.resolve_mode(pref)
    _validate_audio_upload(content, duration_seconds, active_mode)
    try:
        stt_res = await sarvam_service.speech_to_text(
            audio_bytes=content,
            filename=audio.filename or "recording.webm",
            content_type=audio.content_type or "audio/webm",
            language_code=source_language,
            mode_preference=pref,
        )
    except SarvamServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    transcript = stt_res.get("transcript", "").strip()
    if not transcript:
        raise HTTPException(status_code=422, detail="No speech detected in audio.")

    translated_text = transcript
    mode = stt_res.get("mode", active_mode)
    is_demo = stt_res.get("is_demo", active_mode == "demo")
    demo_note = None
    provider = stt_res.get("provider")
    translation_error = None

    try:
        tr_res = await sarvam_service.translate(
            text=transcript,
            source_language_code=source_language,
            target_language_code=target_language,
            mode_preference=pref,
        )
        translated_text = tr_res["translated_text"]
        mode = tr_res["mode"]
        is_demo = tr_res["is_demo"]
        demo_note = tr_res.get("demo_note")
        provider = tr_res.get("provider")
    except SarvamServiceError as exc:
        translation_error = exc.message

    tts_res = {"audio_base64": None, "use_browser_tts": True}
    if generate_audio and not translation_error:
        try:
            tts_res = await sarvam_service.text_to_speech(
                text=translated_text,
                language_code=target_language,
                mode_preference=pref,
            )
        except SarvamServiceError as exc:
            translation_error = exc.message

    saved = _save_turn_to_db(
        conversation_id=conversation_id,
        speaker=speaker,
        original_text=transcript,
        translated_text=translated_text,
        source_language=source_language,
        target_language=target_language,
        audio_base64=tts_res.get("audio_base64"),
        mode=mode,
        is_demo=is_demo,
    )
    return {
        "message": saved,
        "use_browser_tts": tts_res.get("use_browser_tts", True),
        "mode": mode,
        "is_demo": is_demo,
        "demo_note": demo_note,
        "stt_note": stt_res.get("note"),
        "translation_error": translation_error,
        "provider": provider,
    }
