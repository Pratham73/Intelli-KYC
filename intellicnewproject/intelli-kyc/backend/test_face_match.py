"""
Test suite for face matching + trust score gate.
"""
import sys
sys.path.insert(0, '.')
import numpy as np
import cv2

from modules.face_match import (
    preprocess_face, _hist_embedding, _cosine_sim,
    compare_faces, OUTCOME_HIGH, OUTCOME_BORDER, OUTCOME_LOW, OUTCOME_ERROR
)
from modules.trust_score import build_result, apply_face_match_gate

PASS = 'PASS'
FAIL = 'FAIL'
results = []

def check(label, condition, detail=''):
    status = PASS if condition else FAIL
    results.append((label, status))
    print(f'[{status}] {label}' + (f'\n       {detail}' if detail else ''))


# -----------------------------------------------------------------------
# Test A: Preprocessing
# -----------------------------------------------------------------------
# Create a 480x480 BGR patch and crop a region of it
img = np.random.randint(0, 256, (480, 480, 3), dtype=np.uint8)
face_roi = (60, 60, 180, 180)  # (x, y, w, h)
crop = preprocess_face(img, face_roi, target_size=160)
check('A1: preprocess_face output shape', crop.shape == (160, 160, 3),
      f'got {crop.shape}')
check('A2: preprocess_face output dtype', crop.dtype == np.uint8)

# -----------------------------------------------------------------------
# Test B: Histogram embedding properties
# -----------------------------------------------------------------------
img_a = np.full((160, 160, 3), 100, dtype=np.uint8)
img_b = np.full((160, 160, 3), 100, dtype=np.uint8)
img_c = np.full((160, 160, 3), 200, dtype=np.uint8)   # different brightness

emb_a = _hist_embedding(img_a)
emb_b = _hist_embedding(img_b)
emb_c = _hist_embedding(img_c)

sim_aa = _cosine_sim(emb_a, emb_b)
sim_ac = _cosine_sim(emb_a, emb_c)

check('B1: identical patches → similarity = 1.0', sim_aa > 0.999, f'sim={sim_aa:.4f}')
check('B2: different brightness → lower similarity', sim_ac < sim_aa,
      f'same={sim_aa:.4f} diff={sim_ac:.4f}')
check('B3: embedding is unit length', abs(np.linalg.norm(emb_a) - 1.0) < 1e-5,
      f'norm={np.linalg.norm(emb_a):.6f}')

# -----------------------------------------------------------------------
# Test C: compare_faces with blank (no-face) images → error
# -----------------------------------------------------------------------
blank = np.zeros((200, 200, 3), dtype=np.uint8)
real_looking = np.random.randint(80, 180, (480, 480, 3), dtype=np.uint8)

r_blank_doc = compare_faces(blank, real_looking)
check('C1: blank doc image → error outcome',
      r_blank_doc['outcome'] == OUTCOME_ERROR,
      f"outcome={r_blank_doc['outcome']} msg={r_blank_doc['message'][:60]}")
check('C2: blank doc → doc_face_found=False', not r_blank_doc['doc_face_found'])
check('C3: user-friendly message in C1',
      'document' in r_blank_doc['message'].lower() or
      'quality' in r_blank_doc['message'].lower() or
      'face' in r_blank_doc['message'].lower())

# -----------------------------------------------------------------------
# Test D: Trust score gate — this is the most important test block
# -----------------------------------------------------------------------
fake_ocr      = {'valid': True,  'confidence': 0.97}
fake_liveness = {'live': True,   'confidence': 0.92}
fake_behav    = {'behavioral_score': 90, 'anomalies': []}
fake_personal = {'name': 'TEST', 'id_type': 'aadhaar'}

# D1: high_confidence → approved allowed
r = build_result(fake_personal, fake_ocr, fake_liveness, fake_behav,
                 {'outcome': 'high_confidence', 'match': True, 'message': 'Face verified'})
check('D1: high_confidence face + 97% doc + 92% liveness → approved',
      r['verdict'] == 'approved', f"verdict={r['verdict']} score={r['trust_score']}")
check('D1b: gate NOT applied for high_confidence',
      r['face_match']['gate_applied'] is False)

# D2: borderline → review (gate MUST override approved)
r = build_result(fake_personal, fake_ocr, fake_liveness, fake_behav,
                 {'outcome': 'borderline', 'match': False,
                  'message': 'Your face match requires additional verification.'})
check('D2: borderline face + high scores → review (not approved)',
      r['verdict'] == 'review', f"verdict={r['verdict']} score={r['trust_score']}")
check('D2b: gate_applied=True for borderline', r['face_match']['gate_applied'] is True)

# D3: low_confidence → rejected (gate MUST override approved)
r = build_result(fake_personal, fake_ocr, fake_liveness, fake_behav,
                 {'outcome': 'low_confidence', 'match': False,
                  'message': 'Face verification did not confirm a match.'})
check('D3: low_confidence face + high scores → rejected',
      r['verdict'] == 'rejected', f"verdict={r['verdict']}")
check('D3b: gate_applied=True for low_confidence', r['face_match']['gate_applied'] is True)

# D4: error → review (not auto-approved)
r = build_result(fake_personal, fake_ocr, fake_liveness, fake_behav,
                 {'outcome': 'error', 'message': 'Face verification unavailable.'})
check('D4: error face + high scores → review (not approved)',
      r['verdict'] == 'review', f"verdict={r['verdict']}")

# D5: unavailable (no face match) → review
r = build_result(fake_personal, fake_ocr, fake_liveness, fake_behav)
check('D5: no face_match provided → review',
      r['verdict'] == 'review', f"verdict={r['verdict']}")

# D6: low trust score + high_confidence face → still rejected (score drives it)
low_liveness  = {'live': False, 'confidence': 0.15}
r = build_result(fake_personal, fake_ocr, low_liveness, fake_behav,
                 {'outcome': 'high_confidence', 'match': True})
check('D6: high_confidence face + low scores → score-driven rejection',
      r['verdict'] in ('rejected', 'review'),
      f"verdict={r['verdict']} score={r['trust_score']}")

# D7: breakdown includes face_match_score
check('D7: breakdown has face_match_score key',
      'face_match_score' in r['breakdown'])

# -----------------------------------------------------------------------
# Test E: apply_face_match_gate directly
# -----------------------------------------------------------------------
check('E1: gate(approved, high_confidence) → approved',
      apply_face_match_gate('approved', {'outcome': 'high_confidence'}) == 'approved')
check('E2: gate(approved, borderline) → review',
      apply_face_match_gate('approved', {'outcome': 'borderline'}) == 'review')
check('E3: gate(approved, low_confidence) → rejected',
      apply_face_match_gate('approved', {'outcome': 'low_confidence'}) == 'rejected')
check('E4: gate(review, low_confidence) → rejected',
      apply_face_match_gate('review', {'outcome': 'low_confidence'}) == 'rejected')
check('E5: gate(review, borderline) → review',
      apply_face_match_gate('review', {'outcome': 'borderline'}) == 'review')
check('E6: gate(rejected, high_confidence) → rejected (score keeps it)',
      apply_face_match_gate('rejected', {'outcome': 'high_confidence'}) == 'rejected')
check('E7: gate(approved, error) → review',
      apply_face_match_gate('approved', {'outcome': 'error'}) == 'review')
check('E8: gate(approved, unavailable) → review',
      apply_face_match_gate('approved', {'outcome': 'unavailable'}) == 'review')

# -----------------------------------------------------------------------
# Summary
# -----------------------------------------------------------------------
passed = sum(1 for _, s in results if s == PASS)
failed = sum(1 for _, s in results if s == FAIL)
print()
print('=' * 55)
print(f'Results: {passed} passed, {failed} failed out of {len(results)} tests')
if failed == 0:
    print('ALL TESTS PASSED')
else:
    print('SOME TESTS FAILED')
    sys.exit(1)
