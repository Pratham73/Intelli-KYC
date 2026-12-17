# 🛡️ Intelli-KYC

**Cloud-Driven Multi-Layer Customer Verification using Behavioral Biometrics and Document Intelligence**

---

## How to Run

### 1. Backend (Python / Flask)

**Requirements:** Python 3.9+, pip

```bash
cd intelli-kyc/backend
pip install -r requirements.txt
python app.py
```

Backend runs at: `http://localhost:5000`

> **Tesseract OCR** (optional, for real document text extraction):
> - Windows: Download from https://github.com/UB-Mannheim/tesseract/wiki
> - After install, uncomment the tesseract path line in `modules/ocr.py`

---

### 2. Frontend

Open `intelli-kyc/frontend/index.html` directly in your browser.

Or serve it with a simple server:
```bash
cd intelli-kyc/frontend
python -m http.server 8080
```
Then open: `http://localhost:8080`

---

## Demo Mode

The frontend works **without the backend** in demo mode — all results are simulated locally. To use real AI analysis, start the backend first.

---

## Project Structure

```
intelli-kyc/
├── frontend/
│   ├── index.html       # UI (HTML)
│   ├── style.css        # Styles
│   └── app.js           # Frontend logic
├── backend/
│   ├── app.py           # Flask API server
│   ├── requirements.txt
│   └── modules/
│       ├── ocr.py           # Document OCR + validation
│       ├── liveness.py      # Face liveness detection (OpenCV)
│       ├── behavioral.py    # Typing + sensor biometrics
│       └── trust_score.py   # Final scoring engine
└── uploads/             # Temp file storage (auto-created)
```

---

## Verification Layers

| Layer | Technology | Weight |
|-------|-----------|--------|
| Document OCR | pytesseract + PIL | 40% |
| Liveness Detection | OpenCV + DeepFace | 35% |
| Behavioral Biometrics | Keystroke + Sensor analysis | 25% |

## Trust Score Verdict

| Score | Verdict |
|-------|---------|
| ≥ 72 | ✅ Approved |
| 45–71 | 🟡 Manual Review |
| < 45 | ❌ Rejected |
