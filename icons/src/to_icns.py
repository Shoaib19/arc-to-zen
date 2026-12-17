"""Turn a 1024x1024 PNG into <prefix>.icns (macOS app icon) + <prefix>.png (64px menu preview).

Usage: python3 -I to_icns.py <source.png> <out-prefix>
Needs Pillow (pip3 install --user pillow) and macOS iconutil.
"""
import os, shutil, subprocess, sys, tempfile
from PIL import Image

src, prefix = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGBA")
tmp = tempfile.mkdtemp(suffix=".iconset")
try:
    for base in (16, 32, 128, 256, 512):
        for scale in (1, 2):
            name = f"icon_{base}x{base}{'@2x' if scale == 2 else ''}.png"
            im.resize((base * scale,) * 2, Image.LANCZOS).save(os.path.join(tmp, name))
    subprocess.run(["iconutil", "-c", "icns", "-o", prefix + ".icns", tmp], check=True)
    im.resize((64, 64), Image.LANCZOS).save(prefix + ".png")
finally:
    shutil.rmtree(tmp)
