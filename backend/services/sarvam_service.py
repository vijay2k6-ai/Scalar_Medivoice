import os
from typing import Any, Optional
import httpx

SARVAM_BASE_URL = "https://api.sarvam.ai"

# Credit-conservation limits enforced on backend
MAX_TRANSLATE_CHARS = 500
MAX_TTS_CHARS = 300
MAX_LIVE_AUDIO_SECONDS = 30
MAX_LIVE_AUDIO_BYTES = 2 * 1024 * 1024  # 2 MB ceiling for 30s WAV/WebM audio in Live Mode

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

# Clearly labeled simulated healthcare phrases for Demo Mode (when no API key is used).
# IMPORTANT: These are EXACT-MATCH overrides only. For all other input the translate()
# method returns the original text with a clear DEMO label — it never returns an
# unrelated translation.
_DEMO_ENGLISH_TRANSLATIONS: dict[str, dict[str, str]] = {
    "hi-IN": {
        "मुझे कल से बुखार और सिरदर्द है।": "I have had a fever and headache since yesterday.",
        "मेरे सीने में दर्द और सांस लेने में तकलीफ है।": "I have chest pain and difficulty breathing.",
        "मुझे पेनिसिलिन से एलर्जी है।": "I am allergic to Penicillin.",
        "मैं पहले से मधुमेह की दवा ले रहा हूँ।": "I am already taking diabetes medication.",
        "कृपया मुझे सामान्य चिकित्सा विभाग में अपॉइंटमेंट दें।": "Please book me an appointment in the General Medicine department.",
        "पंजीकरण काउंटर और फार्मेसी कहाँ है?": "Where are the registration counter and pharmacy?",
        "यह एक चिकित्सीय आपात स्थिति है, कृपया तुरंत डॉक्टर को बुलाएं।": "This is a medical emergency, please call a doctor immediately.",
        "आपको वायरल बुखार है, चिंता की कोई बात नहीं है।": "You have a viral fever, there is nothing to worry about.",
        "कृपया यह दवा दिन में दो बार भोजन के बाद लें।": "Please take this medicine twice a day after meals.",
        "हमें आपका रक्त परीक्षण और एक्स-रे कराना होगा।": "We need to do your blood test and X-ray.",
        "कृपया तीन दिन बाद फॉलो-अप जांच के लिए आएं।": "Please come back after three days for a follow-up checkup.",
    },
    "kn-IN": {
        "ನನಗೆ ನಿನ್ನೆಯಿಂದ ಜ್ವರ ಮತ್ತು ತಲೆನೋವು ಇದೆ.": "I have had a fever and headache since yesterday.",
        "ನನಗೆ ಪೆನಿಸಿಲಿನ್ ಅಲರ್ಜಿ ಇದೆ.": "I am allergic to Penicillin.",
        "ನನಗೆ ಹೊಟ್ಟೆ ನೋವು ಮತ್ತು ವಾಂತಿ ಇದೆ.": "I have stomach pain and vomiting.",
        "ದಯವಿಟ್ಟು ಸಾಮಾನ್ಯ ವೈದ್ಯಕೀಯ ವಿಭಾಗದಲ್ಲಿ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಮಾಡಿ.": "Please book an appointment in the General Medicine department.",
        "ನೋಂದಣಿ ಕೌಂಟರ್ ಮತ್ತು ಔಷಧಾಲಯ ಎಲ್ಲಿ ಇದೆ?": "Where is the registration counter and pharmacy?",
        "ದಯವಿಟ್ಟು ದಿನಕ್ಕೆ ಎರಡು ಬಾರಿ ಊಟದ ನಂತರ ಈ ಔಷಧಿ ತೆಗೆದುಕೊಳ್ಳಿ.": "Please take this medicine twice a day after meals.",
        "ನಿಮ್ಮ ರಕ್ತ ಪರೀಕ್ಷೆ ಮತ್ತು ಎಕ್ಸ್-ರೇ ಮಾಡಬೇಕಾಗುತ್ತದೆ.": "We need to do your blood test and X-ray.",
        "ದಯವಿಟ್ಟು ಮೂರು ದಿನಗಳ ನಂತರ ಫಾಲೋ-ಅಪ್‌ಗೆ ಬನ್ನಿ.": "Please come back after three days for a follow-up checkup.",
    },
    "ta-IN": {
        "எனக்கு நேற்று முதல் காய்ச்சலும் தலைவலியும் உள்ளது.": "I have had a fever and headache since yesterday.",
        "எனக்கு பெனிசிலின் அலர்ஜி உள்ளது.": "I am allergic to Penicillin.",
        "தயவுசெய்து எனக்கு மருத்துவ ஆலோசனை நேரம் பதிவு செய்யுங்கள்.": "Please book a medical consultation appointment for me.",
        "இந்த மருந்தை உணவுக்குப் பிறகு தினமும் இரண்டு முறை எடுத்துக்கொள்ளுங்கள்.": "Please take this medicine twice a day after meals.",
    },
    "te-IN": {
        "నాకు నిన్నటి నుండి జ్వరం మరియు తలనొప్పి ఉంది.": "I have had a fever and headache since yesterday.",
        "నాకు పెన్సిలిన్ అలెర్జీ ఉంది.": "I am allergic to Penicillin.",
        "దయచేసి నాకు జనరల్ మెడిసిన్ విభాగంలో అపాయింట్‌మెంట్ ఇవ్వండి.": "Please give me an appointment in the General Medicine department.",
        "దయచేసి భోజనం తర్వాత రోజుకు రెండుసార్లు ఈ మందు తీసుకోండి.": "Please take this medicine twice a day after meals.",
    },
    "ml-IN": {
        "എനിക്ക് ഇന്നലെ മുതൽ പനിയും തലവേദനയും ഉണ്ട്.": "I have had a fever and headache since yesterday.",
        "എനിക്ക് പെൻസിലിൻ അലർജി ഉണ്ട്.": "I am allergic to Penicillin.",
        "ദയവായി ഭക്ഷണത്തിന് ശേഷം ദിവസവും രണ്ടുതവണ ഈ മരുന്ന് കഴിക്കുക.": "Please take this medicine twice a day after meals.",
    },
    "bn-IN": {
        "গতকাল থেকে আমার জ্বর ও মাথাব্যথা হচ্ছে।": "I have had a fever and headache since yesterday.",
        "আমার পেনিসিলিনে অ্যালার্জি আছে।": "I am allergic to Penicillin.",
        "দয়া করে খাবারের পর দিনে দুবার এই ওষুধটি খান।": "Please take this medicine twice a day after meals.",
    },
    "mr-IN": {
        "मला काल पासून ताप आणि डोकेदुखी आहे.": "I have had a fever and headache since yesterday.",
        "मला पेनिसिलिनची ॲलर्जी आहे.": "I am allergic to Penicillin.",
        "कृपया जेवणानंतर दिवसातून दोनदा हे औषध घ्या.": "Please take this medicine twice a day after meals.",
    },
    "gu-IN": {
        "મને ગઈ કાલથી તાવ અને માથાનો દુઃખાવો છે.": "I have had a fever and headache since yesterday.",
        "મને પેનિસિલિનની એલર્જી છે.": "I am allergic to Penicillin.",
        "કૃપા કરીને જમ્યા પછી દિવસમાં બે વાર આ દવા લો.": "Please take this medicine twice a day after meals.",
    },
    "pa-IN": {
        "ਮੈਨੂੰ ਕੱਲ੍ਹ ਤੋਂ ਬੁਖਾਰ ਅਤੇ ਸਿਰ ਦਰਦ ਹੈ।": "I have had a fever and headache since yesterday.",
        "ਮੈਨੂੰ ਪੈਨਿਸਿਲਿਨ ਤੋਂ ਐਲਰਜੀ ਹੈ।": "I am allergic to Penicillin.",
        "ਕਿਰਪਾ ਕਰਕੇ ਭੋਜਨ ਤੋਂ ਬਾਅਦ ਦਿਨ ਵਿੱਚ ਦੋ ਵਾਰ ਇਹ ਦਵਾਈ ਲਓ।": "Please take this medicine twice a day after meals.",
    },
    "od-IN": {
        "ମୋତେ ଗତକାଲି ଠାରୁ ଜ୍ୱର ଏବଂ ମୁଣ୍ଡବିନ୍ଧା ହେଉଛି।": "I have had a fever and headache since yesterday.",
        "ମୋର ପେନିସିଲିନ୍ ଆଲର୍ଜି ଅଛି।": "I am allergic to Penicillin.",
        "ଦୟାକରି ଖାଇବା ପରେ ଦିନକୁ ଦୁଇଥର ଏହି ଔଷଧ ନିଅନ୍ତୁ।": "Please take this medicine twice a day after meals.",
    },
}

_DEMO_EN_TO_LANG: dict[tuple[str, str], str] = {
    ("en-IN", "hi-IN"): {},  # placeholder built below
}


def _build_demo_phrase_translations() -> dict[tuple[str, str], dict[str, str]]:
    table: dict[tuple[str, str], dict[str, str]] = {
        ("en-IN", "hi-IN"): {
            "Please take a deep breath and tell me where it hurts.": "कृपया गहरी सांस लें और बताएं कि दर्द कहाँ हो रहा है।",
            "Are you currently taking any medications?": "क्या आप वर्तमान में कोई दवा ले रहे हैं?",
            "Your appointment has been noted in the demo system.": "आपकी अपॉइंटमेंट डेमो सिस्टम में दर्ज कर ली गई है।",
            "Please take this medicine twice a day after meals.": "कृपया यह दवा दिन में दो बार भोजन के बाद लें।",
            "We need to do a blood test and an X-ray.": "हमें आपका रक्त परीक्षण और एक्स-रे कराना होगा।",
            "Please come back in three days for a follow-up.": "कृपया तीन दिन बाद फॉलो-अप जांच के लिए आएं।",
            "The registration desk is on the ground floor near the entrance.": "पंजीकरण डेस्क भूतल पर प्रवेश द्वार के पास है।",
        },
        ("en-IN", "kn-IN"): {
            "Please take a deep breath and tell me where it hurts.": "ದಯವಿಟ್ಟು ಆಳವಾಗಿ ಉಸಿರು ತೆಗೆದುಕೊಳ್ಳಿ ಮತ್ತು ಎಲ್ಲಿ ನೋವಾಗುತ್ತಿದೆ ಎಂದು ಹೇಳಿ.",
            "Are you currently taking any medications?": "ನೀವು ಪ್ರಸ್ತುತ ಯಾವುದೇ ಔಷಧಿಗಳನ್ನು ತೆಗೆದುಕೊಳ್ಳುತ್ತಿದ್ದೀರಾ?",
            "Please take this medicine twice a day after meals.": "ದಯವಿಟ್ಟು ದಿನಕ್ಕೆ ಎರಡು ಬಾರಿ ಊಟದ ನಂತರ ಈ ಔಷಧಿ ತೆಗೆದುಕೊಳ್ಳಿ.",
            "We need to do a blood test and an X-ray.": "ನಾವು ರಕ್ತ ಪರೀಕ್ಷೆ ಮತ್ತು ಎಕ್ಸ್-ರೇ ಮಾಡಬೇಕಾಗಿದೆ.",
            "Please come back in three days for a follow-up.": "ದಯವಿಟ್ಟು ಮೂರು ದಿನಗಳ ನಂತರ ಫಾಲೋ-ಅಪ್‌ಗೆ ಬನ್ನಿ.",
            "The registration desk is on the ground floor near the entrance.": "ನೋಂದಣಿ ಕೌಂಟರ್ ನೆಲ ಮಹಡಿಯ ಪ್ರವೇಶದ್ವಾರದ ಬಳಿ ಇದೆ.",
        },
        ("hi-IN", "kn-IN"): {
            "मुझे कल से बुखार और सिरदर्द है।": "ನನಗೆ ನಿನ್ನೆಯಿಂದ ಜ್ವರ ಮತ್ತು ತಲೆನೋವು ಇದೆ.",
            "मुझे पेनिसिलिन से एलर्जी है।": "ನನಗೆ ಪೆನಿಸಿಲಿನ್ ಅಲರ್ಜಿ ಇದೆ.",
            "कृपया यह दवा दिन में दो बार भोजन के बाद लें।": "ದಯವಿಟ್ಟು ದಿನಕ್ಕೆ ಎರಡು ಬಾರಿ ಊಟದ ನಂತರ ಈ ಔಷಧಿ ತೆಗೆದುಕೊಳ್ಳಿ.",
        },
        ("kn-IN", "hi-IN"): {
            "ನನಗೆ ನಿನ್ನೆಯಿಂದ ಜ್ವರ ಮತ್ತು ತಲೆನೋವು ಇದೆ.": "मुझे कल से बुखार और सिरदर्द है।",
            "ದಯವಿಟ್ಟು ದಿನಕ್ಕೆ ಎರಡು ಬಾರಿ ಊಟದ ನಂತರ ಈ ಔಷಧಿ ತೆಗೆದುಕೊಳ್ಳಿ.": "कृपया यह दवा दिन में दो बार भोजन के बाद लें।",
            "ದಯವಿಟ್ಟು ಮೂರು ದಿನಗಳ ನಂತರ ಫಾಲೋ-ಅಪ್‌ಗೆ ಬನ್ನಿ.": "कृपया तीन दिन बाद फॉलो-अप जांच के लिए आएं।",
        },
    }
    for lang_code, phrases in _DEMO_ENGLISH_TRANSLATIONS.items():
        table[(lang_code, "en-IN")] = dict(phrases)
        en_to_lang = table.setdefault(("en-IN", lang_code), {})
        for local_phrase, english_phrase in phrases.items():
            en_to_lang.setdefault(english_phrase, local_phrase)
    return table


DEMO_PHRASE_TRANSLATIONS: dict[tuple[str, str], dict[str, str]] = _build_demo_phrase_translations()

# Demo-mode STT: language-specific prompts shown when microphone is used in Demo Mode.
# These are ONLY used for the microphone voice-capture path; typed text is NEVER replaced.
DEMO_STT_SAMPLES: dict[str, str] = {
    "hi-IN": "मुझे कल से बुखार और सिरदर्द है।",
    "ta-IN": "எனக்கு நேற்று முதல் காய்ச்சலும் தலைவலியும் உள்ளது.",
    "bn-IN": "গতকাল থেকে আমার জ্বর ও মাথাব্যথা হচ্ছে।",
    "te-IN": "నాకు నిన్నటి నుండి జ్వరం మరియు తలనొప్పి ఉంది.",
    "kn-IN": "ನನಗೆ ನಿನ್ನೆಯಿಂದ ಜ್ವರ ಮತ್ತು ತಲೆನೋವು ಇದೆ.",
    "ml-IN": "എനിക്ക് ഇന്നലെ മുതൽ പനിയും തലവേദനയും ഉണ്ട്.",
    "mr-IN": "मला काल पासून ताप आणि डोकेदुखी आहे.",
    "gu-IN": "મને ગઈ કાલથી તાવ અને માથાનો દુઃખાવો છે.",
    "pa-IN": "ਮੈਨੂੰ ਕੱਲ੍ਹ ਤੋਂ ਬੁਖਾਰ ਅਤੇ ਸਿਰ ਦਰਦ ਹੈ।",
    "od-IN": "ମୋ ପେଟ ରାତ୍ରୀ ରୁ ଜ୍ୱର ଓ ମୁଣ୍ଡ ବ୍ୟଥା ଅଛି।",
    "en-IN": "I have had a mild fever and cough since yesterday.",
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

    def resolve_mode(self, mode_preference: str = "demo") -> str:
        # Demo Mode remains the default even when SARVAM_API_KEY is configured.
        # Live Mode activates ONLY when explicitly selected by the user.
        if mode_preference == "live" and self.has_api_key():
            return "live"
        return "demo"

    def _headers(self) -> dict[str, str]:
        api_key = os.getenv("SARVAM_API_KEY", "").strip()
        if not api_key:
            raise SarvamServiceError("SARVAM_API_KEY is not configured.", status_code=400)
        return {"api-subscription-key": api_key}

    @staticmethod
    def _normalize_audio_upload(filename: Optional[str], content_type: Optional[str]) -> tuple[str, str]:
        base_mime = (content_type or "audio/webm").split(";", 1)[0].strip().lower()
        if not base_mime or base_mime == "video/webm":
            base_mime = "audio/webm"
        ext_map = {
            "audio/webm": ".webm",
            "audio/ogg": ".ogg",
            "audio/wav": ".wav",
            "audio/wave": ".wav",
            "audio/x-wav": ".wav",
            "audio/mpeg": ".mp3",
            "audio/mp3": ".mp3",
            "audio/mp4": ".mp4",
            "audio/m4a": ".m4a",
        }
        expected_ext = ext_map.get(base_mime, ".webm")
        clean_name = (filename or f"recording{expected_ext}").strip() or f"recording{expected_ext}"
        if expected_ext and not clean_name.lower().endswith(expected_ext):
            clean_name = f"{clean_name.rsplit('.', 1)[0]}{expected_ext}"
        return clean_name, base_mime

    @staticmethod
    def _extract_error_message(resp: httpx.Response) -> str:
        try:
            data = resp.json()
            if isinstance(data, dict):
                err = data.get("error")
                if isinstance(err, dict) and err.get("message"):
                    return str(err["message"])
                if data.get("detail"):
                    return str(data["detail"])
                if data.get("message"):
                    return str(data["message"])
        except Exception:
            pass
        return resp.text[:300]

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
            # Return a clearly-labelled SAMPLE phrase so the user understands
            # this is simulated microphone input, not a transcription of their voice.
            # The language code is normalised so it must be a known code.
            lang = language_code if language_code in LANGUAGE_MAP else "hi-IN"
            transcript = DEMO_STT_SAMPLES.get(lang, DEMO_STT_SAMPLES["en-IN"])
            return {
                "transcript": transcript,
                "language_code": lang,
                "mode": "demo",
                "is_demo": True,
                "provider": "demo-simulator",
                "note": (
                    "⚠ Simulated microphone input (Demo Mode — no SARVAM_API_KEY set). "
                    "This sample phrase is NOT a transcription of what you said. "
                    "Use the text box below to type your actual message."
                ),
            }

        clean_filename, normalized_mime = self._normalize_audio_upload(filename, content_type)
        files = {"file": (clean_filename, audio_bytes, normalized_mime)}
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
        mode_preference: str = "demo",
    ) -> dict[str, Any]:
        if source_language_code not in LANGUAGE_MAP:
            raise SarvamServiceError(
                f"Unsupported source language code: {source_language_code}",
                status_code=400,
            )
        if target_language_code not in LANGUAGE_MAP:
            raise SarvamServiceError(
                f"Unsupported target language code: {target_language_code}",
                status_code=400,
            )
        if len(text) > MAX_TRANSLATE_CHARS:
            raise SarvamServiceError(
                f"Translation input exceeds {MAX_TRANSLATE_CHARS}-character limit (received {len(text)}).",
                status_code=400,
            )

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
            # 1. Check the small exact-match phrase dictionary first.
            exact = DEMO_PHRASE_TRANSLATIONS.get(
                (source_language_code, target_language_code), {}
            ).get(text.strip())
            if exact:
                translated = exact
                note = "Exact-match simulated translation (Demo Mode)."
            else:
                # 2. For all other input: return the ORIGINAL text with a clear label.
                #    Never fabricate or return an unrelated translation.
                target_name = LANGUAGE_MAP.get(target_language_code, {}).get(
                    "name", target_language_code
                )
                source_name = LANGUAGE_MAP.get(source_language_code, {}).get(
                    "name", source_language_code
                )
                translated = text  # preserve exactly what the user typed
                note = (
                    f"⚠ Demo Mode — real translation requires SARVAM_API_KEY. "
                    f"Showing original {source_name} text unchanged; "
                    f"target language selected: {target_name}."
                )
            return {
                "translated_text": translated,
                "source_language_code": source_language_code,
                "target_language_code": target_language_code,
                "mode": "demo",
                "is_demo": True,
                "provider": "demo-simulator",
                "demo_note": note,
            }

        body = {
            "input": text[:MAX_TRANSLATE_CHARS],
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
        mode_preference: str = "demo",
    ) -> dict[str, Any]:
        if language_code not in LANGUAGE_MAP:
            raise SarvamServiceError(
                f"Unsupported language code for TTS: {language_code}",
                status_code=400,
            )
        if len(text) > MAX_TTS_CHARS:
            raise SarvamServiceError(
                f"Text-to-speech input exceeds {MAX_TTS_CHARS}-character limit (received {len(text)}).",
                status_code=400,
            )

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
            "text": text[:MAX_TTS_CHARS],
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
                f"Sarvam TTS error ({resp.status_code}): {self._extract_error_message(resp)}",
                status_code=resp.status_code,
            )

        payload = resp.json()
        audios = payload.get("audios") or []
        audio_b64 = audios[0] if audios else None
        if not audio_b64:
            raise SarvamServiceError(
                "Sarvam TTS returned an empty audio response.",
                status_code=502,
            )
        return {
            "audio_base64": audio_b64,
            "mime_type": "audio/wav",
            "use_browser_tts": False,
            "language_code": language_code,
            "request_id": payload.get("request_id"),
            "mode": "live",
            "is_demo": False,
            "provider": "sarvam-ai",
        }


sarvam_service = SarvamAIService()
