"""
Trust Score Engine
Combines document, liveness, behavioral, and face-match scores into a
final trust score and verdict using a weighted model.

Approval Gate
------------
A face-match result is now a hard gate on the verdict:
  - high_confidence match  → no change to verdict
  - borderline match       → verdict is forced to 'review' at minimum,
                             even if the weighted score is high
  - low_confidence match   → verdict is forced to 'rejected'
                             (the face does not match the document)
  - error / unavailable    → verdict is forced to 'review' (cannot
                             auto-approve without a resolved face check)

Weights and thresholds are unchanged from the original design:
  document 40%, liveness 35%, behavioral 25%
  approved >= 72, review >= 45, else rejected.
"""
from typing import Dict, Any

# Weights for each verification layer (unchanged)
WEIGHTS = {
    'document':   0.40,
    'liveness':   0.35,
    'behavioral': 0.25
}

THRESHOLDS = {
    'approved': 72,
    'review':   45
}


def compute_trust_score(
    doc_score: float,
    liveness_score: float,
    behavioral_score: float
) -> int:
    """Weighted trust score (0-100)."""
    score = (
        doc_score      * WEIGHTS['document'] +
        liveness_score * WEIGHTS['liveness'] +
        behavioral_score * WEIGHTS['behavioral']
    )
    return round(min(max(score, 0), 100))


def get_verdict(trust_score: int) -> str:
    if trust_score >= THRESHOLDS['approved']:
        return 'approved'
    elif trust_score >= THRESHOLDS['review']:
        return 'review'
    else:
        return 'rejected'


def apply_face_match_gate(verdict: str, face_match_result: Dict) -> str:
    """
    Approval gate: the face-match outcome caps the verdict.

    The weighted trust score alone can never auto-approve an application
    whose face check is borderline, failed, or unresolved.
    """
    outcome = (face_match_result or {}).get('outcome', 'unavailable')

    if outcome == 'high_confidence':
        return verdict                       # no cap

    if outcome == 'borderline':
        # High score cannot override an unresolved face match
        return 'review' if verdict in ('approved', 'review') else verdict

    if outcome == 'low_confidence':
        return 'rejected'                     # face confirmed different person

    # error / unavailable / no-face — cannot auto-approve
    return 'review' if verdict == 'approved' else verdict


def face_match_component_score(face_match_result: Dict) -> float:
    """
    Convert the face-match outcome into a 0-100 score component used
    for reporting (NOT added to the trust score — the gate handles that).
    """
    outcome = (face_match_result or {}).get('outcome', 'unavailable')
    if outcome == 'high_confidence':
        return 100.0
    if outcome == 'borderline':
        return 60.0
    if outcome == 'low_confidence':
        return 10.0
    return 40.0   # error / unavailable


def build_result(
    personal_data: Dict,
    ocr_result: Dict,
    liveness_result: Dict,
    behavioral_result: Dict,
    face_match_result: Dict = None
) -> Dict[str, Any]:
    """
    Assemble the final KYC result from all module outputs.
    """
    # Extract individual scores (0-100)
    doc_score        = round((ocr_result.get('confidence', 0.5)) * 100)
    liveness_score   = round(liveness_result.get('confidence', 0.5) * 100)
    behavioral_score = behavioral_result.get('behavioral_score', 50)

    # Hard penalties
    if not ocr_result.get('valid', True):
        doc_score = min(doc_score, 30)
    if not liveness_result.get('live', True):
        liveness_score = min(liveness_score, 20)
    if behavioral_result.get('anomalies'):
        behavioral_score = min(behavioral_score, 40)

    trust_score = compute_trust_score(doc_score, liveness_score, behavioral_score)
    verdict     = get_verdict(trust_score)

    # ---- Face-match approval gate -----------------------------------
    face_match_result = face_match_result or {'outcome': 'unavailable'}
    gated_verdict = apply_face_match_gate(verdict, face_match_result)

    fm_outcome = face_match_result.get('outcome', 'unavailable')
    if gated_verdict != verdict:
        # The gate changed the verdict — record why (for audit, not shown raw)
        gate_reason = {
            'borderline': 'Face match is borderline — manual review required',
            'low_confidence': 'Face does not match the document photo',
            'error': 'Face verification could not be completed',
            'unavailable': 'Face verification was not performed'
        }.get(fm_outcome, 'Face verification unresolved')
    else:
        gate_reason = None

    # Face-match score component (display only)
    fm_score = face_match_component_score(face_match_result)

    return {
        'trust_score': trust_score,
        'verdict': gated_verdict,
        'face_match': {
            'outcome':  fm_outcome,
            'score':    fm_score,
            'message':  face_match_result.get('message', ''),
            'gate_applied': gated_verdict != verdict
        },
        'breakdown': {
            'document_score':   doc_score,
            'liveness_score':   liveness_score,
            'behavioral_score': behavioral_score,
            'face_match_score': fm_score
        },
        'details': {
            'document':   ocr_result,
            'liveness':   liveness_result,
            'behavioral': behavioral_result
        },
        'customer_name': personal_data.get('name', ''),
        'id_type':       personal_data.get('id_type', ''),
        'anomalies':     behavioral_result.get('anomalies', []),
        'gate_reason':   gate_reason
    }
