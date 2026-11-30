# MediVoice AI 🏥
### Every Language Deserves Healthcare.

**A multilingual, voice-enabled healthcare communication assistant powered by Sarvam AI.**

MediVoice AI helps patients and healthcare professionals communicate across language barriers. Patients can speak or type in their preferred language, while doctors and healthcare staff can understand translated messages and respond in their own language.

The platform combines voice interaction, multilingual translation, guided patient registration, appointment workflows, emergency communication, healthcare guidance, and patient conversation history in one application.

---

## ✨ Key Features

### 1. Two-Way Multilingual Voice Communication
- Patient and doctor can select their preferred languages independently.
- Capture speech using the browser microphone.
- Supports text input as an alternative to voice.
- Translates messages between the selected languages.
- Displays original and translated messages together.
- Identifies the speaker and selected language.
- Provides audio playback for translated messages.
- Supports quick sample phrases for easy demonstration.

### 2. Voice-Based Patient Registration
- Guided, step-by-step patient registration.
- Accepts voice and text responses.
- Collects patient details, symptoms, allergies, medical history, and other relevant information.
- Extracts structured information from patient responses.
- Asks follow-up questions when information is incomplete.
- Allows patients or staff to review and edit information.
- Saves confirmed records in the SQLite database.

### 3. Appointment Booking
- Supports voice-based and text-based appointment requests.
- Provides department selection, including:
  - General Medicine
  - Cardiology
  - Pediatrics
  - Orthopedics
  - Dermatology
- Displays simulated appointment availability.
- Prevents duplicate bookings using conflict validation.
- Supports viewing and cancelling appointments.

*Note: Appointment availability and bookings are demonstration workflows, not a connection to a real hospital scheduling system.*

### 4. Emergency Communication
- Provides a dedicated emergency interface.
- Captures symptoms and allergy information.
- Helps translate urgent patient statements.
- Highlights important emergency-related keywords.
- Displays emergency contact information configured for the demonstration.
- Includes safety guidance and clear emergency disclaimers.

### 5. Multilingual Healthcare Guidance
- Provides information about common hospital workflows.
- Covers registration, appointments, departments, and check-in procedures.
- Supports multilingual questions and answers.
- Provides text and voice-based interaction.
- Supports audio playback of guidance responses.

### 6. Doctor Dashboard and Patient Summaries
- Displays registered patient information.
- Shows original and translated patient statements.
- Generates structured summaries from patient-provided information.
- Highlights missing or unconfirmed information.
- Allows inline editing of patient records.
- Helps healthcare professionals review communication history.

*AI-assisted summaries must be verified by qualified healthcare professionals.*

### 7. Conversation History
- Saves communication sessions in SQLite.
- Stores speaker information and language selections.
- Maintains original and translated messages.
- Records timestamps.
- Supports reviewing previous conversations.
- Supports conversation continuation and audio replay.

---

## 🌐 Supported Languages

The current application language list includes 11 Indian languages:

| Language | Language Code |
|---|---|
| English | `en-IN` |
| Hindi | `hi-IN` |
| Bengali | `bn-IN` |
| Tamil | `ta-IN` |
| Telugu | `te-IN` |
| Kannada | `kn-IN` |
| Malayalam | `ml-IN` |
| Marathi | `mr-IN` |
| Gujarati | `gu-IN` |
| Punjabi | `pa-IN` |
| Odia | `od-IN` |

Language availability can vary by Sarvam model and operation. Speech recognition, translation, and text-to-speech do not necessarily support identical language sets.

---

## 🤖 AI Integration

MediVoice AI uses Sarvam AI for its live speech and language-processing capabilities.

| Capability | Sarvam Model |
|---|---|
| Speech-to-Text (STT) | `saaras:v4` |
| Text Translation | `sarvam-translate:v1` |
| Text-to-Speech (TTS) | `bulbul:v3` |

### Demo Mode
- Works without an API key.
- Provides clearly identified simulated responses.
- Supports application workflow demonstrations.
- Uses browser-based speech playback where applicable.
- Uses demonstration data stored in SQLite.
- Does not pretend that simulated translations are real AI translations.

### Live AI Mode
- Uses the configured Sarvam AI API key.
- Enables real speech recognition, translation, and text-to-speech API requests.
- Supports backend-side API error handling and timeouts.
- Can be selected through application settings when the API key is configured.

**Security:** The Sarvam API key is read and used by the backend only. It must never be exposed in frontend code or committed to GitHub.

---

## 🏗️ Technology Stack

### Frontend
- React 19
- TypeScript
- Vite 8
- Tailwind CSS v4
- Lucide Icons
- Browser MediaRecorder API
- Browser speech playback fallback

### Backend
- Python
- FastAPI
- Pydantic v2
- HTTPX
- SQLite
- Modular routers and service architecture

### AI and Voice
- Sarvam AI Speech-to-Text
- Sarvam AI Translation
- Sarvam AI Text-to-Speech
- Browser-based audio recording and playback

### Deployment and Development
- Docker
- Docker Compose
- Git and GitHub

---

## 🧩 Application Screens

MediVoice AI currently includes 10 main screens:

| Screen | Purpose |
|---|---|
| Welcome | Introduces the application and its capabilities |
| Dashboard | Main application overview and navigation |
| Voice Workspace | Two-way multilingual patient-doctor communication |
| Registration | Guided patient intake and registration |
| Appointments | Appointment request, booking, and cancellation |
| Emergency | Urgent communication and symptom translation |
| Guidance | Multilingual hospital workflow assistance |
| Doctor Dashboard | Patient records and structured summaries |
| History | Previous conversation sessions and messages |
| Settings | Application preferences and AI mode configuration |

---

## ⚙️ System Architecture

```text
                 PATIENT / DOCTOR
                         |
                         v
             REACT + TYPESCRIPT FRONTEND
                  localhost:3000
                         |
                  Vite API Proxy
                         |
                         v
                  FASTAPI BACKEND
                  localhost:8000
                         |
          +--------------+--------------+
          |              |              |
          v              v              v
      VOICE API      WORKFLOW APIs    SETTINGS API
          |              |              |
          v              v              v
      SARVAM AI       CLINICAL        APP CONFIG
      STT / TTS       SERVICES
      TRANSLATION        |
                         v
                   SQLITE DATABASE
                 patients / appointments
                 conversations / messages
                 application settings
```

---

## 🚀 Getting Started

### Prerequisites

Install the following:

- Python 3.10 or newer
- Node.js and npm
- Git
- Docker Desktop (recommended for containerized execution)

### Option 1: Run with Docker Compose

Clone the repository:

```bash
git clone https://github.com/vijay2k6-ai/Scalar_Medivoice.git
cd Scalar_Medivoice
```

Create your environment file:

**Windows PowerShell:**
```powershell
Copy-Item .env.example .env
```

**macOS / Linux:**
```bash
cp .env.example .env
```

Open `.env` and configure your Sarvam API key if you want to use Live AI Mode:

```env
SARVAM_API_KEY=your_sarvam_api_key_here
```

Do not commit this file.

Build and start the application:

```bash
docker compose up --build
```

Open the application:

- Frontend: http://localhost:3000
- Backend: http://localhost:8000
- API documentation: http://localhost:8000/docs
- Health check: http://localhost:8000/health

Stop the application:

```bash
docker compose down
```

### Option 2: Run Locally

#### Step 1: Start the Backend

Open a terminal:

```bash
cd backend
python -m venv venv
```

**Windows PowerShell:**
```powershell
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

**macOS / Linux:**
```bash
source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

#### Step 2: Start the Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev -- --host 0.0.0.0 --port 3000
```

Open:

http://localhost:3000

---

## 🔑 Environment Variables

The project uses environment variables for secure configuration.

| Variable | Description |
|---|---|
| `SARVAM_API_KEY` | Sarvam AI API key; optional for Demo Mode |
| `ENV` | Backend environment configuration |
| `MEDIVOICE_DB_PATH` | SQLite database file location |

An `.env.example` file is provided as a template.

Never upload your real `.env` file or API credentials to a public repository.

---

## 🔌 Backend API Reference

All application endpoints are organized into modular FastAPI routers.

### System and Settings

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Checks backend health |
| GET | `/api/status` | Returns application and AI integration status |
| GET | `/api/languages` | Returns supported application languages |
| GET | `/api/settings` | Retrieves application settings |
| PUT | `/api/settings` | Updates application settings |

### Voice and Translation

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/voice/stt` | Converts uploaded speech audio into text |
| POST | `/api/voice/translate` | Translates text between selected languages |
| POST | `/api/voice/tts` | Converts text into speech audio |
| POST | `/api/voice/turn-text` | Processes a text-based conversation turn |
| POST | `/api/voice/turn-audio` | Processes an audio-based conversation turn |

### Patient Management

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/patients` | Retrieves patient records |
| POST | `/api/patients` | Creates a patient record |
| PUT | `/api/patients/{id}` | Updates patient information |
| POST | `/api/patients/extract` | Extracts structured information from patient responses |
| GET | `/api/patients/{id}/summary` | Retrieves a patient summary |

### Appointment Management

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/appointments/slots` | Retrieves simulated appointment slots |
| GET | `/api/appointments` | Retrieves appointments |
| POST | `/api/appointments` | Creates an appointment |
| PATCH | `/api/appointments/{id}/cancel` | Cancels an appointment |

### Emergency

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/emergency/report` | Processes an emergency communication report |

### Healthcare Guidance

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/guidance/topics` | Retrieves available guidance topics |
| POST | `/api/guidance/ask` | Processes a healthcare workflow question |

### Conversation History

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/conversations` | Retrieves conversation sessions |
| POST | `/api/conversations` | Creates a conversation session |
| GET | `/api/conversations/{id}` | Retrieves a conversation and its details |
| POST | `/api/conversations/{id}/messages` | Adds a message to a conversation |

Interactive endpoint documentation is available at:

http://localhost:8000/docs

---

## 🧪 Testing and Quality Checks

### Backend Tests

From the backend directory:

```bash
pip install pytest
python -m pytest tests/ -v
```

The backend test suite covers:

- Health and application status.
- Patient registration and structured extraction.
- Patient summaries and record updates.
- Appointment booking and cancellation.
- Duplicate booking conflict handling.
- Voice and conversation workflows.
- Emergency reporting.
- Healthcare guidance.
- Sarvam API error and timeout handling.
- Demo Mode translation correctness.
- Unsupported language and invalid input handling.

### Frontend Build

From the frontend directory:

```bash
npm run build
```

### Frontend Lint

```bash
npm run lint
```

---

## 🔐 Safety, Privacy and Limitations

- MediVoice AI is a healthcare communication assistant, not a diagnostic or treatment system.
- It does not replace doctors, nurses, or qualified medical professionals.
- AI-generated summaries must be clinically verified.
- Appointment availability is simulated.
- Demo Mode responses are simulated and must not be treated as real medical translations.
- Live AI functionality requires valid Sarvam credentials and network connectivity.
- Emergency users should contact local emergency services immediately instead of waiting for an AI response.
- Never store real patient information in public demonstration environments.
- API credentials must remain on the backend.

---

## 🛣️ Future Improvements

- Integration with real hospital appointment systems.
- Expanded language and dialect coverage.
- More comprehensive real-time voice conversations.
- Hospital management system integration.
- Secure authentication and role-based access.
- Encrypted patient data storage.
- Real hospital emergency contact integrations.
- Improved accessibility for elderly and low-literacy users.

---

## 🎯 Project Objective

MediVoice AI aims to make healthcare communication more accessible, inclusive, and understandable by reducing language barriers between patients and healthcare professionals.

By combining multilingual voice interaction, AI-powered translation, and practical healthcare workflows, the platform helps create a more accessible healthcare experience.

**Every Language Deserves Healthcare.**

---

## 👨‍💻 Project

**MediVoice AI — A WhisperFlow-Powered Multilingual Healthcare Assistant**

Built for the Scalar / WhisperFlow Hackathon.

**Repository:** https://github.com/vijay2k6-ai/Scalar_Medivoice

**Technology:** React · TypeScript · FastAPI · Python · SQLite · Sarvam AI · Docker