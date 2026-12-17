"""
Face Recognition Module — Intelli-KYC
======================================
Compares the photograph on an Aadhaar card against a live webcam selfie.
Completely separate from liveness detection.

Model: DeepFace + Facenet512 (primary) → HSV histogram (fallback)
Metric: Cosine distance (lower = more similar)

Calibrated thresholds (DeepFace Facenet512 + cosine):
  DeepFace recommended EER threshold = 0.30
  ACCEPT  : distance <= 0.30  → HIGH_CONFIDENCE  (same person)
  REVIEW  : distance <= 0.45  → BORDERLINE        (possible same person,
                                                    older photo / lighting)
  REJECT  : distance >  0.45  → LOW_CONFIDENCE   (different person)

The 0.30–0.45 review band handles the aged-photo problem without
blindly accepting every face — a friend's face typically produces
distances > 0.50 against a different person's Aadhaar.

Preprocessing pipeline (both images):
  1. Haar cascade face detection (loose params for small ID photos)
  2. Largest face crop + 15% padding for chin/forehead
  3. Resize to 160×160
  4. CLAHE equalisation on L-channel (handles lighting differences)
"""

import cv2
import numpy as np
import base64
import os
import tempfile
from io import BytesIO
from PIL import Image
from typing import Optional, Tuple

# ── Thresholds (Facenet512 + cosine, confirmed by DeepFace.verify()) ──────
ACCEPT_DIST = 0.30   # DeepFace EER threshold — same person
REVIEW_DIST = 0.45   # tolerance band for aged/varied photos

# Histogram fallback (less accurate — tighter bars)
HIST_ACCEPT = 0.90
HIST_REVIEW = 0.82

# Quality thresholds
BLUR_MIN      = 50.0   # Laplacian variance below this = too blurry
FACE_RATIO_MIN = 0.015  # face area / image area

# Outcome labels
HIGH   = 'high_confidence'
BORDER = 'borderline'
LOW    = 'low_confidence'
ERROR  = 'error'

_CASCADE = cv2.CascadeClassifier(
    cv2.data.haarcascades + 'haarcascade_frontalface_default.xml'
)


# ── Utilities ──────────────────────────────────────────────────────────────

def decode_b64(b64: str) -> np.ndarray:
    if ',' in b64:
        b64 = b64.split(',')[1]
    data = base64.b64decode(b64)
    img  = Image.open(BytesIO(data)).convert('RGB')
    return cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)


def _detect_faces(bgr: np.ndarray, loose: bool = False) -> list:
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    if loose:
        for scale, nbrs, minsize in [(1.05, 4, (28, 28)),
                                      (1.03, 3, (20, 20)),
                                      (1.08, 3, (22, 22))]:
            faces = _CASCADE.detectMultiScale(gray, scale, nbrs, minSize=minsize)
            if len(faces) > 0:
                return faces.tolist()
        return []
    faces = _CASCADE.detectMultiScale(gray, 1.1, 5, minSize=(60, 60))
    return faces.tolist() if len(faces) > 0 else []


def _crop_and_preprocess(bgr: np.ndarray,
                          face: Tuple[int, int, int, int],
                          size: int = 160) -> np.ndarray:
    x, y, w, h = face
    px = int(w * 0.15)
    py = int(h * 0.15)
    x1 = max(0, x - px);  y1 = max(0, y - py)
    x2 = min(bgr.shape[1], x + w + px)
    y2 = min(bgr.shape[0], y + h + py)
    crop    = bgr[y1:y2, x1:x2]
    resized = cv2.resize(crop, (size, size), interpolation=cv2.INTER_AREA)
    # CLAHE on L channel (handles lighting variation)
    lab = cv2.cvtColor(resized, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    l = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(l)
    return cv2.cvtColor(cv2.merge([l, a, b]), cv2.COLOR_LAB2BGR)


def _blur(bgr: np.ndarray) -> float:
    return float(cv2.Laplacian(cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY),
                               cv2.CV_64F).var())


# ── Histogram fallback embedding ──────────────────────────────────────────

def _hist_emb(face_bgr: np.ndarray) -> np.ndarray:
    r = cv2.resize(face_bgr, (64, 64))
    h = cv2.cvtColor(r, cv2.COLOR_BGR2HSV)
    hh = cv2.calcHist([h], [0], None, [32], [0, 180]).flatten()
    sh = cv2.calcHist([h], [1], None, [32], [0, 256]).flatten()
    vh = cv2.calcHist([h], [2], None, [32], [0, 256]).flatten()
    e  = np.concatenate([hh, sh, vh]).astype(np.float32)
    n  = np.linalg.norm(e)
    return e / n if n > 0 else e


# ── DeepFace comparison ───────────────────────────────────────────────────

def _deepface_compare(doc_bgr: np.ndarray, selfie_bgr: np.ndarray) -> Optional[dict]:
    try:
        from deepface import DeepFace  # type: ignore
        d1 = d2 = None
        with tempfile.NamedTemporaryFile(suffix='.jpg', delete=False) as f:
            d1 = f.name; cv2.imwrite(d1, doc_bgr)
        with tempfile.NamedTemporaryFile(suffix='.jpg', delete=False) as f:
            d2 = f.name; cv2.imwrite(d2, selfie_bgr)
        try:
            return DeepFace.verify(d1, d2,
                                   model_name='Facenet512',
                                   distance_metric='cosine',
                                   enforce_detection=False,
                                   align=True,
                                   silent=True)
        finally:
            for p in [d1, d2]:
                try: os.remove(p)
                except OSError: pass
    except Exception:
        return None


# ── Main public API ───────────────────────────────────────────────────────

def compare_faces(doc_bgr: np.ndarray, selfie_bgr: np.ndarray) -> dict:
    """
    Compare face in document image against face in selfie.

    Returns dict:
      outcome     : 'high_confidence' | 'borderline' | 'low_confidence' | 'error'
      match       : bool
      similarity  : float 0-1  (higher = more similar)
      score_pct   : int 0-100  (display-friendly percentage)
      method      : str
      doc_face    : bool
      selfie_face : bool
      message     : str  (user-friendly)
    """
    # ── detect faces ──────────────────────────────────────────────────
    doc_faces    = _detect_faces(doc_bgr,    loose=True)
    selfie_faces = _detect_faces(selfie_bgr, loose=False)

    doc_face    = max(doc_faces,    key=lambda f: f[2]*f[3]) if doc_faces    else None
    selfie_face = max(selfie_faces, key=lambda f: f[2]*f[3]) if selfie_faces else None

    # ── quality / detection errors ────────────────────────────────────
    if not doc_face:
        return _err(False, True if selfie_face else False,
                    'Unable to detect face in the uploaded document. '
                    'Please upload a clearer Aadhaar card photo.',
                    'doc_face_not_found')

    if not selfie_face:
        return _err(True, False,
                    'Unable to detect face. '
                    'Please look directly at the camera and try again.',
                    'selfie_face_not_found')

    if len(selfie_faces) > 1:
        return _err(True, True,
                    'Multiple faces detected in camera. '
                    'Please ensure only you are visible.',
                    'multiple_faces')

    # quality check — blur
    doc_blur    = _blur(doc_bgr)
    selfie_blur = _blur(selfie_bgr)
    if selfie_blur < BLUR_MIN:
        return _err(True, True,
                    'Camera image is too blurry. '
                    'Please ensure good lighting and hold still.',
                    'selfie_too_blurry')

    # ── preprocess ────────────────────────────────────────────────────
    doc_crop    = _crop_and_preprocess(doc_bgr,    tuple(doc_face))
    selfie_crop = _crop_and_preprocess(selfie_bgr, tuple(selfie_face))

    # ── primary: DeepFace Facenet512 ──────────────────────────────────
    df = _deepface_compare(doc_crop, selfie_crop)

    if df is not None:
        dist = max(0.0, min(1.0, float(df.get('distance', 1.0))))
        sim  = round(1.0 - dist, 3)
        pct  = round(sim * 100)

        if dist <= ACCEPT_DIST:
            return _result(HIGH, True,  sim, pct, 'deepface_facenet512',
                           'Face match successful. '
                           'Aadhaar photograph matches your live face.',
                           f'distance={dist:.4f}')
        if dist <= REVIEW_DIST:
            return _result(BORDER, False, sim, pct, 'deepface_facenet512',
                           'Face match requires manual review. '
                           'This may be due to an older photograph or lighting differences.',
                           f'distance={dist:.4f}')
        return _result(LOW, False, sim, pct, 'deepface_facenet512',
                       'Face does not match. '
                       'The Aadhaar photograph does not match your live face.',
                       f'distance={dist:.4f}')

    # ── fallback: histogram ───────────────────────────────────────────
    sim = round(float(np.dot(_hist_emb(doc_crop), _hist_emb(selfie_crop))), 3)
    pct = round(sim * 100)

    if sim >= HIST_ACCEPT:
        return _result(HIGH, True,  sim, pct, 'histogram_fallback',
                       'Face match successful.',
                       f'hist_sim={sim:.3f}')
    if sim >= HIST_REVIEW:
        return _result(BORDER, False, sim, pct, 'histogram_fallback',
                       'Face match requires manual review.',
                       f'hist_sim={sim:.3f}')
    return _result(LOW, False, sim, pct, 'histogram_fallback',
                   'Face does not match.',
                   f'hist_sim={sim:.3f}')


def face_match_from_b64(doc_b64: str, selfie_b64: str) -> dict:
    """Entry point: accepts base64 strings."""
    try:
        return compare_faces(decode_b64(doc_b64), decode_b64(selfie_b64))
    except Exception as e:
        return _err(False, False,
                    'Face verification is currently unavailable. Please try again.',
                    f'exception: {e}')


# ── Internal builders ─────────────────────────────────────────────────────

def _result(outcome, match, sim, pct, method, message, detail=''):
    return {
        'outcome':     outcome,
        'match':       match,
        'similarity':  sim,
        'score_pct':   pct,
        'method':      method,
        'doc_face':    True,
        'selfie_face': True,
        'message':     message,
        'detail':      detail,
    }


def _err(doc_face, selfie_face, message, detail=''):
    return {
        'outcome':     ERROR,
        'match':       False,
        'similarity':  0.0,
        'score_pct':   0,
        'method':      'none',
        'doc_face':    doc_face,
        'selfie_face': selfie_face,
        'message':     message,
        'detail':      detail,
    }
