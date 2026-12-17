import sys
sys.path.insert(0, '.')
import modules.ocr as ocr
from PIL import Image, ImageDraw


def make_card(lines, w=856, h=540):
    img = Image.new('RGB', (w, h), 'white')
    d = ImageDraw.Draw(img)
    y = 30
    for line in lines:
        d.text((50, y), line, fill='black')
        y += 50
    return img


results = []

# Test 1: Correct Aadhaar selected as aadhaar — should PASS
aadhaar = make_card([
    'Government of India',
    'RAHUL SHARMA',
    'DOB 15/08/1995',
    '1234 5678 9012',
])
r = ocr.verify_document(aadhaar, 'aadhaar', '1234 5678 9012', 'RAHUL SHARMA')
results.append(('Aadhaar as aadhaar (expect PASS)', r['valid'] is True, r))

# Test 2: PAN selected as aadhaar — should REJECT
pan = make_card([
    'INCOME TAX DEPARTMENT',
    'PERMANENT ACCOUNT NUMBER',
    'ABCDE1234F',
    'RAHUL SHARMA',
])
r = ocr.verify_document(pan, 'aadhaar', '1234 5678 9012', 'RAHUL SHARMA')
results.append(('PAN as aadhaar (expect FAIL)', r['valid'] is False, r))

# Test 3: Correct PAN selected as pan — should PASS
r = ocr.verify_document(pan, 'pan', 'ABCDE1234F', 'RAHUL SHARMA')
results.append(('PAN as pan (expect PASS)', r['valid'] is True, r))

# Test 4: Aadhaar selected as pan — should REJECT
r = ocr.verify_document(aadhaar, 'pan', 'ABCDE1234F', 'RAHUL SHARMA')
results.append(('Aadhaar as pan (expect FAIL)', r['valid'] is False, r))

# Test 5: Someone else's Aadhaar (name+ID both wrong) — should REJECT
other_aadhaar = make_card([
    'Government of India',
    'MOHAN VERMA',
    'DOB 10/05/1980',
    '9876 5432 1098',
])
r = ocr.verify_document(other_aadhaar, 'aadhaar', '1234 5678 9012', 'RAHUL SHARMA')
results.append(('Other person Aadhaar (expect FAIL)', r['valid'] is False, r))

# Test 6: Own Aadhaar, correct selection — PASS
r = ocr.verify_document(other_aadhaar, 'aadhaar', '9876 5432 1098', 'MOHAN VERMA')
results.append(('Own Aadhaar (expect PASS)', r['valid'] is True, r))

all_pass = True
for label, ok, res in results:
    status = 'OK  ' if ok else 'FAIL'
    if not ok:
        all_pass = False
    print(f'[{status}] {label}')
    print(f'        valid={res["valid"]} conf={res["confidence"]}')
    if res.get('error'):
        print(f'        error: {res["error"][:100]}')

print()
print('ALL TESTS PASSED' if all_pass else 'SOME TESTS FAILED')
