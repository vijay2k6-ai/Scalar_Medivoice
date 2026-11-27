from fastapi import APIRouter, HTTPException
from database import get_db, row_to_dict, rows_to_dicts, utc_now
from schemas import PatientCreate, PatientUpdate, RegistrationExtractRequest
from services.clinical_service import build_doctor_patient_summary, extract_registration_field
from services.sarvam_service import SarvamServiceError, sarvam_service
from services.settings_service import get_mode_preference

router = APIRouter(prefix="/api/patients", tags=["patients"])


@router.get("")
async def list_patients():
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM patients ORDER BY id DESC").fetchall()
    return {"patients": rows_to_dicts(rows)}


@router.post("")
async def create_patient(payload: PatientCreate):
    now = utc_now()
    pref = get_mode_preference()
    is_demo = 1 if sarvam_service.resolve_mode(pref) == "demo" else 0
    translated_statement = payload.translated_statement
    original_statement = payload.original_statement or payload.symptoms

    if original_statement and not translated_statement and payload.preferred_language != "en-IN":
        try:
            tr = await sarvam_service.translate(
                text=original_statement,
                source_language_code=payload.preferred_language,
                target_language_code="en-IN",
                mode_preference=pref,
            )
            translated_statement = tr["translated_text"]
        except SarvamServiceError:
            translated_statement = ""

    with get_db() as conn:
        cur = conn.execute(
            """
            INSERT INTO patients (
                name, age, preferred_language, contact, symptoms, symptom_duration,
                allergies, medical_history, original_statement, translated_statement,
                is_demo, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload.name,
                payload.age,
                payload.preferred_language,
                payload.contact,
                payload.symptoms,
                payload.symptom_duration,
                payload.allergies,
                payload.medical_history,
                original_statement,
                translated_statement or original_statement,
                is_demo,
                now,
                now,
            ),
        )
        patient_id = cur.lastrowid
        row = conn.execute("SELECT * FROM patients WHERE id = ?", (patient_id,)).fetchone()
    return {"patient": row_to_dict(row)}


@router.put("/{patient_id}")
async def update_patient(patient_id: int, payload: PatientUpdate):
    updates = payload.model_dump(exclude_none=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided for update.")
    updates["updated_at"] = utc_now()

    set_clause = ", ".join(f"{k} = ?" for k in updates.keys())
    values = list(updates.values()) + [patient_id]

    with get_db() as conn:
        existing = conn.execute("SELECT id FROM patients WHERE id = ?", (patient_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Patient not found.")
        conn.execute(f"UPDATE patients SET {set_clause} WHERE id = ?", values)
        row = conn.execute("SELECT * FROM patients WHERE id = ?", (patient_id,)).fetchone()
    return {"patient": row_to_dict(row)}


@router.post("/extract")
async def extract_registration_step(payload: RegistrationExtractRequest):
    pref = get_mode_preference()
    text_for_extraction = payload.user_input
    translated_to_en = payload.user_input

    if payload.source_language != "en-IN":
        try:
            tr = await sarvam_service.translate(
                text=payload.user_input,
                source_language_code=payload.source_language,
                target_language_code="en-IN",
                mode_preference=pref,
            )
            translated_to_en = tr["translated_text"]
            if payload.step_field in ("age", "preferred_language"):
                text_for_extraction = translated_to_en
        except SarvamServiceError:
            pass

    extracted = extract_registration_field(payload.step_field, text_for_extraction)
    return {
        **extracted,
        "original_input": payload.user_input,
        "translated_english": translated_to_en,
    }


@router.get("/{patient_id}/summary")
async def get_patient_summary(patient_id: int):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM patients WHERE id = ?", (patient_id,)).fetchone()
    patient = row_to_dict(row)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found.")
    return {"summary": build_doctor_patient_summary(patient), "patient": patient}
