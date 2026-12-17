"""
Intelli-KYC Database Module
Uses SQLite for local storage of KYC records.
In production, replace with PostgreSQL / MongoDB.
"""
import sqlite3
import os
import json
import uuid
from datetime import datetime
from typing import Dict, Any, List, Optional

DB_PATH = os.path.join(os.path.dirname(__file__), '..', '..', 'kyc_records.db')

print("Database location:", os.path.abspath(DB_PATH))





def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    """Create tables if they don't exist."""
    conn = get_connection()
    cur = conn.cursor()
    cur.execute('''
        CREATE TABLE IF NOT EXISTS kyc_records (
            id              TEXT PRIMARY KEY,
            timestamp       TEXT NOT NULL,
            user_email      TEXT,
            name            TEXT,
            dob             TEXT,
            phone           TEXT,
            email           TEXT,
            address         TEXT,
            id_type         TEXT,
            id_number       TEXT,
            security_q      TEXT,
            trust_score     INTEGER,
            verdict         TEXT,
            doc_score       INTEGER,
            liveness_score  INTEGER,
            behavioral_score INTEGER,
            typing_accuracy TEXT,
            has_audio       INTEGER DEFAULT 0,
            liveness_stored INTEGER DEFAULT 0,
            full_result     TEXT
        )
    ''')
    conn.commit()
    conn.close()


def save_kyc_record(payload: Dict[str, Any], result: Dict[str, Any]) -> str:
    """
    Persist a KYC record.  Returns the record ID.
    payload: { personal_data, user, behavioral_data, liveness_verified }
    result:  { trust_score, verdict, breakdown }
    """
    conn = get_connection()
    cur = conn.cursor()

    record_id = 'KYC-' + uuid.uuid4().hex[:12].upper()
    ts = datetime.utcnow().isoformat()

    pd = payload.get('personal_data', {})
    bd = result.get('breakdown', {})
    behav = payload.get('behavioral_data', {})

    cur.execute('''
        INSERT INTO kyc_records (
            id, timestamp, user_email, name, dob, phone, email, address,
            id_type, id_number, security_q, trust_score, verdict,
            doc_score, liveness_score, behavioral_score, typing_accuracy,
            has_audio, liveness_stored, full_result
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    ''', (
        record_id, ts,
        payload.get('user', {}).get('email', ''),
        pd.get('name', ''),
        pd.get('dob', ''),
        pd.get('phone', ''),
        pd.get('email', ''),
        pd.get('address', ''),
        pd.get('id_type', ''),
        pd.get('id_number', ''),
        pd.get('security_question', ''),
        result.get('trust_score', 0),
        result.get('verdict', 'review'),
        bd.get('document_score', 0),
        bd.get('liveness_score', 0),
        bd.get('behavioral_score', 0),
        str(behav.get('typing_accuracy', '')),
        1 if behav.get('has_audio') else 0,
        0,
        json.dumps(result)
    ))
    conn.commit()
    conn.close()
    return record_id


def get_all_records() -> List[Dict]:
    """Fetch all KYC records ordered by most recent first."""
    conn = get_connection()
    cur = conn.cursor()
    cur.execute('SELECT * FROM kyc_records ORDER BY timestamp DESC')
    rows = cur.fetchall()
    conn.close()
    return [dict(r) for r in rows]


def get_record_by_id(record_id: str) -> Optional[Dict]:
    conn = get_connection()
    cur = conn.cursor()
    cur.execute('SELECT * FROM kyc_records WHERE id = ?', (record_id,))
    row = cur.fetchone()
    conn.close()
    return dict(row) if row else None


def delete_record(record_id: str) -> bool:
    conn = get_connection()
    cur = conn.cursor()
    cur.execute('DELETE FROM kyc_records WHERE id = ?', (record_id,))
    affected = cur.rowcount
    conn.commit()
    conn.close()
    return affected > 0


# Initialise on import
init_db()
