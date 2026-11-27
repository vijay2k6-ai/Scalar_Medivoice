# MediVoice AI

**Every Language Deserves Healthcare.**

MediVoice AI is a multilingual healthcare communication platform built to reduce language barriers between patients and clinicians. It provides two-way voice translation, guided voice/text patient registration, simulated appointment booking, emergency communication assistance, multilingual hospital workflow guidance, a doctor-facing summary dashboard, and persistent SQLite conversation history.

---

## Key Features

1. **Two-Way Multilingual Voice Communication**: Patient and doctor select their own preferred languages, speak via browser microphone (or text fallback), and receive Speech-to-Text, Translation, and Text-to-Speech playback with clear listening/processing/speaking states.
2. **Voice-Based Patient Registration**: Guided one-question-at-a-time intake (name, age, preferred language, contact, symptoms, duration, allergies, medical history) with structured extraction, follow-up prompts, manual editing, and SQLite persistence.
3. **Appointment Booking (Simulated)**: Voice or typed appointment requests, department/doctor selection, simulated slot availability, booking confirmation, and cancellation.
4. **Emergency Communication**: Rapid symptom and allergy translation, urgent keyword highlighting, configurable demo emergency contact, and non-diagnostic safety guidance.
5. **Healthcare Workflow Guidance**: Multilingual explanations and Q&A for registration, appointments, departments, and check-in (clearly separated from medical advice).
6. **Doctor Dashboard & Patient Summaries**: Structured summaries strictly from patient-supplied statements, missing-field flags, inline editing, and AI-assisted verification labels.
7. **Conversation History**: Full SQLite persistence of sessions, speakers, languages, timestamps, original & translated messages, and audio replay.

---

## Demo Mode vs. Live AI Mode

- **Demo Mode (Default without API keys)**: Works immediately on a fresh clone with zero API keys. Uses clearly labeled simulated STT/translation responses, browser Web Speech playback fallback, and seeded demo records in SQLite.
- **Live AI Mode (Sarvam AI)**: When `SARVAM_API_KEY` is configured on the backend, MediVoice AI calls verified Sarvam AI REST endpoints:
  - `POST https://api.sarvam.ai/speech-to-text` (`saaras:v4`)
  - `POST https://api.sarvam.ai/translate` (`sarvam-translate:v1`)
  - `POST https://api.sarvam.ai/text-to-speech` (`bulbul:v3`)

All API keys remain strictly on the backend and are never exposed to the frontend.

---

## Wispr Flow Integration Note

Wispr Flow offers a Developer Platform (`platform.wisprflow.ai`) whose API access requires gated organization approval. Because no Wispr Flow developer credentials are provisioned here, MediVoice AI does not fake a Wispr Flow integration and instead uses standard browser `MediaRecorder` voice capture paired with Sarvam AI on the backend.

---

## Quick Start

### Option 1: Docker Compose (Recommended)

```bash
cp .env.example .env
# Optional: add SARVAM_API_KEY in .env for Live AI Mode
docker compose up --build
```

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:8000` (API docs at `http://localhost:8000/docs`)

### Option 2: Local Development

**Backend:**
```bash
cd backend
python -m venv venv
# Windows: .\venv\Scripts\activate  |  macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.
