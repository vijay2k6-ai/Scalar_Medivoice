from fastapi import APIRouter, HTTPException
from database import get_db, row_to_dict, rows_to_dicts, utc_now
from schemas import ConversationCreate, ConversationMessageCreate
from services.sarvam_service import sarvam_service
from services.settings_service import get_mode_preference

router = APIRouter(prefix="/api/conversations", tags=["conversations"])


@router.get("")
async def list_conversations():
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT c.*, COUNT(m.id) AS message_count
            FROM conversations c
            LEFT JOIN conversation_messages m ON c.id = m.conversation_id
            GROUP BY c.id
            ORDER BY c.updated_at DESC
            """
        ).fetchall()
    return {"conversations": rows_to_dicts(rows)}


@router.post("")
async def create_conversation(payload: ConversationCreate):
    now = utc_now()
    pref = get_mode_preference()
    mode = sarvam_service.resolve_mode(pref)
    title = payload.title or f"Session ({payload.patient_language} ↔ {payload.doctor_language})"
    with get_db() as conn:
        cur = conn.execute(
            """
            INSERT INTO conversations (title, patient_language, doctor_language, mode, is_demo, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                title,
                payload.patient_language,
                payload.doctor_language,
                mode,
                1 if mode == "demo" else 0,
                now,
                now,
            ),
        )
        conv_id = cur.lastrowid
        row = conn.execute("SELECT * FROM conversations WHERE id = ?", (conv_id,)).fetchone()
    return {"conversation": row_to_dict(row)}


@router.get("/{conversation_id}")
async def get_conversation(conversation_id: int):
    with get_db() as conn:
        conv_row = conn.execute(
            "SELECT * FROM conversations WHERE id = ?", (conversation_id,)
        ).fetchone()
        if not conv_row:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        msg_rows = conn.execute(
            "SELECT * FROM conversation_messages WHERE conversation_id = ? ORDER BY id ASC",
            (conversation_id,),
        ).fetchall()
    return {
        "conversation": row_to_dict(conv_row),
        "messages": rows_to_dicts(msg_rows),
    }


@router.post("/{conversation_id}/messages")
async def add_message(conversation_id: int, payload: ConversationMessageCreate):
    now = utc_now()
    pref = get_mode_preference()
    is_demo = 1 if sarvam_service.resolve_mode(pref) == "demo" else 0
    with get_db() as conn:
        conv_row = conn.execute(
            "SELECT id FROM conversations WHERE id = ?", (conversation_id,)
        ).fetchone()
        if not conv_row:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        cur = conn.execute(
            """
            INSERT INTO conversation_messages (
                conversation_id, speaker, original_text, translated_text,
                source_language, target_language, audio_base64, is_demo, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                conversation_id,
                payload.speaker,
                payload.original_text,
                payload.translated_text,
                payload.source_language,
                payload.target_language,
                payload.audio_base64,
                is_demo,
                now,
            ),
        )
        conn.execute("UPDATE conversations SET updated_at = ? WHERE id = ?", (now, conversation_id))
        msg_row = conn.execute(
            "SELECT * FROM conversation_messages WHERE id = ?", (cur.lastrowid,)
        ).fetchone()
    return {"message": row_to_dict(msg_row)}
