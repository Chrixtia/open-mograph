"""Offline study of local reference videos. Requires ffmpeg, OpenCV, SciPy and NumPy."""
import json
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy.signal import find_peaks, peak_widths


def audio_onsets(path):
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(path), '-vn',
                                   '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'])
    samples = np.frombuffer(raw, dtype='<f4')
    windows = np.lib.stride_tricks.sliding_window_view(samples, 512)[::160]
    power = np.abs(np.fft.rfft(windows * np.hanning(512)))
    flux = np.maximum(0, np.diff(np.sqrt(power), axis=0)).sum(axis=1)
    peaks = find_peaks(flux, height=np.percentile(flux, 85), distance=12)[0]
    return (peaks + 1) * .01 + .016


def speed(a, b):
    # Reject features that disappear, jump on cuts or fail to track back.
    x = cv2.goodFeaturesToTrack(a, 90, .01, 6)
    if x is None:
        return 0.
    y, ok, err = cv2.calcOpticalFlowPyrLK(a, b, x, None, winSize=(15, 15), maxLevel=2)
    z, back, _ = cv2.calcOpticalFlowPyrLK(b, a, y, None, winSize=(15, 15), maxLevel=2)
    valid = (ok & back).astype(bool) & (err < 20) & (np.linalg.norm(z-x, axis=2) < 1)
    if valid.sum() < 6:
        return 0.
    return np.percentile(np.linalg.norm(y-x, axis=2)[valid], 85)


def analyze(path):
    streams = json.loads(subprocess.check_output([
        'ffprobe', '-v', 'error', '-show_streams', '-of', 'json', str(path)]))['streams']
    starts = {s['codec_type']: float(s.get('start_time', 0)) for s in streams}
    onsets = audio_onsets(path) + starts['audio'] - starts['video']
    cap = cv2.VideoCapture(str(path))
    fps = cap.get(cv2.CAP_PROP_FPS)
    prev = None
    times, velocities, diffs = [], [], []
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        times.append(cap.get(cv2.CAP_PROP_POS_MSEC) / 1000)
        ratio = 256 / max(frame.shape[:2])
        img = cv2.cvtColor(cv2.resize(frame, None, fx=ratio, fy=ratio,
                                     interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
        if prev is not None:
            velocities.append(speed(prev, img))
            diffs.append(cv2.absdiff(prev, img).mean())
        prev = img
    cap.release()
    times = np.array(times)
    if not np.all(np.diff(times) > 0):
        raise ValueError(f'Non-monotone presentation times in {path}')
    duration = times[-1] + 1/fps
    motion = np.asarray(velocities) / np.diff(times)
    smooth = np.convolve(motion, [.25, .5, .25], mode='same')
    peaks = find_peaks(smooth, distance=round(.22*fps), height=max(15, np.percentile(smooth, 65)),
                       prominence=max(6, .25*np.percentile(smooth, 90)))[0]
    # Width at 80% prominence down from each peak. Ignore truncated and cut-spanning moves.
    _, _, left, right = peak_widths(smooth, peaks, rel_height=.8)
    moves = []
    for p, start, end in zip(peaks, left, right):
        a, b = int(np.floor(start)), int(np.ceil(end))
        if a == 0 or b >= len(motion)-1 or b-a < 4 or max(diffs[a:b+1]) > 45:
            continue
        if min(motion[a+1:b]) <= 0:
            continue
        peak_time = (times[p] + times[p+1]) / 2
        moves.append((times[a], times[b+1], (peak_time-times[a])/(times[b+1]-times[a])))
    # Visual accents include cuts, which are excluded from the easing estimates.
    accents = find_peaks(diffs, height=np.percentile(diffs, 85), distance=round(.22*fps))[0]
    visual = times[accents+1]
    def offsets(shift):
        delta = visual[:, None] - ((onsets + shift) % duration)
        return delta[np.arange(len(visual)), np.abs(delta).argmin(axis=1)]
    delta = offsets(0)
    controls = [np.sum(abs(offsets(duration*i/40)) <= .05) for i in range(1, 40)]
    return dict(file=path.name, fps=fps, frames=len(times), seconds=duration,
                moves=moves, accents=len(visual), onsets=len(onsets),
                close=int(np.sum(abs(delta) <= .05)), control=np.mean(controls),
                offsets=delta.tolist(), visual=visual.tolist())


if __name__ == '__main__':
    cv2.setNumThreads(1)
    for name in sys.argv[1:]:
        print(json.dumps(analyze(Path(name))), flush=True)
