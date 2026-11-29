from database import get_db, rows_to_dicts, utc_now


def get_all_settings() -> dict[str, str]:
    with get_db() as conn:
        rows = conn.execute("SELECT key, value FROM app_settings").fetchall()
    return {row["key"]: row["value"] for row in rows_to_dicts(rows)}


def get_mode_preference() -> str:
    settings = get_all_settings()
    return settings.get("mode_preference", "demo")


def update_settings(updates: dict[str, str]) -> dict[str, str]:
    now = utc_now()
    with get_db() as conn:
        for key, value in updates.items():
            if value is not None:
                conn.execute(
                    """
                    INSERT INTO app_settings (key, value, updated_at)
                    VALUES (?, ?, ?)
                    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
                    """,
                    (key, str(value), now),
                )
    return get_all_settings()
