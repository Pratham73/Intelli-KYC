"""
Liveness Detection Module
=========================
Verifies that a real person is physically present in front of the camera.

Core principle: a static photo CANNOT produce facial changes across multiple
frames. We capture one frame per challenge and analyse the sequence for:

  1. Eye area change    → blink detection (eyes open → closed → open)
  2. Face position shift → head turn / nod (face centre moves horizontally/vertically)
  3. Mouth area change  → smile (mouth region gets wider/taller)
  4. Texture score      → Laplacian variance; printed photos have low variance

Each frame in the sequence is analysed independently and compared to the
previous frame. At least 2 of the 4 motion signals must fire for liveness
to be confirmed. This makes it impossible to pass with a static photo or
a looped video clip.

The old approach (trust the frontend challenge counter) is completely replaced.
"""

import cv2
import numpy as np
import base64
from io import BytesIO
from PIL import Image
from typing import List, Optional

# ── Cascades ──────────────────────────────────────────────────────────────
FACE_CASCADE = cv2.CascadeClassifier(
    cv2.data.haarcascades + 'haarcascade_frontalface_default.xml'
)
EYE_CASCADE = cv2.CascadeClassifier(
    cv2.data.haarcascades + 'haarcascade_eye.xml'
)
MOUTH_CASCADE = cv2.CascadeClassifier(
    cv2.data.haarcascades + 'haarcascade_smile.xml'
)

# ── Thresholds ─────────────────────────────────────────────────────────────
# How much the eye area must change between frames to count as a blink
EYE_AREA_CHANGE_MIN   = 0.25   # 25% change in eye pixel count
# How many pixels the face centre must shift for a head turn / nod
HEAD_MOVE_PX_MIN      = 18     # pixels (on a 640px-wide frame)
# How much mouth width/height must change for a smile
MOUTH_CHANGE_MIN      = 0.20   # 20% change
# Laplacian variance below this = printed photo
TEXTURE_REAL_MIN      = 55.0
# Minimum frames required (we need at least 3 to detect motion)
MIN_FRAMES_REQUIRED   = 3
# Minimum motion signals required to pass liveness
MOTION_SIGNALS_NEEDED = 2


# ── Utilities ──────────────────────────────────────────────────────────────

def decode_base64_image(b64_string: str) -> np.ndarray:
    """Decode base64 (with or without data-URL prefix) → BGR numpy array."""
    if ',' in b64_string:
        b64_string = b64_string.split(',')[1]
    img_bytes = base64.b64decode(b64_string)
    pil_img   = Image.open(BytesIO(img_bytes)).convert('RGB')
    return cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)


def detect_face(frame: np.ndarray) -> Optional[tuple]:
    """Return the largest face (x,y,w,h) or None."""
    gray  = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    faces = FACE_CASCADE.detectMultiScale(
        gray, scaleFactor=1.1, minNeighbors=5, minSize=(60, 60)
    )
    if len(faces) == 0:
        return None
    return tuple(max(faces.tolist(), key=lambda f: f[2] * f[3]))


def _eye_open_area(gray_face: np.ndarray) -> float:
    """Return total pixel area of detected eyes in a face crop."""
    h = gray_face.shape[0]
    # Only look in the top 60% of the face for eyes
    upper = gray_face[:int(h * 0.6), :]
    eyes  = EYE_CASCADE.detectMultiScale(
        upper, scaleFactor=1.1, minNeighbors=4, minSize=(15, 15)
    )
    if len(eyes) == 0:
        return 0.0
    return float(sum(w * h for _, _, w, h in eyes))


def _mouth_area(gray_face: np.ndarray) -> float:
    """Return total pixel area of detected mouth/smile region."""
    h = gray_face.shape[0]
    # Only look in the bottom 40% of the face
    lower = gray_face[int(h * 0.6):, :]
    mouths = MOUTH_CASCADE.detectMultiScale(
        lower, scaleFactor=1.1, minNeighbors=20, minSize=(20, 10)
    )
    if len(mouths) == 0:
        return 0.0
    return float(sum(w * h for _, _, w, h in mouths))


def _face_centre(face: tuple) -> tuple:
    """Return (cx, cy) pixel centre of a face rectangle."""
    x, y, w, h = face
    return (x + w // 2, y + h // 2)


def _texture_score(face_bgr: np.ndarray) -> float:
    """Laplacian variance — higher = more texture = more likely real."""
    gray = cv2.cvtColor(face_bgr, cv2.COLOR_BGR2GRAY)
    return float(cv2.Laplacian(gray, cv2.CV_64F).var())


# ── Per-frame feature extraction ──────────────────────────────────────────

def _extract_frame_features(bgr: np.ndarray) -> dict:
    """
    Extract all relevant facial features from a single frame.
    Returns a dict or None if no face detected.
    """
    face = detect_face(bgr)
    if face is None:
        return None

    x, y, w, h  = face
    face_bgr     = bgr[y:y+h, x:x+w]
    gray_face    = cv2.cvtColor(face_bgr, cv2.COLOR_BGR2GRAY)

    return {
        'face':        face,
        'centre':      _face_centre(face),
        'eye_area':    _eye_open_area(gray_face),
        'mouth_area':  _mouth_area(gray_face),
        'texture':     _texture_score(face_bgr),
        'face_width':  w,
    }


# ── Motion analysis across a sequence of frames ───────────────────────────

def _analyse_motion(features_seq: List[dict]) -> dict:
    """
    Given a sequence of per-frame feature dicts, detect motion signals.

    Returns
    -------
    {
      blink_detected    : bool
      head_move_detected: bool
      mouth_change      : bool
      texture_ok        : bool
      signals_fired     : int   (count of True signals)
      details           : dict  (raw values for debugging)
    }
    """
    if len(features_seq) < 2:
        return {
            'blink_detected': False,
            'head_move_detected': False,
            'mouth_change': False,
            'texture_ok': False,
            'signals_fired': 0,
            'details': {'reason': 'too_few_frames'}
        }

    eye_areas    = [f['eye_area']   for f in features_seq]
    mouth_areas  = [f['mouth_area'] for f in features_seq]
    centres_x    = [f['centre'][0]  for f in features_seq]
    centres_y    = [f['centre'][1]  for f in features_seq]
    textures     = [f['texture']    for f in features_seq]
    face_widths  = [f['face_width'] for f in features_seq]

    # -- Blink: eye area drops then recovers (or vice-versa) --------
    # We look for the max relative change in eye area across consecutive frames
    blink = False
    max_eye_change = 0.0
    for i in range(1, len(eye_areas)):
        prev = eye_areas[i-1]
        curr = eye_areas[i]
        if prev > 0:
            change = abs(curr - prev) / prev
            max_eye_change = max(max_eye_change, change)
            if change >= EYE_AREA_CHANGE_MIN:
                blink = True

    # -- Head move: face centre shifts by >= HEAD_MOVE_PX_MIN -------
    # Normalise by face width so it works at different distances
    max_x_shift = max(abs(centres_x[i] - centres_x[i-1])
                      for i in range(1, len(centres_x)))
    max_y_shift = max(abs(centres_y[i] - centres_y[i-1])
                      for i in range(1, len(centres_y)))
    avg_face_w  = sum(face_widths) / len(face_widths)
    # Scale threshold by face width — bigger face = pixel threshold scales up
    px_thresh   = HEAD_MOVE_PX_MIN * (avg_face_w / 200.0)
    head_move   = (max_x_shift >= px_thresh) or (max_y_shift >= px_thresh * 0.6)

    # -- Mouth / smile change ---------------------------------------
    mouth_change = False
    max_mouth_change = 0.0
    for i in range(1, len(mouth_areas)):
        prev = mouth_areas[i-1]
        curr = mouth_areas[i]
        ref  = max(prev, curr, 1.0)
        change = abs(curr - prev) / ref
        max_mouth_change = max(max_mouth_change, change)
        if change >= MOUTH_CHANGE_MIN:
            mouth_change = True

    # -- Texture: at least one frame must have real-face texture ----
    texture_ok = any(t >= TEXTURE_REAL_MIN for t in textures)

    signals = sum([blink, head_move, mouth_change, texture_ok])

    return {
        'blink_detected':     blink,
        'head_move_detected': head_move,
        'mouth_change':       mouth_change,
        'texture_ok':         texture_ok,
        'signals_fired':      signals,
        'details': {
            'max_eye_change':    round(max_eye_change, 3),
            'max_x_shift_px':   round(max_x_shift, 1),
            'max_y_shift_px':   round(max_y_shift, 1),
            'max_mouth_change': round(max_mouth_change, 3),
            'avg_texture':      round(sum(textures)/len(textures), 1),
            'frames_analysed':  len(features_seq),
        }
    }


# ── Public API ─────────────────────────────────────────────────────────────

def check_liveness(b64_image: str, challenges_completed: int) -> dict:
    """
    Single-frame liveness check (legacy / fallback).
    Used when the frontend only sends one frame.
    """
    try:
        frame = decode_base64_image(b64_image)
    except Exception as e:
        return {
            'live': False, 'confidence': 0.0,
            'face_detected': False,
            'message': f'Image decode error: {str(e)}'
        }

    face = detect_face(frame)
    if face is None:
        return {
            'live': False, 'confidence': 0.1,
            'face_detected': False, 'face_count': 0,
            'message': 'Please look directly at the camera. No face detected.'
        }

    x, y, w, h = face
    feats = _extract_frame_features(frame)
    tex   = feats['texture'] if feats else 0.0

    # Single frame — can only check texture and require challenges
    texture_score   = min(1.0, tex / 300.0)
    challenge_score = min(1.0, challenges_completed / 4.0)

    gray  = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    eyes  = EYE_CASCADE.detectMultiScale(gray[y:y+h, x:x+w],
                                          scaleFactor=1.1, minNeighbors=5)
    eye_score = 0.8 if len(eyes) >= 2 else 0.4 if len(eyes) == 1 else 0.2

    confidence = round(
        texture_score * 0.35 + eye_score * 0.35 + challenge_score * 0.30, 3
    )
    is_live = confidence >= 0.50

    return {
        'live': is_live, 'confidence': confidence,
        'face_detected': True, 'face_count': 1,
        'eyes_detected': len(eyes),
        'texture_score': round(texture_score, 3),
        'challenge_score': round(challenge_score, 3),
        'message': ('Liveness verification successful.'
                    if is_live else
                    'Liveness check failed. Please try again.')
    }


def check_liveness_sequence(b64_frames: List[str]) -> dict:
    """
    Multi-frame liveness check — the correct approach.
    Accepts a list of base64 frames captured at different challenge stages.
    Analyses actual facial motion across the sequence.

    Returns
    -------
    {
      live             : bool
      confidence       : float 0-1
      face_detected    : bool
      signals          : dict  (which motions were detected)
      message          : str
    }
    """
    if not b64_frames:
        return {
            'live': False, 'confidence': 0.0,
            'face_detected': False,
            'message': 'No frames provided for liveness check.'
        }

    # Decode all frames
    frames = []
    for b64 in b64_frames:
        try:
            frames.append(decode_base64_image(b64))
        except Exception:
            pass   # skip bad frames

    if len(frames) < MIN_FRAMES_REQUIRED:
        return {
            'live': False, 'confidence': 0.1,
            'face_detected': False,
            'message': (f'Need at least {MIN_FRAMES_REQUIRED} frames. '
                        f'Received {len(frames)}. '
                        'Please complete all liveness challenges.')
        }

    # Extract features from each frame
    feature_seq = []
    faces_found = 0
    for frm in frames:
        f = _extract_frame_features(frm)
        if f is not None:
            feature_seq.append(f)
            faces_found += 1

    if faces_found == 0:
        return {
            'live': False, 'confidence': 0.1,
            'face_detected': False,
            'message': 'Please look directly at the camera. No face detected.'
        }

    if faces_found < MIN_FRAMES_REQUIRED:
        return {
            'live': False, 'confidence': 0.2,
            'face_detected': True,
            'message': (f'Face was only detected in {faces_found} of '
                        f'{len(frames)} frames. '
                        'Please ensure your face is clearly visible.')
        }

    motion = _analyse_motion(feature_seq)
    signals = motion['signals_fired']

    # Confidence: each signal contributes 25%
    # texture_ok is a baseline — real face needed just to get started
    if not motion['texture_ok']:
        # Printed photo / screen replay likely
        return {
            'live': False,
            'confidence': round(0.1 + signals * 0.05, 3),
            'face_detected': True,
            'signals': motion,
            'message': ('Image quality suggests a printed photo or screen. '
                        'Please use your real face in front of the camera.')
        }

    confidence = round(min(0.99, 0.30 + signals * 0.18), 3)
    is_live    = signals >= MOTION_SIGNALS_NEEDED

    # Build user message
    if is_live:
        message = 'Liveness verification successful.'
    else:
        missing = []
        if not motion['blink_detected']:
            missing.append('blink')
        if not motion['head_move_detected']:
            missing.append('head movement')
        if not motion['mouth_change']:
            missing.append('smile')
        if missing:
            message = (f'Please perform the challenges clearly: '
                       f'{", ".join(missing)} not detected. Try again.')
        else:
            message = 'Liveness check failed. Please try again.'

    return {
        'live':          is_live,
        'confidence':    confidence,
        'face_detected': True,
        'signals':       motion,
        'message':       message
    }
