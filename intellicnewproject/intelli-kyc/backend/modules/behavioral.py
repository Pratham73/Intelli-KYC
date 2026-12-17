"""
Behavioral Biometrics Module
Analyzes typing rhythm, keystroke dynamics, and IoT sensor data
to generate a behavioral signature and anomaly score.
"""
import numpy as np
from typing import List, Dict, Any

def compute_keystroke_features(keystroke_times: List[Dict]) -> Dict[str, float]:
    """
    Extract statistical features from keystroke timing data.
    Each entry: { key, duration (hold time ms), time (timestamp ms) }
    """
    if not keystroke_times or len(keystroke_times) < 3:
        return {'mean_hold': 0, 'std_hold': 0, 'mean_flight': 0, 'std_flight': 0, 'rhythm_cv': 1.0}

    hold_times = [k['duration'] for k in keystroke_times if k.get('duration', 0) > 0]
    timestamps  = [k['time'] for k in keystroke_times]

    # Flight times = time between consecutive key releases
    flight_times = [timestamps[i+1] - timestamps[i] for i in range(len(timestamps)-1) if timestamps[i+1] - timestamps[i] > 0]

    mean_hold   = float(np.mean(hold_times)) if hold_times else 0
    std_hold    = float(np.std(hold_times))  if hold_times else 0
    mean_flight = float(np.mean(flight_times)) if flight_times else 0
    std_flight  = float(np.std(flight_times))  if flight_times else 0

    # Coefficient of variation (rhythm consistency)
    rhythm_cv = (std_hold / mean_hold) if mean_hold > 0 else 1.0

    return {
        'mean_hold':   round(mean_hold, 2),
        'std_hold':    round(std_hold, 2),
        'mean_flight': round(mean_flight, 2),
        'std_flight':  round(std_flight, 2),
        'rhythm_cv':   round(rhythm_cv, 3)
    }

def score_typing_naturalness(features: Dict, wpm: int, backspace_count: int, text_length: int) -> float:
    """
    Score how natural the typing pattern looks (0-1).
    Bots tend to have very uniform timing; humans have natural variance.
    """
    score = 0.5  # baseline

    # WPM check: 20-100 WPM is typical human range
    if 20 <= wpm <= 100:
        score += 0.2
    elif 10 <= wpm <= 150:
        score += 0.1

    # Rhythm variance: too uniform = bot, too erratic = suspicious
    cv = features.get('rhythm_cv', 1.0)
    if 0.15 <= cv <= 0.8:
        score += 0.2
    elif cv < 0.05:
        score -= 0.2  # suspiciously uniform

    # Backspace ratio: some corrections are natural
    if text_length > 0:
        bs_ratio = backspace_count / max(text_length, 1)
        if 0.02 <= bs_ratio <= 0.25:
            score += 0.1

    # Hold time sanity: 50-300ms is normal
    mean_hold = features.get('mean_hold', 0)
    if 50 <= mean_hold <= 300:
        score += 0.1
    elif mean_hold < 10:
        score -= 0.2  # too fast = bot

    return round(min(max(score, 0.0), 1.0), 3)

def analyze_sensor_data(sensor_data: Dict) -> float:
    """
    Analyze IoT sensor data (accelerometer/gyroscope).
    Natural hand movement while typing produces characteristic patterns.
    Returns a naturalness score 0-1.
    """
    if not sensor_data:
        return 0.5  # neutral if no sensor data

    try:
        ax = float(sensor_data.get('ax', 0))
        ay = float(sensor_data.get('ay', 0))
        az = float(sensor_data.get('az', 0))
        alpha = float(sensor_data.get('alpha', 0))

        # Check if gravity vector is reasonable (device held normally)
        gravity_magnitude = np.sqrt(ax**2 + ay**2 + az**2)
        gravity_ok = 7.0 <= gravity_magnitude <= 12.0  # ~9.8 m/s² ± tolerance

        # Small rotation = natural hand holding
        rotation_ok = abs(alpha) < 30

        score = 0.5
        if gravity_ok:   score += 0.3
        if rotation_ok:  score += 0.2

        return round(score, 3)
    except Exception:
        return 0.5

def analyze_behavioral(data: Dict[str, Any]) -> Dict[str, Any]:
    """
    Full behavioral analysis pipeline.
    Returns behavioral score + features + anomaly flags.
    """
    keystroke_times  = data.get('keystroke_times', [])
    backspace_count  = data.get('backspace_count', 0)
    wpm              = data.get('wpm', 0)
    typed_text       = data.get('typed_text', '')
    sensor_data      = data.get('sensor_data', {})

    features = compute_keystroke_features(keystroke_times)
    typing_score  = score_typing_naturalness(features, wpm, backspace_count, len(typed_text))
    sensor_score  = analyze_sensor_data(sensor_data)

    # Combined behavioral score
    behavioral_score = round((typing_score * 0.7 + sensor_score * 0.3) * 100)

    anomalies = []
    if features.get('rhythm_cv', 1) < 0.05:
        anomalies.append('Suspiciously uniform typing rhythm')
    if wpm > 150:
        anomalies.append('Abnormally high typing speed')
    if wpm > 0 and wpm < 5:
        anomalies.append('Very slow typing speed')

    return {
        'behavioral_score': behavioral_score,
        'typing_score': round(typing_score * 100),
        'sensor_score': round(sensor_score * 100),
        'features': features,
        'wpm': wpm,
        'anomalies': anomalies,
        'is_natural': behavioral_score >= 50
    }
