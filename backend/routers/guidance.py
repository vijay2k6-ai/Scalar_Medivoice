from fastapi import APIRouter, HTTPException
from schemas import GuidanceAskRequest
from services.clinical_service import GUIDANCE_TOPICS, answer_guidance_question
from services.sarvam_service import SarvamServiceError, sarvam_service
from services.settings_service import get_mode_preference

router = APIRouter(prefix="/api/guidance", tags=["guidance"])


@router.get("/topics")
async def get_guidance_topics(language_code: str = "en-IN"):
    pref = get_mode_preference()
    mode = sarvam_service.resolve_mode(pref)
    topics_out = []
    for topic in GUIDANCE_TOPICS:
        answer = topic["answer_en"]
        title = topic["title"]
        summary = topic["summary"]
        if language_code != "en-IN":
            try:
                tr_ans = await sarvam_service.translate(
                    text=answer,
                    source_language_code="en-IN",
                    target_language_code=language_code,
                    mode_preference=pref,
                )
                answer = tr_ans["translated_text"]
                tr_title = await sarvam_service.translate(
                    text=title,
                    source_language_code="en-IN",
                    target_language_code=language_code,
                    mode_preference=pref,
                )
                title = tr_title["translated_text"]
            except SarvamServiceError:
                pass
        topics_out.append(
            {
                "id": topic["id"],
                "title": title,
                "summary": summary,
                "answer": answer,
                "language_code": language_code,
            }
        )
    return {
        "topics": topics_out,
        "disclaimer": "General hospital workflow guidance only — not medical advice or clinical diagnosis.",
        "mode": mode,
        "is_demo": mode == "demo",
    }


@router.post("/ask")
async def ask_guidance(payload: GuidanceAskRequest):
    pref = get_mode_preference()
    question_en = payload.question
    if payload.language_code != "en-IN":
        try:
            tr_q = await sarvam_service.translate(
                text=payload.question,
                source_language_code=payload.language_code,
                target_language_code="en-IN",
                mode_preference=pref,
            )
            question_en = tr_q["translated_text"]
        except SarvamServiceError:
            pass

    answer_en = answer_guidance_question(question_en)
    answer_localized = answer_en
    mode = sarvam_service.resolve_mode(pref)
    is_demo = mode == "demo"

    if payload.language_code != "en-IN":
        try:
            tr_a = await sarvam_service.translate(
                text=answer_en,
                source_language_code="en-IN",
                target_language_code=payload.language_code,
                mode_preference=pref,
            )
            answer_localized = tr_a["translated_text"]
            mode = tr_a["mode"]
            is_demo = tr_a["is_demo"]
        except SarvamServiceError as exc:
            raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    tts_res = {"audio_base64": None, "use_browser_tts": True}
    if payload.generate_audio:
        try:
            tts_res = await sarvam_service.text_to_speech(
                text=answer_localized,
                language_code=payload.language_code,
                mode_preference=pref,
            )
        except SarvamServiceError:
            pass

    return {
        "question": payload.question,
        "answer": answer_localized,
        "answer_english": answer_en,
        "language_code": payload.language_code,
        "audio_base64": tts_res.get("audio_base64"),
        "use_browser_tts": tts_res.get("use_browser_tts", True),
        "disclaimer": "General hospital workflow guidance only — not medical advice.",
        "mode": mode,
        "is_demo": is_demo,
    }
