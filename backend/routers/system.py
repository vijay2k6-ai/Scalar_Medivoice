from fastapi import APIRouter
from schemas import SettingsUpdate
from services.sarvam_service import SUPPORTED_LANGUAGES, sarvam_service
from services.settings_service import get_all_settings, update_settings

router = APIRouter(prefix="/api", tags=["system"])


@router.get("/status")
async def get_status():
    settings = get_all_settings()
    pref = settings.get("mode_preference", "auto")
    has_key = sarvam_service.has_api_key()
    active_mode = sarvam_service.resolve_mode(pref)
    return {
        "app_name": "MediVoice AI",
        "tagline": "Every Language Deserves Healthcare.",
        "active_mode": active_mode,
        "mode_preference": pref,
        "sarvam_configured": has_key,
        "is_demo": active_mode == "demo",
        "wispr_flow": {
            "integrated": False,
            "reason": (
                "Wispr Flow Developer API requires gated organization approval (platform.wisprflow.ai). "
                "MediVoice AI uses browser MediaRecorder + Sarvam AI for voice capture and processing."
            ),
        },
    }


@router.get("/languages")
async def get_languages():
    return {"languages": SUPPORTED_LANGUAGES}


@router.get("/settings")
async def read_settings():
    settings = get_all_settings()
    return {
        "settings": settings,
        "sarvam_configured": sarvam_service.has_api_key(),
        "active_mode": sarvam_service.resolve_mode(settings.get("mode_preference", "auto")),
    }


@router.put("/settings")
async def write_settings(payload: SettingsUpdate):
    updates = payload.model_dump(exclude_none=True)
    updated = update_settings(updates)
    return {
        "settings": updated,
        "sarvam_configured": sarvam_service.has_api_key(),
        "active_mode": sarvam_service.resolve_mode(updated.get("mode_preference", "auto")),
    }
