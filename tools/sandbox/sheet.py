"""Contact sheets from frames: python3 sheet.py <dir>  -> <dir>/sheet_N.jpg (8 frames each)."""
import glob, sys
from PIL import Image, ImageDraw
d = sys.argv[1]
fs = sorted(glob.glob(d + '/f_*.jpg'))
w, h = Image.open(fs[0]).size; sw, sh = w // 2, h // 2
for k in range(0, len(fs), 8):
    sheet = Image.new('RGB', (sw * 4, sh * 2), 'white'); dr = ImageDraw.Draw(sheet)
    for i, f in enumerate(fs[k:k + 8]):
        x, y = (i % 4) * sw, (i // 4) * sh
        sheet.paste(Image.open(f).resize((sw, sh)), (x, y))
        dr.rectangle([x, y, x + 90, y + 22], fill='yellow'); dr.text((x + 4, y + 4), f.split('_')[-1][:-4], fill='black')
    sheet.save(f'{d}/sheet_{k // 8}.jpg', quality=80)
print(len(fs), 'frames')
