import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Any, Generator, Optional

DB_PATH = os.getenv("MEDIVOICE_DB_PATH", os.path.join(os.path.dirname(__file__), "medivoice.db"))


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def get_db() -> Generator[sqlite3.Connection, None, None]:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    with get_db() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS patients (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                age INTEGER,
                preferred_language TEXT NOT NULL DEFAULT 'hi-IN',
                contact TEXT DEFAULT '',
                symptoms TEXT NOT NULL DEFAULT '',
                symptom_duration TEXT DEFAULT '',
                allergies TEXT DEFAULT '',
                medical_history TEXT DEFAULT '',
                original_statement TEXT DEFAULT '',
                translated_statement TEXT DEFAULT '',
                is_demo INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS appointments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                patient_id INTEGER,
                patient_name TEXT NOT NULL,
                department TEXT NOT NULL,
                doctor_name TEXT NOT NULL DEFAULT 'Any Available Doctor',
                appointment_date TEXT NOT NULL,
                appointment_time TEXT NOT NULL,
                notes TEXT DEFAULT '',
                status TEXT NOT NULL DEFAULT 'confirmed',
                is_demo INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL,
                FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS conversations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                patient_language TEXT NOT NULL DEFAULT 'hi-IN',
                doctor_language TEXT NOT NULL DEFAULT 'en-IN',
                mode TEXT NOT NULL DEFAULT 'demo',
                is_demo INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS conversation_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                conversation_id INTEGER NOT NULL,
                speaker TEXT NOT NULL,
                original_text TEXT NOT NULL,
                translated_text TEXT NOT NULL,
                source_language TEXT NOT NULL,
                target_language TEXT NOT NULL,
                audio_base64 TEXT,
                is_demo INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL,
                FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS app_settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            """
        )

    seed_demo_data()


def seed_demo_data() -> None:
    now = utc_now()
    with get_db() as conn:
        default_settings = {
            "mode_preference": "auto",
            "default_patient_lang": "hi-IN",
            "default_doctor_lang": "en-IN",
            "emergency_contact_number": "112 / +91-1800-000-911 (Demo)",
            "emergency_hospital_name": "MediVoice Demo General Hospital — Emergency Desk",
        }
        for key, value in default_settings.items():
            conn.execute(
                "INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)",
                (key, value, now),
            )

        patient_count = conn.execute("SELECT COUNT(*) FROM patients").fetchone()[0]
        if patient_count == 0:
            demo_patients = [
                (
                    "Asha Devi (Demo)",
                    42,
                    "hi-IN",
                    "+91-98XXX-XX101",
                    "Persistent dry cough and mild fever in the evenings",
                    "4 days",
                    "Penicillin",
                    "Mild asthma (childhood), no prior surgeries",
                    "मुझे पिछले चार दिनों से सूखी खांसी और शाम को हल्का बुखार आ रहा है। पेनिसिलिन से एलर्जी है।",
                    "I have had a dry cough for the last four days and mild fever in the evening. I am allergic to Penicillin.",
                    1,
                    now,
                    now,
                ),
                (
                    "Karthik Rajan (Demo)",
                    56,
                    "ta-IN",
                    "+91-97XXX-XX204",
                    "Dizziness when standing up and occasional headache",
                    "2 days",
                    "None reported",
                    "Hypertension (takes daily medication, name not provided)",
                    "எழுந்து நிற்கும்போது தலை சுற்றல் மற்றும் லேசான தலைவலி இரண்டு நாட்களாக உள்ளது.",
                    "I have had dizziness when standing up and mild headache for two days.",
                    1,
                    now,
                    now,
                ),
                (
                    "Fatima Begum (Demo)",
                    29,
                    "bn-IN",
                    "",
                    "Stomach cramps after meals and nausea",
                    "1 day",
                    "",
                    "",
                    "খাওয়ার পর থেকে পেটে ব্যথা আর বমি বমি ভাব হচ্ছে।",
                    "Having stomach pain after eating and nausea.",
                    1,
                    now,
                    now,
                ),
            ]
            conn.executemany(
                """
                INSERT INTO patients (
                    name, age, preferred_language, contact, symptoms, symptom_duration,
                    allergies, medical_history, original_statement, translated_statement,
                    is_demo, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                demo_patients,
            )

        appt_count = conn.execute("SELECT COUNT(*) FROM appointments").fetchone()[0]
        if appt_count == 0:
            demo_appts = [
                (
                    1,
                    "Asha Devi (Demo)",
                    "General Medicine",
                    "Dr. Meera Nair (Demo)",
                    "2026-11-28",
                    "10:00 AM",
                    "Follow-up for 4-day cough and fever",
                    "confirmed",
                    1,
                    now,
                ),
                (
                    2,
                    "Karthik Rajan (Demo)",
                    "Cardiology",
                    "Dr. Arjun Rao (Demo)",
                    "2026-11-28",
                    "11:30 AM",
                    "Dizziness & blood pressure check",
                    "confirmed",
                    1,
                    now,
                ),
            ]
            conn.executemany(
                """
                INSERT INTO appointments (
                    patient_id, patient_name, department, doctor_name,
                    appointment_date, appointment_time, notes, status, is_demo, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                demo_appts,
            )

        conv_count = conn.execute("SELECT COUNT(*) FROM conversations").fetchone()[0]
        if conv_count == 0:
            cur = conn.execute(
                """
                INSERT INTO conversations (title, patient_language, doctor_language, mode, is_demo, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                ("Demo Consultation — Hindi ↔ English", "hi-IN", "en-IN", "demo", 1, now, now),
            )
            conv_id = cur.lastrowid
            demo_msgs = [
                (
                    conv_id,
                    "patient",
                    "नमस्ते डॉक्टर, मुझे चार दिनों से खांसी और हल्का बुखार है।",
                    "Hello doctor, I have had a cough and mild fever for four days.",
                    "hi-IN",
                    "en-IN",
                    None,
                    1,
                    now,
                ),
                (
                    conv_id,
                    "doctor",
                    "Thank you for sharing. Do you have any allergies to medicines like penicillin?",
                    "जानकारी देने के लिए धन्यवाद। क्या आपको पेनिसिलिन जैसी किसी दवा से एलर्जी है?",
                    "en-IN",
                    "hi-IN",
                    None,
                    1,
                    now,
                ),
            ]
            conn.executemany(
                """
                INSERT INTO conversation_messages (
                    conversation_id, speaker, original_text, translated_text,
                    source_language, target_language, audio_base64, is_demo, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                demo_msgs,
            )


def rows_to_dicts(rows: list[sqlite3.Row]) -> list[dict[str, Any]]:
    return [dict(r) for r in rows]


def row_to_dict(row: Optional[sqlite3.Row]) -> Optional[dict[str, Any]]:
    return dict(row) if row is not None else None
