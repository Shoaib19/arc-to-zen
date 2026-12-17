import math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
random.seed(7)
S = 2; N = 1024*S
zen = Image.open("zen-base.png").convert("RGBA")
# squircle mask (fully opaque body of the icon, no shadow)
body = zen.getchannel("A").point(lambda a: 255 if a >= 250 else 0).filter(ImageFilter.GaussianBlur(0.6))
shadow = zen.copy(); shadow.putalpha(ImageChops.subtract(zen.getchannel("A"), body))
def P(*v): return [int(x*S) for x in v]
def new(bg): return Image.new("RGBA", (N, N), bg)
def finish(art, name):
    art = art.resize((1024,1024), Image.LANCZOS)
    out = Image.new("RGBA", (1024,1024), (0,0,0,0))
    sh = Image.new("RGBA", (1024,1024), (0,0,0,0)); sh.alpha_composite(shadow)
    out.alpha_composite(sh)
    art.putalpha(body)
    out.alpha_composite(art)
    out.save(name); return out
def glow_line(img, a, b, color, width, blur):
    g = Image.new("RGBA", img.size, (0,0,0,0)); d = ImageDraw.Draw(g)
    d.line(P(*a, *b), fill=color, width=int(width*S*2.2))
    g = g.filter(ImageFilter.GaussianBlur(blur*S)); img.alpha_composite(g); img.alpha_composite(g)
    d = ImageDraw.Draw(img)
    d.line(P(*a, *b), fill=color, width=int(width*S*1.2))
    d.line(P(*a, *b), fill=(255,255,255,255), width=int(width*S*0.6))
    for p in (a, b):
        r = width*0.3; d.ellipse(P(p[0]-r, p[1]-r, p[0]+r, p[1]+r), fill=(255,255,255,255))
def ring(d, cx, cy, ro, ri, fill, bg):
    d.ellipse(P(cx-ro, cy-ro, cx+ro, cy+ro), fill=fill)
    d.ellipse(P(cx-ri, cy-ri, cx+ri, cy+ri), fill=bg)
ZEN_RINGS = [(300, 245), (200, 162), (117, 93)]

# 1 Lightsaber Arc
img = new((8, 10, 30, 255)); d = ImageDraw.Draw(img)
for _ in range(140):
    x, y, r = random.uniform(90, 930), random.uniform(90, 930), random.choice([1.2, 1.6, 2.4])
    d.ellipse(P(x-r, y-r, x+r, y+r), fill=(255,255,255,random.randint(120,255)))
glow_line(img, (365,700), (505,215), (60,120,255,255), 26, 18)     # blue blade
glow_line(img, (655,700), (515,215), (255,50,70,255), 26, 18)      # red blade
glow_line(img, (395,560), (625,560), (190,70,255,255), 20, 14)     # purple crossbar
d = ImageDraw.Draw(img)
for (a, b) in [((365,700),(338,800)), ((655,700),(682,800))]:
    d.line(P(*a, *b), fill=(150,150,160,255), width=38*S)
    for t in (0.25, 0.5, 0.75):
        x = a[0]+(b[0]-a[0])*t; y = a[1]+(b[1]-a[1])*t
        d.line(P(x-20, y, x+20, y), fill=(30,30,30,255), width=7*S)
    d.line(P(a[0]-24, a[1], a[0]+24, a[1]), fill=(200,200,210,255), width=12*S)
finish(img, "p1-lightsaber-arc.png")

# 2 Matrix Zen
img = new((0, 6, 0, 255)); d = ImageDraw.Draw(img)
try:
    font = ImageFont.truetype("/System/Library/Fonts/ヒラギノ角ゴシック W4.ttc", 30*S)
    chars = "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉ0123456789Z"
except Exception:
    font = ImageFont.truetype("/System/Library/Fonts/Menlo.ttc", 30*S); chars = "0123456789ZEN"
for col in range(90, 940, 34):
    head = random.uniform(150, 1000); length = random.uniform(200, 600)
    for y in range(int(head-length), int(head), 34):
        t = (y-(head-length))/length
        c = (int(40+200*t*t), 255 if t > 0.95 else int(90+150*t), int(40+60*t*t), int(60+170*t))
        if t > 0.95: c = (220,255,220,255)
        d.text((col*S, y*S), random.choice(chars), font=font, fill=c)
g = Image.new("RGBA", img.size, (0,0,0,0)); gd = ImageDraw.Draw(g)
for ro, ri in ZEN_RINGS: ring(gd, 512, 512, ro, ri, (0,255,70,255), (0,0,0,0))
blur = g.filter(ImageFilter.GaussianBlur(14*S))
core = Image.new("RGBA", img.size, (0,0,0,0)); cd = ImageDraw.Draw(core)
dark = Image.new("RGBA", img.size, (0,0,0,0)); dd = ImageDraw.Draw(dark)
dd.ellipse(P(512-300, 512-300, 512+300, 512+300), fill=(0,0,0,150))
img.alpha_composite(dark); img.alpha_composite(blur); img.alpha_composite(blur)
for ro, ri in ZEN_RINGS:
    cd.ellipse(P(512-ro, 512-ro, 512+ro, 512+ro), fill=(120,255,140,255))
    cd.ellipse(P(512-ri, 512-ri, 512+ri, 512+ri), fill=(0,0,0,0))
img.alpha_composite(core)
finish(img, "p2-matrix-zen.png")

# 3 One Ring Zen
yy, xx = np.mgrid[0:N, 0:N] / S
r = np.hypot(xx-512, yy-512)
fire = np.clip(1 - r/620, 0, 1)
bg = np.zeros((N, N, 4), np.uint8)
bg[..., 0] = (20 + 200*fire**1.6).astype(np.uint8); bg[..., 1] = (8 + 70*fire**2.2).astype(np.uint8)
bg[..., 2] = 5; bg[..., 3] = 255
img = Image.fromarray(bg, "RGBA")
ro, ri = 290, 215
ang = np.arctan2(yy-512, xx-512)
mid = (ro+ri)/2; half = (ro-ri)/2
inring = (r <= ro) & (r >= ri)
prof = np.sqrt(np.clip(1 - ((r-mid)/half)**2, 0, 1))           # rounded band
light = 0.55 + 0.45*np.cos(ang + 2.3)                             # light from top-left
v = np.clip(prof*(0.45 + 0.75*light), 0, 1.2)
gold = np.zeros((N, N, 4), np.uint8)
gold[..., 0] = np.clip(120 + 150*v, 0, 255); gold[..., 1] = np.clip(70 + 140*v, 0, 255)
gold[..., 2] = np.clip(10 + 60*v**3, 0, 255); gold[..., 3] = np.where(inring, 255, 0)
img.alpha_composite(Image.fromarray(gold, "RGBA"))
ins = Image.new("RGBA", img.size, (0,0,0,0)); idr = ImageDraw.Draw(ins)
a = -math.pi
while a < math.pi:
    w = random.uniform(0.05, 0.11)
    for k in range(3):
        a0 = a + k*w/3
        x0, y0 = 512 + mid*math.cos(a0), 512 + mid*math.sin(a0)
        rr = random.uniform(9, 16)
        start = random.choice([0, 60, 120, 180, 240])
        idr.arc(P(x0-rr, y0-rr, x0+rr, y0+rr), start, start+random.choice([180, 240, 300]), fill=(255,170,40,255), width=4*S)
        if random.random() < 0.4:
            idr.ellipse(P(x0-3, y0-rr-8, x0+3, y0-rr-2), fill=(255,190,60,255))
    a += w + 0.035
img.alpha_composite(ins.filter(ImageFilter.GaussianBlur(7*S))); img.alpha_composite(ins.filter(ImageFilter.GaussianBlur(2*S))); img.alpha_composite(ins)
finish(img, "p3-one-ring-zen.png")

# 4 Pac-Zen
img = new((33, 33, 33, 255)); d = ImageDraw.Draw(img)
cx, cy = 455, 512
for ro, ri in ZEN_RINGS: ring(d, cx, cy, ro, ri, (255,214,0,255), (33,33,33,255))
d.pieslice(P(cx-320, cy-320, cx+320, cy+320), -32, 32, fill=(33,33,33,255))
d.ellipse(P(cx+35, cy-235, cx+75, cy-195), fill=(33,33,33,255))
for x in (690, 790, 880):
    d.ellipse(P(x-20, cy-20, x+20, cy+20), fill=(255,236,200,255))
# little ghost
gx, gy = 800, 230
d.pieslice(P(gx-55, gy-55, gx+55, gy+55), 180, 360, fill=(255,60,60,255))
d.rectangle(P(gx-55, gy, gx+55, gy+55), fill=(255,60,60,255))
for i in range(4):
    x = gx-55 + i*27.5
    d.polygon(P(x, gy+55, x+27.5, gy+55, x+13.75, gy+75), fill=(255,60,60,255))
for ex in (gx-22, gx+18):
    d.ellipse(P(ex-14, gy-22, ex+14, gy+8), fill=(255,255,255,255))
    d.ellipse(P(ex-4, gy-12, ex+10, gy+2), fill=(30,60,220,255))
finish(img, "p4-pac-zen.png")

# 5 Squid Zen
img = new((232, 65, 122, 255)); d = ImageDraw.Draw(img)
d.ellipse(P(212, 170, 812, 960), fill=(196, 40, 95, 255))            # hood
d.ellipse(P(262, 230, 762, 900), fill=(20, 20, 22, 255))             # mask
sh = Image.new("RGBA", img.size, (0,0,0,0)); ImageDraw.Draw(sh).ellipse(P(320, 280, 500, 470), fill=(255,255,255,40)); img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(25*S))); d = ImageDraw.Draw(img)
ring(d, 512, 520, 135, 105, (245,245,245,255), (20,20,22,255))
finish(img, "p5-squid-zen.png")

names = ["p1-lightsaber-arc.png","p2-matrix-zen.png","p3-one-ring-zen.png","p4-pac-zen.png","p5-squid-zen.png"]
labels = ["1 Lightsaber Arc","2 Matrix Zen","3 One Ring Zen","4 Pac-Zen","5 Squid Zen"]
lf = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf", 30)
sheet = Image.new("RGBA", (5*360+40, 470), (236,236,240,255)); sd = ImageDraw.Draw(sheet)
for i,(n,l) in enumerate(zip(names, labels)):
    sheet.alpha_composite(Image.open(n).resize((330,330), Image.LANCZOS), (35+i*360, 30))
    w = sd.textlength(l, font=lf); sd.text((35+i*360+165-w/2, 395), l, font=lf, fill=(30,30,30,255))
sheet.convert("RGB").save("pop-choices.png")
