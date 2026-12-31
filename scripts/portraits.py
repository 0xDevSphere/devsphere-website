"""Pixel portraits from the team photos: same size, same face position, no background.

    uv run --python 3.11 --with mediapipe==0.10.21 --with 'numpy<2' --with pillow python scripts/portraits.py

Reads src/assets/team/*.webp and writes public/team/<name>.png. Runs locally; photos are not uploaded.
"""
import glob, os
import cv2, numpy as np, mediapipe as mp

N, SS = 72, 8                  # portrait size in px, and how much larger we work before shrinking
EYE_Y, FACE_H = 0.43, 0.36     # where the eyes sit, and forehead-to-chin as a share of the picture
COLORS = 22
# a few photos need light: gamma, saturation
TUNE = {"aishwarya": (0.85, 1.0), "sam": (1.55, 0.9), "priyanka": (1.15, 1.05), "amith": (1.15, 1.05), "Taufeeq": (1.3, 0.8), "yashas": (1.15, 1.1)}
RELIGHT = {"sam": (143, 148), "amith": (142, 149), "priyanka": (144, 150)}   # Lab a, b of the skin

mesh = mp.solutions.face_mesh.FaceMesh(static_image_mode=True, min_detection_confidence=0.2)
seg = mp.solutions.selfie_segmentation.SelfieSegmentation(model_selection=0)
det = mp.solutions.face_detection.FaceDetection(model_selection=1, min_detection_confidence=0.2)

def landmarks(rgb):
    h, w = rgb.shape[:2]
    d = det.process(rgb).detections
    if d:                      # look again, close up: small faces fail on the full frame
        b = max(d, key=lambda q: q.location_data.relative_bounding_box.width).location_data.relative_bounding_box
        cx, cy, r = (b.xmin + b.width / 2) * w, (b.ymin + b.height / 2) * h, max(b.width * w, b.height * h)
        x0, y0, x1, y1 = (int(v) for v in (max(0, cx - r), max(0, cy - r), min(w, cx + r), min(h, cy + r)))
        crop = cv2.resize(rgb[y0:y1, x0:x1], None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC)
        m = mesh.process(crop).multi_face_landmarks
        if m:
            return np.array([(x0 + p.x * (x1 - x0), y0 + p.y * (y1 - y0)) for p in m[0].landmark])
        return np.array([(cx, cy - r * 0.12)] * 468) + np.array([(0, r * 0.55 * (1 if i == 152 else -1 if i == 10 else 0)) for i in range(468)])
    raise SystemExit("no face found")

for f in sorted(glob.glob("src/assets/team/*.webp")):
    name = os.path.splitext(os.path.basename(f))[0]
    rgb = cv2.cvtColor(cv2.imread(f), cv2.COLOR_BGR2RGB)
    p = landmarks(rgb)
    eyes, height = (p[33] + p[263]) / 2, np.linalg.norm(p[10] - p[152])
    centre = (p[234][0] + p[454][0]) / 2
    S = N * SS
    k = FACE_H * S / height
    M = np.float32([[k, 0, S / 2 - centre * k], [0, k, S * EYE_Y - eyes[1] * k]])
    big = cv2.warpAffine(rgb, M, (S, S), flags=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    inside = cv2.warpAffine(np.ones(rgb.shape[:2], np.float32), M, (S, S))
    mask = seg.process(big).segmentation_mask * inside
    g, sat = TUNE.get(name, (1.0, 1.05))
    img = (255 * (big / 255.0) ** (1 / g)).astype(np.uint8)
    if name in RELIGHT:        # coloured room light: move the face's average colour to a neutral-lit skin tone
        lab8 = cv2.cvtColor(img, cv2.COLOR_RGB2LAB).astype(np.float32)
        q = S // 2, int(S * (EYE_Y + 0.09)), int(S * 0.07)
        patch = lab8[q[1] - q[2]:q[1] + q[2], q[0] - q[2]:q[0] + q[2]].reshape(-1, 3)
        below = np.clip((np.arange(S) / S - 0.78) / 0.05, 0, 1)[:, None, None] * 0.65   # clothes keep more of their own colour
        lab8[..., 1:] += (np.array(RELIGHT[name], np.float32) - np.median(patch, 0)[1:]) * (1 - below)
        lo, hi = np.percentile(lab8[..., 0][mask > 0.5], (3, 97))
        lab8[..., 0] = 22 + (lab8[..., 0] - lo) / (hi - lo) * 200
        img = cv2.cvtColor(lab8.clip(0, 255).astype(np.uint8), cv2.COLOR_LAB2RGB)
    img = cv2.bilateralFilter(img, 15, 38, 15)
    hsv = cv2.cvtColor(img, cv2.COLOR_RGB2HSV).astype(np.float32); hsv[..., 1] = np.clip(hsv[..., 1] * sat, 0, 255)
    img = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2RGB)
    small = cv2.resize(img, (N, N), interpolation=cv2.INTER_AREA).astype(np.float32)
    small = np.clip(small + 0.9 * (small - cv2.GaussianBlur(small, (0, 0), 1.3)), 0, 255)   # keep eyes, brows and mouth crisp
    a = cv2.resize(mask, (N, N), interpolation=cv2.INTER_AREA) > 0.5
    n, lab, stats, _ = cv2.connectedComponentsWithStats(a.astype(np.uint8))
    a = lab == 1 + np.argmax(stats[1:, 4])
    # a small palette in Lab, learnt with the face counted extra so skin keeps its steps
    lab_px = cv2.cvtColor((small / 255).astype(np.float32), cv2.COLOR_RGB2LAB)
    yy, xx = np.mgrid[0:N, 0:N]
    face = a & (abs(xx - N / 2) < N * 0.17) & (abs(yy - N * (EYE_Y + 0.04)) < N * 0.2)
    pts = np.concatenate([lab_px[a], np.repeat(lab_px[face], 3, 0)]).astype(np.float32)
    cv2.setRNGSeed(7)
    _, _, cen = cv2.kmeans(pts, COLORS, None, (3, 40, 0.2), 4, cv2.KMEANS_PP_CENTERS)
    idx = np.argmin(((lab_px[:, :, None] - cen[None, None]) ** 2).sum(-1), -1)
    out = (cv2.cvtColor(cen[idx].astype(np.float32), cv2.COLOR_LAB2RGB) * 255).clip(0, 255)
    rim = a & ~cv2.erode(a.astype(np.uint8), np.ones((3, 3), np.uint8), borderValue=1).astype(bool)
    out[rim] = out[rim] * 0.45 + np.array([27, 33, 64]) * 0.55
    rgba = np.dstack([out, a * 255.0]).astype(np.uint8)
    cv2.imwrite(f"public/team/{name}.png", cv2.cvtColor(rgba, cv2.COLOR_RGBA2BGRA))
    print(name, "scale %.2f" % k)
