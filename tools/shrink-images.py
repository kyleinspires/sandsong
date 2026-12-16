# Shrinks the generated icons (fewer colors) and turns the preview image into a JPEG.
# Usage: python tools/shrink-images.py
from PIL import Image
import os
for name in ["icon-192.png", "icon-512.png", "maskable-512.png", "apple-touch-icon.png"]:
    p = os.path.join("docs", "icons", name)
    im = Image.open(p).convert("RGB")
    im.quantize(colors=48, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(p, optimize=True)
    print(p, os.path.getsize(p))
og = os.path.join("docs", "og.png")
if os.path.exists(og):
    Image.open(og).convert("RGB").save(os.path.join("docs", "og.jpg"), quality=86, optimize=True, progressive=True)
    os.remove(og)
    print("docs/og.jpg", os.path.getsize(os.path.join("docs", "og.jpg")))
