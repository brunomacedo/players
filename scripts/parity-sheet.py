"""Junta os prints de paridade (web | Android) de cada caso de spec/conformance/ui.json.

Uso: python3 scripts/parity-sheet.py <pasta-web> <pasta-android> <saida>
Gera <saida>/ui-NN.png (lado a lado), <saida>/parity-sheet.jpg (todos) e imprime a diferença
média por pixel de cada caso (0 = idêntico). Requer Pillow.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageStat

web, android, out = (Path(p) for p in sys.argv[1:4])
out.mkdir(parents=True, exist_ok=True)
cases = json.loads(Path("spec/conformance/ui.json").read_text(encoding="utf-8"))["cases"]
rows = []
print(f"{'caso':<4} {'dif. média':>10}  nome")
for i, case in enumerate(cases):
    name = f"ui-{i:02d}.png"
    a, b = web / name, android / name
    if not a.exists() or not b.exists():
        print(f"{i:<4} {'faltando':>10}  {case['name']} (web: {a.exists()}, android: {b.exists()})")
        continue
    wi, ai = Image.open(a).convert("RGB"), Image.open(b).convert("RGB")
    if ai.size != wi.size:
        sys.exit(f"Tamanhos diferentes no caso {i}: web {wi.size}, android {ai.size}")
    diff = sum(ImageStat.Stat(ImageChops.difference(wi, ai)).mean) / 3
    print(f"{i:<4} {diff:>10.2f}  {case['name']}")
    w, h = wi.size
    pair = Image.new("RGB", (w * 2 + 8, h + 28), (17, 18, 20))
    pair.paste(wi, (0, 28))
    pair.paste(ai, (w + 8, 28))
    draw = ImageDraw.Draw(pair)
    draw.text((8, 8), f"WEB  #{i} {case['name']}", fill=(240, 240, 240))
    draw.text((w + 16, 8), "ANDROID", fill=(240, 240, 240))
    pair.save(out / name)
    rows.append(pair)
if rows:
    w, h = rows[0].size
    sheet = Image.new("RGB", (w, h * len(rows)), (17, 18, 20))
    for k, row in enumerate(rows):
        sheet.paste(row, (0, k * h))
    sheet.thumbnail((1400, 100000))
    sheet.save(out / "parity-sheet.jpg", quality=82)
