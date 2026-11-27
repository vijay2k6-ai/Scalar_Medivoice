from contextlib import asynccontextmanager
from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, UploadFile
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

from database import init_db
from mock_service import MockSarvamService
from routers import appointments, conversations, emergency, guidance, patients, system, voice
from services.sarvam_service import SarvamServiceError, sarvam_service
from services.settings_service import get_mode_preference


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="MediVoice AI Backend",
    description="Multilingual healthcare communication platform API",
    version="1.0.0",
    lifespan=lifespan,
)

mock_service = MockSarvamService()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(system.router)
app.include_router(voice.router)
app.include_router(patients.router)
app.include_router(appointments.router)
app.include_router(conversations.router)
app.include_router(emergency.router)
app.include_router(guidance.router)


@app.get("/")
async def root():
    pref = get_mode_preference()
    active_mode = sarvam_service.resolve_mode(pref)
    status = "Demo Mode (Mocked)" if active_mode == "demo" else "Production Mode (Sarvam AI)"
    return {
        "message": "MediVoice AI API is running",
        "mode": status,
        "active_mode": active_mode,
    }


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/process-audio")
async def process_audio(audio: UploadFile = File(...)):
    content = await audio.read()
    pref = get_mode_preference()
    if sarvam_service.resolve_mode(pref) == "demo":
        return mock_service.process_audio(content)
    try:
        return await sarvam_service.speech_to_text(
            audio_bytes=content,
            filename=audio.filename or "recording.webm",
            content_type=audio.content_type or "audio/webm",
            mode_preference=pref,
        )
    except SarvamServiceError as exc:
        return {"error": exc.message, "fallback": "mock available"}


@app.post("/translate")
async def translate(text: str = Form(...), target_lang: str = Form(...), source_lang: str = Form("en-IN")):
    pref = get_mode_preference()
    if sarvam_service.resolve_mode(pref) == "demo":
        return mock_service.translate(text, target_lang)
    try:
        return await sarvam_service.translate(
            text=text,
            source_language_code=source_lang,
            target_language_code=target_lang,
            mode_preference=pref,
        )
    except SarvamServiceError as exc:
        return {"error": exc.message, "fallback": "mock available"}
