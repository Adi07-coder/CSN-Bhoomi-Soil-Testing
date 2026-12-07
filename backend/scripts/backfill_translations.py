# -*- coding: utf-8 -*-
"""
Backfill Hindi (hi) and Marathi (mr) translations for all existing users and farms.

Usage (from backend/):
    python scripts/backfill_translations.py
"""
from __future__ import annotations

import sqlite3
import sys
from pathlib import Path

# Ensure backend/ is on sys.path
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.services.translation_service import build_farm_translations, build_user_translations

USER_COLUMNS = [
    ("full_name_hi", "VARCHAR(255)"),
    ("full_name_mr", "VARCHAR(255)"),
    ("state_hi", "VARCHAR(100)"),
    ("state_mr", "VARCHAR(100)"),
    ("district_hi", "VARCHAR(100)"),
    ("district_mr", "VARCHAR(100)"),
]

FARM_COLUMNS = [
    ("name_hi", "VARCHAR(255)"),
    ("name_mr", "VARCHAR(255)"),
    ("owner_name_hi", "VARCHAR(255)"),
    ("owner_name_mr", "VARCHAR(255)"),
    ("state_hi", "VARCHAR(100)"),
    ("state_mr", "VARCHAR(100)"),
    ("district_hi", "VARCHAR(100)"),
    ("district_mr", "VARCHAR(100)"),
    ("taluka_hi", "VARCHAR(100)"),
    ("taluka_mr", "VARCHAR(100)"),
    ("village_hi", "VARCHAR(100)"),
    ("village_mr", "VARCHAR(100)"),
    ("notes_hi", "TEXT"),
    ("notes_mr", "TEXT"),
]


def ensure_columns(conn: sqlite3.Connection, table: str, cols: list[tuple[str, str]]) -> None:
    existing = {row[1] for row in conn.execute(f"PRAGMA table_info({table})").fetchall()}
    for col_name, col_type in cols:
        if col_name not in existing:
            conn.execute(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_type}")


def backfill_sqlite(db_path: Path) -> None:
    conn = sqlite3.connect(str(db_path), timeout=10)
    conn.row_factory = sqlite3.Row
    try:
        ensure_columns(conn, "users", USER_COLUMNS)
        ensure_columns(conn, "farms", FARM_COLUMNS)

        users = conn.execute("SELECT id, full_name, state, district FROM users").fetchall()
        users_updated = 0
        for u in users:
            tr = build_user_translations(
                {
                    "full_name": u["full_name"],
                    "state": u["state"],
                    "district": u["district"],
                }
            )
            if tr:
                sets = ", ".join(f"{k} = ?" for k in tr.keys())
                conn.execute(f"UPDATE users SET {sets} WHERE id = ?", [*tr.values(), u["id"]])
                users_updated += 1

        farms = conn.execute(
            "SELECT id, name, owner_name, state, district, taluka, village, notes FROM farms"
        ).fetchall()
        farms_updated = 0
        for f in farms:
            tr = build_farm_translations(
                {
                    "name": f["name"],
                    "owner_name": f["owner_name"],
                    "state": f["state"],
                    "district": f["district"],
                    "taluka": f["taluka"],
                    "village": f["village"],
                    "notes": f["notes"],
                }
            )
            if tr:
                sets = ", ".join(f"{k} = ?" for k in tr.keys())
                conn.execute(f"UPDATE farms SET {sets} WHERE id = ?", [*tr.values(), f["id"]])
                farms_updated += 1

        conn.commit()
        print(
            f"Backfill complete: {users_updated}/{len(users)} users updated, "
            f"{farms_updated}/{len(farms)} farms updated."
        )
    finally:
        conn.close()


if __name__ == "__main__":
    db_file = BACKEND_DIR / "csnbhoomi.db"
    if not db_file.exists():
        print(f"Database not found at {db_file}")
        sys.exit(1)
    backfill_sqlite(db_file)
