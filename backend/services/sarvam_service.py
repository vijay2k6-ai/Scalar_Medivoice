import os
from typing import Any, Optional
import httpx

SARVAM_BASE_URL = "https://api.sarvam.ai"

SUPPORTED_LANGUAGES = [
    {"code": "en-IN", "name": "English (India)", "native": "English", "tts_speaker": "shubh"},
    {"code": "hi-IN", "name": "Hindi", "native": "हिन्दी", "tts_speaker": "shubh"},
    {"code": "bn-IN", "name": "Bengali", "native": "বাংলা", "tts_speaker": "shubh"},
    {"code": "ta-IN", "name": "Tamil", "native": "தமிழ்", "tts_speaker": "shubh"},
    {"code": "te-IN", "name": "Telugu", "native": "తెలుగు", "tts_speaker": "shubh"},
    {"code": "kn-IN", "name": "Kannada", "native": "ಕನ್ನಡ", "tts_speaker": "shubh"},
    {"code": "ml-IN", "name": "Malayalam", "native": "മലയാളം", "tts_speaker": "shubh"},
    {"code": "mr-IN", "name": "Marathi", "native": "मराठी", "tts_speaker": "shubh"},
    {"code": "gu-IN", "name": "Gujarati", "native": "ગુજરાતી", "tts_speaker": "shubh"},
    {"code": "pa-IN", "name": "Punjabi", "native": "ਪੰਜਾਬੀ", "tts_speaker": "shubh"},
    {"code": "od-IN", "name": "Odia", "native": "ଓଡ଼ିଆ", "tts_speaker": "shubh"},
]

LANGUAGE_MAP = {lang["code"]: lang for lang in SUPPORTED_LANGUAGES}

# Clearly labeled simulated healthcare phrases for Demo Mode (when no API key is used)
DEMO_PHRASE_TRANSLATIONS: dict[tuple[str, str], dict[str, str]] = {
    ("hi-IN", "en-IN"): {
        "मुझे कल से बुखार और सिरदर्द है।": "I have had a fever and headache since yesterday.",
        "मुझे पेनिसिलिन से एलर्जी है।": "I am allergic to Penicillin.",
        "कृपया मुझे सामान्य चिकित्सा विभाग में अपॉइंटमेंट दें।": "Please book me an appointment in the General Medicine department.",
    },
    ("en-IN", "hi-IN"): {
        "Please take a deep breath and tell me where it hurts.": "कृपया गहरी सांस लें और बताएं कि दर्द कहाँ हो रहा है।",
        "Are you currently taking any medications?": "क्या आप वर्तमान में कोई दवा ले रहे हैं?",
        "Your appointment has been noted in the demo system.": "आपकी अपॉइंटमेंट डेमो सिस्टम में दर्ज कर ली गई है।",
    },
}


class SarvamServiceError(Exception):
    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class SarvamAIService:
    def __init__(self) -> None:
        self.base_url = SARVAM_BASE_URL

    def has_api_key(self) -> bool:
        return bool(os.getenv("SARVAM_API_KEY", "").strip())

    def resolve_mode(self, mode_preference: str = "auto") -> str:
        if mode_preference == "demo":
            return "demo"
        if self.has_api_key():
            return "live"
        return "demo"

    def _headers(self) -> dict[str, str]:
        api_key = os.getenv("SARVAM_API_KEY", "").strip()
        if not api_key:
            raise SarvamServiceError("SARVAM_API_KEY is not configured.", status_code=400)
        return {"api-subscription-key": api_key}

    async def speech_to_text(
        self,
        audio_bytes: bytes,
        filename: str = "recording.webm",
        content_type: str = "audio/webm",
        language_code: Optional[str] = None,
        mode_preference: str = "auto",
    ) -> dict[str, Any]:
        active_mode = self.resolve_mode(mode_preference)
        if active_mode == "demo":
            lang = language_code if language_code in LANGUAGE_MAP else "hi-IN"
            sample_by_lang = {
                "hi-IN": "मुझे कल से बुखार और सिरदर्द है।",
                "ta-IN": "எனக்கு நேற்று முதல் காய்ச்சலும் தலைவலியும் உள்ளது.",
                "bn-IN": "গতকাল থেকে আমার জ্বর ও মাথাব্যথা হচ্ছে।",
                "te-IN": "నాకు నిన్నటి నుండి జ్వరం మరియు తలనొప్పి ఉంది.",
                "en-IN": "I have had a fever and headache since yesterday.",
            }
            transcript = sample_by_lang.get(
                lang, "I have had a mild fever and cough since yesterday."
            )
            return {
                "transcript": transcript,
                "language_code": lang,
                "mode": "demo",
                "is_demo": True,
                "provider": "demo-simulator",
                "note": "Simulated speech recognition (Demo Mode — no SARVAM_API_KEY active).",
            }

        files = {"file": (filename, audio_bytes, content_type)}
        data: dict[str, str] = {
            "model": "saaras:v4",
            "mode": "transcribe",
        }
        if language_code and language_code != "auto":
            data["language_code"] = language_code

        async with httpx.AsyncClient(timeout=30.0) as client:
            try:
                resp = await client.post(
                    f"{self.base_url}/speech-to-text",
                    headers=self._headers(),
                    files=files,
                    data=data,
                )
            except httpx.RequestError as exc:
                raise SarvamServiceError(
                    f"Unable to reach Sarvam STT service: {exc}", status_code=503
                ) from exc

        if resp.status_code >= 400:
            raise SarvamServiceError(
                f"Sarvam STT error ({resp.status_code}): {resp.text[:300]}",
                status_code=resp.status_code,
            )

        payload = resp.json()
        return {
            "transcript": payload.get("transcript", ""),
            "language_code": payload.get("language_code") or language_code or "auto",
            "request_id": payload.get("request_id"),
            "mode": "live",
            "is_demo": False,
            "provider": "sarvam-ai",
        }

    async def translate(
        self,
        text: str,
        source_language_code: str,
        target_language_code: str,
        mode_preference: str = "auto",
    ) -> dict[str, Any]:
        if source_language_code == target_language_code:
            active_mode = self.resolve_mode(mode_preference)
            return {
                "translated_text": text,
                "source_language_code": source_language_code,
                "target_language_code": target_language_code,
                "mode": active_mode,
                "is_demo": active_mode == "demo",
                "provider": "passthrough",
            }

        active_mode = self.resolve_mode(mode_preference)
        if active_mode == "demo":
            exact = DEMO_PHRASE_TRANSLATIONS.get(
                (source_language_code, target_language_code), {}
            ).get(text.strip())
            if exact:
                translated = exact
            else:
                target_name = LANGUAGE_MAP.get(target_language_code, {}).get(
                    "name", target_language_code
                )
                translated = f"[Demo Translation → {target_name}] {text}"
            return {
                "translated_text": translated,
                "source_language_code": source_language_code,
                "target_language_code": target_language_code,
                "mode": "demo",
                "is_demo": True,
                "provider": "demo-simulator",
            }

        body = {
            "input": text[:2000],
            "source_language_code": source_language_code,
            "target_language_code": target_language_code,
            "model": "sarvam-translate:v1",
        }

        async with httpx.AsyncClient(timeout=20.0) as client:
            try:
                resp = await client.post(
                    f"{self.base_url}/translate",
                    headers={**self._headers(), "Content-Type": "application/json"},
                    json=body,
                )
            except httpx.RequestError as exc:
                raise SarvamServiceError(
                    f"Unable to reach Sarvam Translate service: {exc}", status_code=503
                ) from exc

        if resp.status_code >= 400:
            raise SarvamServiceError(
                f"Sarvam Translate error ({resp.status_code}): {resp.text[:300]}",
                status_code=resp.status_code,
            )

        payload = resp.json()
        return {
            "translated_text": payload.get("translated_text", ""),
            "source_language_code": payload.get("source_language_code", source_language_code),
            "target_language_code": target_language_code,
            "request_id": payload.get("request_id"),
            "mode": "live",
            "is_demo": False,
            "provider": "sarvam-ai",
        }

    async def text_to_speech(
        self,
        text: str,
        language_code: str,
        speaker: Optional[str] = None,
        mode_preference: str = "auto",
    ) -> dict[str, Any]:
        active_mode = self.resolve_mode(mode_preference)
        if active_mode == "demo":
            return {
                "audio_base64": None,
                "mime_type": None,
                "use_browser_tts": True,
                "language_code": language_code,
                "mode": "demo",
                "is_demo": True,
                "provider": "demo-browser-tts",
            }

        default_speaker = LANGUAGE_MAP.get(language_code, {}).get("tts_speaker", "shubh")
        body = {
            "text": text[:2500],
            "language_code": language_code,
            "model": "bulbul:v3",
            "speaker": speaker or default_speaker,
        }

        async with httpx.AsyncClient(timeout=25.0) as client:
            try:
                resp = await client.post(
                    f"{self.base_url}/text-to-speech",
                    headers={**self._headers(), "Content-Type": "application/json"},
                    json=body,
                )
            except httpx.RequestError as exc:
                raise SarvamServiceError(
                    f"Unable to reach Sarvam TTS service: {exc}", status_code=503
                ) from exc

        if resp.status_code >= 400:
            raise SarvamServiceError(
                f"Sarvam TTS error ({resp.status_code}): {resp.text[:300]}",
                status_code=resp.status_code,
            )

        payload = resp.json()
        audios = payload.get("audios") or []
        audio_b64 = audios[0] if audios else None
        return {
            "audio_base64": audio_b64,
            "mime_type": "audio/wav" if audio_b64 else None,
            "use_browser_tts": audio_b64 is None,
            "language_code": language_code,
            "request_id": payload.get("request_id"),
            "mode": "live",
            "is_demo": False,
            "provider": "sarvam-ai",
        }


sarvam_service = SarvamAIService()
