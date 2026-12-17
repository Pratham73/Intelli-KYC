import sys
sys.path.insert(0, '.')
import deepface
print('DeepFace version:', deepface.__version__)

from deepface import DeepFace
import numpy as np, cv2, tempfile, os

img = np.ones((160, 160, 3), dtype=np.uint8) * 128
with tempfile.NamedTemporaryFile(suffix='.jpg', delete=False) as f:
    p = f.name
    cv2.imwrite(p, img)
try:
    r = DeepFace.verify(p, p,
                        model_name='Facenet512',
                        distance_metric='cosine',
                        enforce_detection=False,
                        silent=True)
    print('DeepFace threshold (Facenet512+cosine):', r.get('threshold'))
    print('Distance for identical image:', r.get('distance'))
    print('Verified:', r.get('verified'))
finally:
    os.remove(p)
