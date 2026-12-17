from PIL import Image, ImageDraw, ImageFont
S = 2  # supersample
def layer(): return Image.new("RGBA", (1024*S, 1024*S), (0,0,0,0))
def finish(base, lay):
    lay = lay.resize((1024,1024), Image.LANCZOS)
    out = base.copy(); out.alpha_composite(lay); return out
def C(d, x, y, r, fill, outline=None, w=0):
    d.ellipse([(x-r)*S,(y-r)*S,(x+r)*S,(y+r)*S], fill=fill, outline=outline, width=int(w*S))
def googly(d, x, y, r, dx, dy, shadow=True):
    if shadow: C(d, x+6, y+10, r, (0,0,0,70))
    C(d, x, y, r, (255,255,255,255), (25,25,25,255), r*0.11)
    pr = r*0.52; px = x + dx*(r-pr-r*0.12); py = y + dy*(r-pr-r*0.12)
    C(d, px, py, pr, (15,15,15,255))
    C(d, px-pr*0.35, py-pr*0.35, pr*0.25, (255,255,255,235))
arc = Image.open("arc-base.png").convert("RGBA"); zen = Image.open("zen-base.png").convert("RGBA")
font = "/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf"

# 1 Googly Arc
L = layer(); d = ImageDraw.Draw(L)
googly(d, 440, 395, 74, -0.6, 0.8)
googly(d, 575, 380, 88, 0.7, 0.7)
finish(arc, L).save("1-googly-arc.png")

# 2 Party Arc: pixel "deal with it" shades + party hat
L = layer(); d = ImageDraw.Draw(L)
p = 26; x0, y0 = 330, 360
rows = ["##############",
        "#####..######.",  # placeholder replaced below
        ]
glasses = [
 "###############",
 ".#####...#####.",
 ".####w...####w.",
 "..###.....###..",
]
glasses[1] = ".#####.#.#####."
glasses[1] = ".######.######."
for ry, row in enumerate(glasses):
    for rx, ch in enumerate(row):
        if ch in "#w":
            col = (10,10,10,255) if ch == "#" else (255,255,255,255)
            d.rectangle([(x0+rx*p)*S,(y0+ry*p)*S,(x0+(rx+1)*p)*S-1,(y0+(ry+1)*p)*S-1], fill=col)
# white glints
for gx, gy in [(330+2*p, 360+p), (330+9*p, 360+p)]:
    d.rectangle([gx*S, gy*S, (gx+p)*S-1, (gy+p)*S-1], fill=(255,255,255,255))
# party hat (tilted cone) sitting on the A's top
hat = [(470*S, 285*S), (605*S, 255*S), (585*S, 40*S)]
d.polygon(hat, fill=(255,196,0,255), outline=(30,30,30,255))
for t in (0.3, 0.6):
    a = (470+(585-470)*t, 285+(40-285)*t); b = (605+(585-605)*t, 255+(40-255)*t)
    d.line([a[0]*S, a[1]*S, b[0]*S, b[1]*S], fill=(255,90,120,255), width=22*S)
C(d, 585, 40, 30, (80,140,255,255))
d.line([465*S, 287*S, 610*S, 254*S], fill=(255,255,255,255), width=16*S)
finish(arc, L).save("2-party-arc.png")

# 3 Sleepy Zen: closed eyes in the middle + Zzz
L = layer(); d = ImageDraw.Draw(L)
for cx in (465, 560):
    d.arc([(cx-30)*S,(500-22)*S,(cx+30)*S,(500+26)*S], 20, 160, fill=(240,238,225,255), width=10*S)
f = lambda s: ImageFont.truetype(font, s*S)
for (x, y, s) in [(690, 250, 90), (775, 165, 120), (860, 60, 150)]:
    d.text((x*S+8, y*S+8), "Z", font=f(s), fill=(0,0,0,120))
    d.text((x*S, y*S), "Z", font=f(s), fill=(120,170,255,255), stroke_width=6*S, stroke_fill=(20,20,20,255))
finish(zen, L).save("3-sleepy-zen.png")

# 4 Peeking Zen: googly creature in the tunnel
L = layer(); d = ImageDraw.Draw(L)
googly(d, 478, 495, 42, 0.5, -0.6, shadow=False)
googly(d, 550, 490, 48, 0.6, -0.5, shadow=False)
finish(zen, L).save("4-peeking-zen.png")

# contact sheet
names = ["1-googly-arc.png","2-party-arc.png","3-sleepy-zen.png","4-peeking-zen.png"]
labels = ["1  Googly Arc","2  Party Arc","3  Sleepy Zen","4  Peeking Zen"]
sheet = Image.new("RGBA", (4*420+40, 520), (236,236,240,255)); sd = ImageDraw.Draw(sheet)
for i,(n,l) in enumerate(zip(names, labels)):
    sheet.alpha_composite(Image.open(n).resize((380,380), Image.LANCZOS), (40+i*420, 30))
    sd.text((40+i*420+100, 440), l, font=ImageFont.truetype(font, 34), fill=(30,30,30,255))
sheet.convert("RGB").save("choices.png")
