# MediVoice AI — Project Audit

## 1. Existing Project Structure

```text
c:\scalar round2\
├── .claude/
│   └── settings.local.json      # Claude Code local permission allowlist
├── .env.example                 # Environment variable template (SARVAM_API_KEY, BACKEND_URL)
├── docker-compose.yml           # Multi-service definition (backend:8000, frontend:3000)
├── backend/
│   ├── Dockerfile               # Python 3.11-slim + uvicorn main:app
│   ├── main.py                  # FastAPI app with CORS, /, /health, /process-audio, /translate
│   ├── mock_service.py          # MockSarvamService stub for Demo Mode
│   ├── requirements.txt         # Lists fastapi, uvicorn, python-dotenv
│   └── venv/                    # Python venv (currently only has pip 24.3.1 installed)
└── frontend/
    ├── .gitignore
    ├── .oxlintrc.json           # Oxlint config (react, typescript, oxc)
    ├── README.md                # Default Vite + React + TS template README
    ├── index.html               # Default Vite HTML (<title>frontend</title>)
    ├── package.json             # React 19, Vite 8, TS 7, Tailwind CSS 4.3.5, PostCSS, Autoprefixer
    ├── package-lock.json
    ├── tsconfig.json / tsconfig.app.json / tsconfig.node.json
    ├── vite.config.ts           # Default Vite React plugin config (no Tailwind/proxy)
    ├── public/                  # Default Vite favicon.svg, icons.svg
    ├── node_modules/            # Installed npm dependencies
    └── src/
        ├── App.tsx              # Default Vite counter starter template
        ├── App.css              # Default Vite starter styles
        ├── index.css            # Default Vite starter styles (no Tailwind directives)
        ├── main.tsx             # React StrictMode root mount
        └── assets/              # Default hero.png, react.svg, vite.svg
```

### Configuration & Integration Status
- **FastAPI**: Configured in `backend/main.py` with CORS middleware and stubbed endpoints (`/`, `/health`, `/process-audio`, `/translate`).
- **Docker / Docker Compose**: `backend/Dockerfile` and root `docker-compose.yml` exist, but `frontend/Dockerfile` is missing.
- **Tailwind CSS**: `tailwindcss` (`^4.3.5`), `postcss`, and `autoprefixer` are in `frontend/package.json` and `node_modules`, but Tailwind is **not** wired into `vite.config.ts`, `postcss.config.js`, or `src/index.css`.
- **API Integrations**: Sarvam AI is referenced via `SARVAM_API_KEY` and `MockSarvamService`, but real Sarvam API calls (STT, Translation, TTS/LLM) are unimplemented stubs.
- **Environment Variable Names** (from `.env.example` and `docker-compose.yml`):
  - `SARVAM_API_KEY`
  - `BACKEND_URL`
  - `ENV` (set to `development` in `docker-compose.yml`)

---

## 2. What Can Be Reused

- **`backend/main.py`**: Clean FastAPI skeleton with CORS, `/health`, `/` mode check, and `/process-audio` + `/translate` route signatures with `MockSarvamService` fallback.
- **`backend/mock_service.py`**: Useful baseline for Demo Mode when `SARVAM_API_KEY` is absent; can be extended with realistic medical/multilingual mock responses.
- **`backend/Dockerfile`**: Ready-to-use Python 3.11-slim container definition for FastAPI/Uvicorn.
- **`frontend/` toolchain**: Vite + React 19 + TypeScript + Oxlint + `node_modules` already installed (`tailwindcss`, `postcss`, `autoprefixer` already present).
- **`.env.example` & `docker-compose.yml`**: Good starting structure once completed and fixed.

---

## 3. What Needs to Be Implemented

### Backend
- Real **Sarvam AI** service integration (Speech-to-Text, Translation, and Text-to-Speech / clinical response generation if needed by the product flow) replacing the `"Sarvam API integration pending"` stubs in `backend/main.py`.
- Audio format handling/validation and error handling for uploaded audio.
- End-to-end MediVoice AI workflow endpoints (e.g., voice-to-text → medical/triage/translation → TTS audio response, plus supported language metadata).
- Complete `backend/requirements.txt` (see Technical Issues below) and install into `backend/venv`.

### Frontend
- Replace the default Vite starter UI (`App.tsx`, `App.css`, `index.css`, `index.html`) with the MediVoice AI interface.
- Wire **Tailwind CSS v4** into the build pipeline.
- Implement **audio recording** (MediaRecorder API / microphone capture) and/or audio file upload.
- Implement **language selection**, **transcript & translation display**, **audio playback** for responses, and **Demo/Production mode indicator** from `GET /`.
- Connect frontend to backend API (`POST /process-audio`, `POST /translate`, `GET /`) via Vite dev proxy or `VITE_BACKEND_URL`.

### Infrastructure & Environment
- Create `frontend/Dockerfile` for Docker Compose.
- Create local `.env` from `.env.example` (kept gitignored) and pass env vars into `docker-compose.yml`.
- Add root `.gitignore` and `README.md` with setup/run instructions.

---

## 4. Technical Issues Found

1. **Missing `python-multipart` in `backend/requirements.txt`**:
   - `backend/main.py` uses `UploadFile = File(...)` and `Form(...)`. FastAPI fails at runtime without `python-multipart`.
2. **Missing HTTP client / SDK in `backend/requirements.txt`**:
   - `httpx` (or `requests` / `sarvamai`) is needed to call Sarvam AI APIs.
3. **`backend/venv` is empty**:
   - Only `pip 24.3.1` is installed in `backend/venv`; `requirements.txt` packages have not been installed yet.
4. **Missing `frontend/Dockerfile`**:
   - `docker-compose.yml` specifies `build: ./frontend`, which will fail until `frontend/Dockerfile` exists.
5. **Port mismatch in `docker-compose.yml`**:
   - `docker-compose.yml` maps `3000:3000` for `frontend`, whereas Vite defaults to port `5173` on `localhost` (needs `--host 0.0.0.0 --port 3000` or `vite.config.ts` server config).
6. **`docker-compose.yml` does not load `.env`**:
   - `SARVAM_API_KEY` from `.env` won't reach the `backend` container unless `env_file: .env` or `environment:` mapping is added. Also `version: '3.8'` is deprecated in modern Docker Compose.
7. **Tailwind CSS v4 is installed but not configured**:
   - `tailwindcss` `^4.3.5` is in `package.json`, but neither `@tailwindcss/vite` (in `vite.config.ts`) nor `@tailwindcss/postcss` (in `postcss.config.js`) nor `@import "tailwindcss";` (in `src/index.css`) is configured.
8. **Frontend env var naming**:
   - `.env.example` defines `BACKEND_URL`, which Vite does **not** expose to client code (Vite requires `VITE_` prefix, or a `server.proxy` entry in `vite.config.ts`).

---

## 5. Recommended Implementation Order

1. **Backend Dependencies & Environment**:
   - Update `backend/requirements.txt` (`python-multipart`, `httpx`), install into `backend/venv`, and verify `uvicorn main:app` boots cleanly in Demo Mode.
2. **Backend Sarvam AI Integration & Mock Parity**:
   - Implement a dedicated Sarvam AI client service alongside `MockSarvamService` with matching response schemas, error handling, and clean fallback when `SARVAM_API_KEY` is unset.
3. **Frontend Styling & API Plumbing**:
   - Configure Tailwind CSS v4 (`@tailwindcss/postcss` or `@tailwindcss/vite` + `src/index.css`) and Vite API proxy / `VITE_BACKEND_URL`.
4. **Frontend MediVoice AI UI**:
   - Build microphone recording, audio upload, language selector, transcript/translation view, audio response playback, and backend status badge.
5. **Docker & End-to-End Verification**:
   - Add `frontend/Dockerfile`, update `docker-compose.yml` (`env_file`, port `3000`, remove deprecated `version`), and test both local dev and Docker Compose end-to-end.
