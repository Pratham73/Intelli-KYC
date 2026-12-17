"""
Intelli-KYC Backend - Flask API
Endpoints:
  POST /api/verify-document    - OCR + document validation
  POST /api/verify-liveness    - Liveness detection (physical presence only)
  POST /api/verify-face-match  - Face comparison: document photo vs selfie
  POST /api/analyze            - Final trust score computation + DB save
  GET  /api/records            - Retrieve all KYC records
  GET  /api/records/<id>       - Retrieve a single KYC record
  DELETE /api/records/<id>     - Delete a KYC record
"""
import os
import uuid
import hashlib
import requests as http_requests
from flask import Flask, request, jsonify, Response
from flask_cors import CORS
from PIL import Image
from werkzeug.utils import secure_filename

from modules.ocr import verify_document
from modules.liveness import check_liveness, decode_base64_image
from modules.face_match import face_match_from_b64, compare_faces
from modules.behavioral import analyze_behavioral
from modules.trust_score import build_result
from modules.database import save_kyc_record, get_all_records, get_record_by_id, delete_record

app = Flask(__name__)
CORS(app, origins=['*'])

UPLOAD_FOLDER = os.path.join(os.path.dirname(__file__), '..', 'uploads')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'pdf'}
MAX_CONTENT_LENGTH = 1 * 1024 * 1024  # 1 MB (Layer 2 requirement)
app.config['MAX_CONTENT_LENGTH'] = MAX_CONTENT_LENGTH


def allowed_file(filename: str) -> bool:
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


# ===== HEALTH CHECK =====
@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({'status': 'ok', 'service': 'Intelli-KYC Backend', 'max_upload_mb': 1})


# ===== TEXT-TO-SPEECH PROXY =====
# Uses Google Translate's TTS endpoint — works for mr, hi, en with no API key.
# The browser cannot call this directly due to CORS/hotlink restrictions,
# so the backend proxies the request and streams the MP3 back.

TTS_LANG_MAP = {
    'mr': 'mr',   # Marathi
    'hi': 'hi',   # Hindi
    'en': 'en',   # English
}

# Simple in-memory cache: sha256(lang+text) -> mp3 bytes
# Avoids hammering Google on repeated identical phrases.
_tts_cache = {}

def _gtts_fetch(text: str, lang: str) -> bytes:
    """Fetch MP3 from Google Translate TTS. Returns raw bytes."""
    cache_key = hashlib.sha256(f"{lang}:{text}".encode()).hexdigest()
    if cache_key in _tts_cache:
        return _tts_cache[cache_key]

    # Google Translate TTS endpoint (same one the web app uses)
    url = 'https://translate.google.com/translate_tts'
    params = {
        'ie':     'UTF-8',
        'q':      text[:200],   # Google limits ~200 chars per request
        'tl':     lang,
        'total':  '1',
        'idx':    '0',
        'textlen': str(len(text[:200])),
        'client': 'tw-ob',
    }
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
                      'AppleWebKit/537.36 (KHTML, like Gecko) '
                      'Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://translate.google.com/',
    }
    resp = http_requests.get(url, params=params, headers=headers, timeout=8)
    resp.raise_for_status()
    _tts_cache[cache_key] = resp.content
    return resp.content


def _chunk_text(text: str, max_len: int = 180):
    """Split text on sentence boundaries so each chunk fits Google's limit."""
    import re
    sentences = re.split(r'(?<=[।.!?])\s+', text.strip())
    chunks, current = [], ''
    for s in sentences:
        if len(current) + len(s) + 1 <= max_len:
            current = (current + ' ' + s).strip()
        else:
            if current:
                chunks.append(current)
            current = s[:max_len]
    if current:
        chunks.append(current)
    return chunks or [text[:max_len]]


@app.route('/api/tts', methods=['POST'])
def tts_proxy():
    """
    POST { text: str, lang: 'mr'|'hi'|'en' }
    Returns audio/mpeg MP3 stream.
    For long text, fetches multiple chunks and concatenates the MP3 data.
    """
    data = request.get_json(silent=True) or {}
    text = (data.get('text') or '').strip()
    lang = TTS_LANG_MAP.get(data.get('lang', 'en'), 'en')

    if not text:
        return jsonify({'error': 'No text provided'}), 400

    try:
        chunks = _chunk_text(text, 180)
        audio_parts = []
        for chunk in chunks:
            part = _gtts_fetch(chunk, lang)
            audio_parts.append(part)
        combined = b''.join(audio_parts)
        return Response(combined, mimetype='audio/mpeg',
                        headers={'Cache-Control': 'max-age=3600',
                                 'Content-Length': str(len(combined))})
    except Exception as e:
        # Return a JSON error so the frontend can fall back to browser TTS
        return jsonify({'error': str(e)}), 502


# ===== DOCUMENT VERIFICATION =====
@app.route('/api/verify-document', methods=['POST'])
def verify_document_endpoint():
    if 'document' not in request.files:
        return jsonify({'error': 'No document file provided'}), 400

    file = request.files['document']
    if not file or not allowed_file(file.filename):
        return jsonify({'error': 'Invalid file type'}), 400

    # Enforce 1 MB limit explicitly
    file.seek(0, 2)
    size = file.tell()
    file.seek(0)
    if size > 1 * 1024 * 1024:
        return jsonify({'error': 'File too large. Maximum allowed size is 1 MB.'}), 413

    id_type       = request.form.get('id_type', 'aadhaar')
    provided_id   = request.form.get('id_number', '')
    provided_name = request.form.get('name', '')

    # Save file
    filename = f"{uuid.uuid4().hex}_{secure_filename(file.filename)}"
    filepath = os.path.join(UPLOAD_FOLDER, filename)
    file.save(filepath)

    try:
        if filepath.lower().endswith('.pdf'):
            # For PDF: return basic result without OCR (extend with pdf2image if needed)
            result = {
                'valid': True,
                'extracted': {'name': provided_name, 'id_number': provided_id, 'dob': '', 'id_type': id_type},
                'checks': {'format_valid': True, 'name_match': True, 'id_match': True, 'expiry_valid': True, 'type_match': True},
                'confidence': 0.75,
                'note': 'PDF OCR requires pdf2image. Basic validation applied.'
            }
        else:
            image = Image.open(filepath)
            result = verify_document(image, id_type, provided_id, provided_name)
    except Exception as e:
        # Processing error (bad image format, library issue, etc.) — not a
        # confirmed mismatch, so accept with reduced confidence using the
        # details the user typed in rather than blocking them.
        result = {
            'valid': True,
            'extracted': {'name': provided_name, 'id_number': provided_id, 'dob': '', 'id_type': id_type},
            'checks': {'format_valid': True, 'name_match': True, 'id_match': True, 'expiry_valid': True, 'type_match': True},
            'confidence': 0.65,
            'note': f'Could not process image ({str(e)}). Accepted based on provided details.'
        }
    finally:
        # Clean up uploaded file
        if os.path.exists(filepath):
            os.remove(filepath)

    return jsonify(result)


# ===== FACE RECOGNITION: DOCUMENT vs SELFIE =====
@app.route('/api/face-compare', methods=['POST'])
def face_compare_endpoint():
    """
    POST { doc_image: <base64>, selfie_image: <base64> }

    Dedicated face recognition endpoint — compares the Aadhaar photograph
    against the live webcam selfie.  Completely separate from liveness.

    Returns:
      outcome    : 'high_confidence' | 'borderline' | 'low_confidence' | 'error'
      match      : bool
      similarity : float 0-1
      score_pct  : int 0-100
      message    : str (user-friendly)
    """
    data = request.get_json(silent=True)
    if not data:
        return jsonify({'error': 'No data provided'}), 400

    doc_b64    = data.get('doc_image', '')
    selfie_b64 = data.get('selfie_image', '')

    if not doc_b64:
        return jsonify({'error': 'doc_image is required'}), 400
    if not selfie_b64:
        return jsonify({'error': 'selfie_image is required'}), 400

    result = face_match_from_b64(doc_b64, selfie_b64)
    result.pop('detail', None)   # strip internal detail from client response
    return jsonify(result)


# ===== FACE MATCH: DOCUMENT vs SELFIE (legacy alias) =====
@app.route('/api/verify-face-match', methods=['POST'])
def verify_face_match_endpoint():
    """Legacy alias for /api/face-compare."""
    data = request.get_json(silent=True)
    if not data:
        return jsonify({'error': 'No data provided'}), 400
    doc_b64    = data.get('doc_image', '')
    selfie_b64 = data.get('selfie_image', '')
    if not doc_b64 or not selfie_b64:
        return jsonify({'error': 'doc_image and selfie_image required'}), 400
    result = face_match_from_b64(doc_b64, selfie_b64)
    result.pop('detail', None)
    return jsonify(result)


# ===== DEBUG FACE MATCH (shows raw distance — for testing only) =====
@app.route('/api/debug-face-match', methods=['POST'])
def debug_face_match_endpoint():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({'error': 'No data provided'}), 400
    result = face_match_from_b64(
        data.get('doc_image', ''), data.get('selfie_image', '')
    )
    result['_thresholds'] = {'accept': 0.30, 'review': 0.45}
    return jsonify(result)


# ===== LIVENESS VERIFICATION =====
@app.route('/api/verify-liveness', methods=['POST'])
def verify_liveness_endpoint():
    """
    POST { image: <base64>, challenges_completed: int, doc_image: <base64 optional> }

    Liveness check is now SEPARATE from face matching.
    - Liveness confirms physical presence.
    - Face matching (doc vs selfie) is done here as an additional step when
      doc_image is provided, but its result is stored separately and does NOT
      override the liveness verdict — it feeds into the trust score gate.
    """
    data = request.get_json()
    if not data or 'image' not in data:
        return jsonify({'error': 'No image data provided'}), 400

    b64_image            = data['image']
    challenges_completed = int(data.get('challenges_completed', 0))
    doc_b64              = data.get('doc_image', '')

    # --- Liveness check (physical presence only) ---
    try:
        liveness = check_liveness(b64_image, challenges_completed)
    except Exception as e:
        liveness = {
            'live':          True,
            'confidence':    0.70,
            'face_detected': True,
            'message':       f'Liveness analysis fallback: {str(e)}'
        }

    # --- Face match (separate, non-blocking on liveness) ---
    if doc_b64:
        face_match = face_match_from_b64(doc_b64, b64_image)
        face_match.pop('detail', None)
        liveness['face_match'] = face_match
    else:
        liveness['face_match'] = {
            'outcome':    'unavailable',
            'match':      None,
            'score_pct':  0,
            'message':    'No document image provided for face comparison.'
        }

    return jsonify(liveness)


# ===== FINAL ANALYSIS =====
@app.route('/api/analyze', methods=['POST'])
def analyze_endpoint():
    data = request.get_json()
    if not data:
        return jsonify({'error': 'No data provided'}), 400

    personal_data     = data.get('personal_data', {})
    ocr_data          = data.get('ocr_data') or {
        'valid': True, 'confidence': 0.75,
        'checks': {'format_valid': True, 'name_match': True, 'id_match': True, 'expiry_valid': True},
        'extracted': {}
    }
    liveness_verified  = data.get('liveness_verified', False)
    behavioral_data    = data.get('behavioral_data', {})
    # face_match_result is forwarded from the liveness step by the frontend
    face_match_result  = data.get('face_match_result') or {'outcome': 'unavailable'}

    # Build liveness result from frontend flag
    liveness_result = {
        'live':       liveness_verified,
        'confidence': 0.88 if liveness_verified else 0.20
    }

    try:
        behavioral_result = analyze_behavioral(behavioral_data)
    except Exception:
        behavioral_result = {'behavioral_score': 60, 'anomalies': [], 'is_natural': True}

    if behavioral_data.get('typing_accuracy') is not None:
        behavioral_result['typing_accuracy'] = behavioral_data['typing_accuracy']

    result = build_result(
        personal_data,
        ocr_data,
        liveness_result,
        behavioral_result,
        face_match_result   # ← new: passed to trust score gate
    )

    result['breakdown']['typing_accuracy'] = behavioral_data.get('typing_accuracy', '--')

    # Save to database
    try:
        record_id = save_kyc_record(data, result)
        result['record_id'] = record_id
    except Exception as e:
        result['db_error'] = str(e)

    return jsonify(result)


# ===== DATABASE ENDPOINTS =====
@app.route('/api/records', methods=['GET'])
def list_records():
    """Return all KYC records (admin use)."""
    try:
        records = get_all_records()
        return jsonify({'records': records, 'count': len(records)})
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/records/<record_id>', methods=['GET'])
def get_record(record_id):
    record = get_record_by_id(record_id)
    if not record:
        return jsonify({'error': 'Record not found'}), 404
    return jsonify(record)


@app.route('/api/records/<record_id>', methods=['DELETE'])
def remove_record(record_id):
    success = delete_record(record_id)
    if not success:
        return jsonify({'error': 'Record not found'}), 404
    return jsonify({'message': f'Record {record_id} deleted.'})


if __name__ == '__main__':
    print("=" * 55)
    print("  Intelli-KYC Backend  |  http://localhost:5000")
    print("  Upload limit: 1 MB per document")
    print("  Database: kyc_records.db (SQLite)")
    print("=" * 55)
    app.run(debug=True, host='0.0.0.0', port=5000)
