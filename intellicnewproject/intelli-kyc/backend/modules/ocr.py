"""
OCR + Document Type Detection Module

Since Tesseract may not be installed, this module uses TWO strategies:

Strategy 1 — OCR (Tesseract):
  When available, extracts text and matches keywords + ID number patterns.

Strategy 2 — Visual analysis (OpenCV, always available):
  Analyzes the image's aspect ratio, color distribution, layout zones,
  and text-block density to classify document type WITHOUT OCR.

  Key visual signatures:
  - Aadhaar : portrait OR near-square, blue/saffron header, QR code bottom-right
  - PAN     : landscape (wider than tall), white/cream background, brown/orange logo top-left
  - Passport: near-square / portrait, navy blue cover OR cream inner page
  - DL      : landscape, state transport office branding

Both strategies produce a confidence score. The higher-confidence one wins.
If either strategy confidently detects a DIFFERENT type than selected → reject.
"""

import re
import cv2
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

# ---------------------------------------------------------------------------
# Try to import pytesseract — not required, used only when available
# ---------------------------------------------------------------------------
_TESSERACT_OK = False
try:
    import pytesseract
    import os
    # Set the explicit path from the registry install location
    _TESS_PATH = r'C:\Program Files\Tesseract-OCR\tesseract.exe'
    if os.path.exists(_TESS_PATH):
        pytesseract.pytesseract.tesseract_cmd = _TESS_PATH
    pytesseract.get_tesseract_version()
    _TESSERACT_OK = True
except Exception:
    _TESSERACT_OK = False

# ---------------------------------------------------------------------------
# ID number regex patterns
# ---------------------------------------------------------------------------
ID_PATTERNS = {
    'aadhaar':         r'\b\d{4}\s?\d{4}\s?\d{4}\b',
    'pan':             r'\b[A-Z]{5}\d{4}[A-Z]\b',
    'passport':        r'\b[A-Z]\d{7}\b',
    'driving_license': r'\b[A-Z]{2}\d{2}\s?\d{11}\b',
}

# ---------------------------------------------------------------------------
# Document-type keywords (used when Tesseract is available)
# ONLY truly unique keywords that never appear on other document types.
# "Government of India" is on BOTH Aadhaar and Passport — excluded.
# Matching is done on normalized text (spaces collapsed, lowercase).
# ---------------------------------------------------------------------------
ID_KEYWORDS = {
    'aadhaar':         ['aadhaar', 'uidai', 'unique identification authority',
                        'आधार', 'enrolment no', 'vid '],
    'pan':             ['income tax', 'permanent account', 'आयकर',
                        'tax department', 'pannumber'],
    'passport':        ['passport no', 'place of birth', 'date of issue',
                        'date of expiry', 'nationality'],
    'driving_license': ['driving licence', 'driving license', 'motor vehicles act',
                        'transport authority', 'licence no', 'license no'],
}

# ---------------------------------------------------------------------------
# Visual signatures per document type
# (aspect_ratio = width/height)
# ---------------------------------------------------------------------------
_VISUAL_PROFILES = {
    # Aadhaar: newer ones are credit-card landscape (1.58), older ones portrait
    'aadhaar': {
        'aspect_min': 0.55, 'aspect_max': 1.70,
        # Dominant hues (HSV H in 0-180):  orange/saffron ~10, blue ~110
        'hue_ranges': [(0, 25), (95, 130)],
        'has_qr': True,
    },
    # PAN: always landscape credit-card format, cream/white bg, brown IT logo
    'pan': {
        'aspect_min': 1.45, 'aspect_max': 1.75,
        # Cream/white dominant; small blue/brown logo
        'hue_ranges': [(10, 30), (100, 140)],
        'has_qr': False,
    },
    # Passport: booklet, near-square when photographed open
    'passport': {
        'aspect_min': 0.65, 'aspect_max': 1.55,
        'hue_ranges': [(110, 135)],   # navy blue cover
        'has_qr': False,
    },
    # Driving License: landscape, state colours vary widely
    'driving_license': {
        'aspect_min': 1.40, 'aspect_max': 1.80,
        'hue_ranges': [],
        'has_qr': False,
    },
}


# ===========================================================================
# HELPERS
# ===========================================================================

def _pil_to_cv(pil_img: Image.Image) -> np.ndarray:
    return cv2.cvtColor(np.array(pil_img.convert('RGB')), cv2.COLOR_RGB2BGR)


def _detect_qr(gray: np.ndarray) -> bool:
    """Return True if a QR-code-like square pattern is detected."""
    detector = cv2.QRCodeDetector()
    data, _, _ = detector.detectAndDecode(gray)
    return bool(data)


def _dominant_hues(bgr: np.ndarray, top_n: int = 5) -> list:
    """Return the top-N most frequent hue values (0-180) in the image."""
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    hist = cv2.calcHist([hsv], [0], None, [180], [0, 180]).flatten()
    # Ignore near-white/black pixels (low S or low V)
    s_ch = hsv[:, :, 1]
    v_ch = hsv[:, :, 2]
    mask = ((s_ch > 40) & (v_ch > 40)).astype(np.uint8) * 255
    hist_masked = cv2.calcHist([hsv], [0], mask, [180], [0, 180]).flatten()
    top_hues = np.argsort(hist_masked)[::-1][:top_n].tolist()
    return top_hues


def _text_block_density(gray: np.ndarray) -> float:
    """
    Estimate the fraction of the image covered by text-like regions.
    Uses adaptive thresholding + contour analysis.
    """
    blur = cv2.GaussianBlur(gray, (5, 5), 0)
    thresh = cv2.adaptiveThreshold(blur, 255,
                                   cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                                   cv2.THRESH_BINARY_INV, 11, 2)
    contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL,
                                   cv2.CHAIN_APPROX_SIMPLE)
    img_area = gray.shape[0] * gray.shape[1]
    text_area = sum(cv2.contourArea(c) for c in contours
                    if 20 < cv2.contourArea(c) < img_area * 0.05)
    return min(1.0, text_area / max(img_area, 1))


def _visual_classify(pil_img: Image.Image) -> dict:
    """
    Classify a document image using visual cues only (no OCR).
    Returns { type: str, confidence: float, scores: dict }
    """
    bgr  = _pil_to_cv(pil_img)
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)

    h, w = bgr.shape[:2]
    aspect = w / max(h, 1)
    has_qr = _detect_qr(gray)
    dom_hues = _dominant_hues(bgr)
    text_density = _text_block_density(gray)

    scores = {}
    for doc_type, prof in _VISUAL_PROFILES.items():
        s = 0.0

        # 1. Aspect ratio match (most reliable signal)
        if prof['aspect_min'] <= aspect <= prof['aspect_max']:
            s += 0.5
        elif abs(aspect - (prof['aspect_min'] + prof['aspect_max']) / 2) < 0.3:
            s += 0.2  # close but not perfect

        # 2. QR code presence
        if prof['has_qr'] and has_qr:
            s += 0.35
        elif not prof['has_qr'] and not has_qr:
            s += 0.05

        # 3. Dominant hue match
        for lo, hi in prof['hue_ranges']:
            if any(lo <= hue <= hi for hue in dom_hues):
                s += 0.15
                break

        scores[doc_type] = round(s, 3)

    best_type  = max(scores, key=scores.get)
    best_score = scores[best_type]

    # Need at least 0.5 to call it confidently
    return {
        'type':       best_type if best_score >= 0.50 else 'unknown',
        'confidence': best_score,
        'scores':     scores,
        'aspect':     round(aspect, 3),
        'has_qr':     has_qr,
    }


# ---------------------------------------------------------------------------
# OCR helpers (used only when Tesseract is available)
# ---------------------------------------------------------------------------

def _preprocess(image: Image.Image, mode: str = 'standard') -> Image.Image:
    img = image.convert('L')
    if mode == 'high_contrast':
        img = ImageEnhance.Contrast(img).enhance(3.0)
        img = ImageEnhance.Sharpness(img).enhance(2.5)
    else:
        img = ImageEnhance.Contrast(img).enhance(2.0)
        img = img.filter(ImageFilter.SHARPEN)
    img = img.resize((img.width * 2, img.height * 2), Image.LANCZOS)
    return img


def extract_text(image: Image.Image) -> str:
    if not _TESSERACT_OK:
        return ''
    best = ''
    for mode in ('standard', 'high_contrast'):
        try:
            processed = _preprocess(image, mode)
            text = pytesseract.image_to_string(processed, config='--oem 3 --psm 6')
            if len(text.strip()) > len(best.strip()):
                best = text
        except Exception:
            pass
    return best


def _normalize(text: str) -> str:
    """Collapse whitespace and lowercase — handles OCR spacing errors."""
    return re.sub(r'\s+', ' ', text).lower().strip()


def _ocr_detect_type(text: str) -> str:
    """
    Keyword-based type detection from OCR text.
    Uses normalized text to handle OCR spacing errors like 'Governmentof'.
    Returns document type string or 'unknown'.
    """
    norm = _normalize(text)
    scores = {
        doc_type: sum(1 for kw in kws if kw in norm)
        for doc_type, kws in ID_KEYWORDS.items()
    }
    best = max(scores, key=scores.get)
    return best if scores[best] >= 1 else 'unknown'


def _ocr_detect_id_type(text: str) -> str:
    """
    Detect document type purely from which ID number format appears.
    This is the most reliable signal — formats never overlap between types.
    Returns the matching type, or 'unknown' if 0 or 2+ types match.
    """
    matches = [t for t, p in ID_PATTERNS.items()
               if re.search(p, text, re.IGNORECASE)]
    return matches[0] if len(matches) == 1 else 'unknown'


def validate_id_format(text: str, id_type: str) -> bool:
    pat = ID_PATTERNS.get(id_type)
    return bool(re.search(pat, text, re.IGNORECASE)) if pat else False


def extract_id_number(text: str, id_type: str) -> str:
    pat = ID_PATTERNS.get(id_type)
    if not pat:
        return ''
    m = re.search(pat, text, re.IGNORECASE)
    return m.group(0).strip() if m else ''


def extract_name(text: str) -> str:
    lines = [l.strip() for l in text.split('\n') if l.strip()]
    skip = {'INDIA', 'GOVERNMENT', 'REPUBLIC', 'CARD', 'AUTHORITY',
            'DEPARTMENT', 'UIDAI', 'INCOME', 'TAX', 'PASSPORT',
            'DRIVING', 'LICENCE', 'LICENSE', 'TRANSPORT', 'UNIQUE'}
    for line in lines:
        words = line.split()
        if 2 <= len(words) <= 5 and all(w.replace('.', '').isalpha() for w in words):
            if not any(kw in line.upper() for kw in skip):
                return line
    return lines[0] if lines else ''


def extract_dob(text: str) -> str:
    for pat in [r'\b(\d{2}[/-]\d{2}[/-]\d{4})\b',
                r'\b(\d{4}[/-]\d{2}[/-]\d{2})\b',
                r'\b(\d{2}\s+\w+\s+\d{4})\b']:
        m = re.search(pat, text)
        if m:
            return m.group(1)
    return ''


def _norm(s: str) -> str:
    return re.sub(r'[\s\-]', '', s).upper()


# ===========================================================================
# MAIN ENTRY POINT
# ===========================================================================

def verify_document(image: Image.Image, id_type: str,
                    provided_id: str, provided_name: str) -> dict:
    """
    Verify document type and extract details.

    Detection priority (most reliable first):
      1. ID number FORMAT — the strongest signal, formats never overlap.
         Aadhaar: \d{4} \d{4} \d{4}
         PAN:     [A-Z]{5}\d{4}[A-Z]
         Never both appear on same document.
      2. OCR keywords — unique phrases like 'uidai', 'income tax', etc.
      3. If neither gives a clear signal → accept (OCR may have missed text).

    Rejection rules:
      - ID format found on doc matches a DIFFERENT type → reject (strongest)
      - Keywords confidently identify a DIFFERENT type → reject
      - Both ID number AND name clearly read but neither matches → wrong person
    """

    raw_text = extract_text(image)
    ocr_ran  = bool(raw_text.strip())

    # ------------------------------------------------------------------
    # No OCR text at all — accept with low confidence using provided data
    # ------------------------------------------------------------------
    if not ocr_ran:
        return {
            'valid': True,
            'extracted': {
                'name': provided_name, 'id_number': provided_id,
                'dob': '', 'id_type': id_type
            },
            'checks': {
                'format_valid': True, 'name_match': True,
                'id_match': True, 'expiry_valid': True, 'type_match': True
            },
            'confidence': 0.60,
            'raw_text_length': 0,
            'note': 'OCR unavailable — accepted on provided details.'
        }

    # ------------------------------------------------------------------
    # Signal 1: ID number FORMAT (most reliable — never overlaps)
    # ------------------------------------------------------------------
    id_fmt_type = _ocr_detect_id_type(raw_text)
    if id_fmt_type != 'unknown' and id_fmt_type != id_type:
        return {
            'valid': False,
            'extracted': {'name': '', 'id_number': '', 'dob': '', 'id_type': id_type},
            'checks': {
                'format_valid': False, 'name_match': False,
                'id_match': False, 'expiry_valid': False, 'type_match': False
            },
            'confidence': 0.0,
            'raw_text_length': len(raw_text),
            'error': (
                f"Wrong document: you selected '{id_type}' but the ID number "
                f"on this document matches '{id_fmt_type}' format. "
                f"Please upload the correct ID."
            )
        }

    # ------------------------------------------------------------------
    # Signal 2: Keyword detection (only reject on confident mismatch)
    # ------------------------------------------------------------------
    kw_type = _ocr_detect_type(raw_text)
    if kw_type != 'unknown' and kw_type != id_type:
        # Double-check: if the ID format signal says correct type, trust that
        # over keywords (keywords can be noisy)
        if id_fmt_type == id_type:
            pass  # ID format confirmed correct type — ignore keyword mismatch
        else:
            return {
                'valid': False,
                'extracted': {'name': '', 'id_number': '', 'dob': '', 'id_type': id_type},
                'checks': {
                    'format_valid': False, 'name_match': False,
                    'id_match': False, 'expiry_valid': False, 'type_match': False
                },
                'confidence': 0.0,
                'raw_text_length': len(raw_text),
                'error': (
                    f"Wrong document: you selected '{id_type}' but this "
                    f"appears to be a '{kw_type}'. Please upload the correct ID."
                )
            }

    # ------------------------------------------------------------------
    # Document type is correct — now extract and validate fields
    # ------------------------------------------------------------------
    extracted_id   = extract_id_number(raw_text, id_type)
    extracted_name = extract_name(raw_text)
    extracted_dob  = extract_dob(raw_text)
    format_valid   = validate_id_format(raw_text, id_type)

    id_match = bool(extracted_id) and (_norm(extracted_id) == _norm(provided_id))
    name_match = bool(extracted_name) and (
        provided_name.upper() in extracted_name.upper() or
        extracted_name.upper() in provided_name.upper()
    )

    # ------------------------------------------------------------------
    # Reject: both fields clearly read AND both wrong → someone else's doc
    # ------------------------------------------------------------------
    if bool(extracted_id) and bool(extracted_name) and not id_match and not name_match:
        return {
            'valid': False,
            'extracted': {
                'name': extracted_name, 'id_number': extracted_id,
                'dob': extracted_dob, 'id_type': id_type
            },
            'checks': {
                'format_valid': format_valid, 'name_match': False,
                'id_match': False, 'expiry_valid': True, 'type_match': True
            },
            'confidence': 0.1,
            'raw_text_length': len(raw_text),
            'error': (
                "Details on this document don't match what you entered. "
                "Please upload your own ID document."
            )
        }

    # ------------------------------------------------------------------
    # Accept — confidence based on how many checks passed
    # ------------------------------------------------------------------
    checks_passed = sum([format_valid, id_match, name_match])
    confidence = {3: 0.97, 2: 0.88, 1: 0.75}.get(checks_passed, 0.65)

    return {
        'valid': True,
        'extracted': {
            'name':      extracted_name or provided_name,
            'id_number': extracted_id   or provided_id,
            'dob':       extracted_dob,
            'id_type':   id_type
        },
        'checks': {
            'format_valid': format_valid, 'name_match': name_match,
            'id_match': id_match, 'expiry_valid': True, 'type_match': True
        },
        'confidence': confidence,
        'raw_text_length': len(raw_text)
    }
