from fastapi import APIRouter, HTTPException
from database import get_db, row_to_dict, rows_to_dicts, utc_now
from schemas import AppointmentCreate
from services.clinical_service import DEPARTMENTS
from services.sarvam_service import sarvam_service
from services.settings_service import get_mode_preference

router = APIRouter(prefix="/api/appointments", tags=["appointments"])


@router.get("/slots")
async def get_simulated_slots():
    with get_db() as conn:
        booked_rows = conn.execute(
            "SELECT department, appointment_date, appointment_time FROM appointments WHERE status = 'confirmed'"
        ).fetchall()
    booked = {(r["department"], r["appointment_date"], r["appointment_time"]) for r in booked_rows}
    return {
        "simulated_availability": True,
        "disclaimer": "Demo Mode: Availability is simulated and not connected to a live hospital scheduling system.",
        "departments": DEPARTMENTS,
        "booked_slots": [
            {"department": d, "date": dt, "time": tm} for (d, dt, tm) in sorted(booked)
        ],
    }


@router.get("")
async def list_appointments():
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM appointments ORDER BY id DESC").fetchall()
    return {"appointments": rows_to_dicts(rows)}


@router.post("")
async def create_appointment(payload: AppointmentCreate):
    now = utc_now()
    pref = get_mode_preference()
    is_demo = 1 if sarvam_service.resolve_mode(pref) == "demo" else 0

    with get_db() as conn:
        conflict = conn.execute(
            """
            SELECT id FROM appointments
            WHERE department = ? AND appointment_date = ? AND appointment_time = ? AND status = 'confirmed'
            """,
            (payload.department, payload.appointment_date, payload.appointment_time),
        ).fetchone()
        if conflict:
            raise HTTPException(
                status_code=409,
                detail="This simulated slot is already booked. Please select another time slot.",
            )

        cur = conn.execute(
            """
            INSERT INTO appointments (
                patient_id, patient_name, department, doctor_name,
                appointment_date, appointment_time, notes, status, is_demo, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'confirmed', ?, ?)
            """,
            (
                payload.patient_id,
                payload.patient_name,
                payload.department,
                payload.doctor_name,
                payload.appointment_date,
                payload.appointment_time,
                payload.notes,
                is_demo,
                now,
            ),
        )
        appt_id = cur.lastrowid
        row = conn.execute("SELECT * FROM appointments WHERE id = ?", (appt_id,)).fetchone()
    return {
        "appointment": row_to_dict(row),
        "simulated_booking": True,
    }


@router.patch("/{appointment_id}/cancel")
async def cancel_appointment(appointment_id: int):
    with get_db() as conn:
        existing = conn.execute(
            "SELECT id, status FROM appointments WHERE id = ?", (appointment_id,)
        ).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Appointment not found.")
        conn.execute(
            "UPDATE appointments SET status = 'cancelled' WHERE id = ?", (appointment_id,)
        )
        row = conn.execute("SELECT * FROM appointments WHERE id = ?", (appointment_id,)).fetchone()
    return {"appointment": row_to_dict(row)}
