# 앱 전시회 — 찍은 화면을 한 장에 모아 보는 도구 · © 2026 티쳐무 · 모든 권리 보유
import sys, glob, os
from PIL import Image, ImageDraw
src, out, cols, w = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
fs = sorted(glob.glob(src + '/*.webp')); only = sys.argv[5:]
if only: fs = [f for f in fs if any(os.path.basename(f).startswith(o + '-') for o in only)]
h = w * 5 // 8; rows = -(-len(fs) // cols)
S = Image.new('RGB', (cols * w, rows * (h + 18)), 'white'); d = ImageDraw.Draw(S)
for i, f in enumerate(fs):
    im = Image.open(f).convert('RGB'); im.thumbnail((w - 6, h)); x, y = i % cols * w, i // cols * (h + 18)
    S.paste(im, (x, y + 16)); d.text((x + 2, y + 2), os.path.basename(f), fill='black')
S.save(out, quality=85)
