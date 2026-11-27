from fastapi import APIRouter
from schemas import EmergencyReportRequest
from services.clinical_service import detect_emergency_indicators
from services.sarvam_service import SarvamServiceError, sarvam_service
from services.settings_service import get_all_settings, get_mode_preference

router = APIRouter(prefix="/api/emergency", tags=["emergency"])


@router.post("/report")
async def report_emergency(payload: EmergencyReportRequest):
    pref = get_mode_preference()
    settings = get_all_settings()

    translated_text = payload.symptoms_text
    translated_allergies = payload.known_allergies
    mode = sarvam_service.resolve_mode(pref)
    is_demo = mode == "demo"
    translation_error = None

    if payload.source_language != payload.target_language:
        try:
            tr = await sarvam_service.translate(
                text=payload.symptoms_text,
                source_language_code=payload.source_language,
                target_language_code=payload.target_language,
                mode_preference=pref,
            )
            translated_text = tr["translated_text"]
            mode = tr["mode"]
            is_demo = tr["is_demo"]

            if payload.known_allergies.strip():
                tr_allergy = await sarvam_service.translate(
                    text=payload.known_allergies,
                    source_language_code=payload.source_language,
                    target_language_code=payload.target_language,
                    mode_preference=pref,
                )
                translated_allergies = tr_allergy["translated_text"]
        except SarvamServiceError as exc:
            translation_error = exc.message

    combined_for_check = f"{payload.symptoms_text} {translated_text}"
    indicators = detect_emergency_indicators(combined_for_check, payload.known_allergies)

    return {
        "patient_name": payload.patient_name or "Not specified",
        "original_text": payload.symptoms_text,
        "translated_text": translated_text,
        "source_language": payload.source_language,
        "target_language": payload.target_language,
        "known_allergies": payload.known_allergies,
        "translated_allergies": translated_allergies,
        "emergency_contact_number": settings.get("emergency_contact_number", "112"),
        "emergency_hospital_name": settings.get("emergency_hospital_name", "Emergency Desk"),
        "translation_error": translation_error,
        "mode": mode,
        "is_demo": is_demo,
        **indicators,
    }
