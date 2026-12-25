"""Draws the reference page of the HDB lift, the corridor and the Makkah home pieces (PLAY-037): lift.png beside this file.
    python draw_lift.py
Our own drawing from the proportions of photographs (which are not in the repository). No brand, no lettering. Metres;
x to the right of a front view, y into the depth (front = -y), z up."""
import math
import os

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
S = 150  # pixels a metre: the one scale of every view
W, H = 2400, 3720
INK, PAPER, SOFT = "#22303a", "#f6f4ee", "#6b7680"

PAL = [("steel", "b9bec3"), ("steel dark", "7d8288"), ("steel light", "d9dde0"), ("skirting", "3a3d42"),
       ("floor speckle", "96999c"), ("ceiling", "f4f5f2"), ("lamp", "fff4dc"), ("display", "12161b"),
       ("laminate", "d9ab6c"), ("@door leaf", "5b7f8c"), ("window green", "2e524a"), ("rubber", "2a2c30"),
       ("cork", "c4945c"), ("@gate white", "e9ebe8"), ("@gate grey", "aeb4ba"), ("@gate teal", "5f9e96"),
       ("@door wood", "8a5a34"), ("terracotta", "b5653a"), ("leaf", "4f8f3a"), ("leaf light", "7ab04a"),
       ("bamboo", "d3ae66"), ("majlis red", "8e2f2a"), ("majlis gold", "d9a441"), ("dark wood", "5a3420")]
C = {n: "#" + h for n, h in PAL}

im = Image.new("RGB", (W, H), PAPER)
d = ImageDraw.Draw(im)


def font(n, bold=False):
    return ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/DejaVuSans{'-Bold' if bold else ''}.ttf", n)


def text(x, y, t, n=17, bold=False, fill=INK, anchor="la"):
    d.text((x, y), t, font=font(n, bold), fill=fill, anchor=anchor)


def head(y, t):
    text(40, y, t, 26, True)
    d.line((40, y + 36, W - 40, y + 36), fill=INK, width=2)


class View:
    """A flat view with its origin (u = 0, v = 0) at pixel (ox, oy); v goes up. `flip` mirrors u."""

    def __init__(self, ox, oy, title="", flip=False):
        self.ox, self.oy, self.flip = ox, oy, flip
        if title:
            text(ox, oy + 30 + (50 if title.startswith("parapet") else 0), title, 16, True, anchor="ma")

    def p(self, u, v):
        return (self.ox + (-u if self.flip else u) * S, self.oy - v * S)

    def poly(self, pts, fill=None, line=INK, width=1):
        d.polygon([self.p(*a) for a in pts], fill=fill, outline=line, width=width)

    def rect(self, u0, v0, u1, v1, fill=None, line=INK, r=0, width=1):
        (a, b), (c, e) = self.p(u0, v0), self.p(u1, v1)
        box = (min(a, c), min(b, e), max(a, c), max(b, e))
        d.rounded_rectangle(box, min(r * S, (box[2] - box[0]) / 2, (box[3] - box[1]) / 2), fill=fill, outline=line, width=width)

    def path(self, pts, fill=INK, width=2):
        d.line([self.p(*a) for a in pts], fill=fill, width=width, joint="curve")

    def oval(self, u, v, ru, rv=None, fill=None, line=INK, width=1):
        rv = ru if rv is None else rv
        x, y = self.p(u, v)
        d.ellipse((x - ru * S, y - rv * S, x + ru * S, y + rv * S), fill=fill, outline=line, width=width)

    def wide(self, u0, u1, v, label):
        (a, b), (c, _) = self.p(u0, v), self.p(u1, v)
        d.line((a, b, c, b), fill=SOFT)
        for x in (a, c):
            d.line((x, b - 5, x, b + 5), fill=SOFT)
        text((a + c) / 2, b + 3, label, 14, fill=SOFT, anchor="ma")

    def tall(self, v0, v1, u, label):
        (a, b), (_, e) = self.p(u, v0), self.p(u, v1)
        d.line((a, b, a, e), fill=SOFT)
        for y in (b, e):
            d.line((a - 5, y, a + 5, y), fill=SOFT)
        text(a + 6, (b + e) / 2, label, 14, fill=SOFT, anchor="lm")


class Iso(View):
    """Three quarters: (x, y, z) seen from the back right and above, as a simple oblique."""

    def q(self, x, y, z):
        return (x + y * 0.5, z + y * 0.35)

    def face(self, pts, fill, line=INK):
        self.poly([self.q(*p) for p in pts], fill, line)

    def box(self, x0, y0, z0, x1, y1, z1, fill):
        self.face([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], fill)
        self.face([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], fill)
        self.face([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], fill)


text(40, 24, "PLAY-037: HDB lift, corridor and Makkah home. Sizes in metres, one scale: 150 px = 1 m.", 30, True)


def leaf(v, x, joint):
    """A door leaf from outside, its foot middle at x; `joint` +1 = the joint edge is at +x."""
    v.rect(x - 0.28, 0, x + 0.28, 2.11, C["@door leaf"])
    v.rect(x + joint * 0.265 - 0.0075, 0, x + joint * 0.265 + 0.0075, 2.11, C["rubber"])
    cx = x + joint * 0.045
    v.rect(cx - 0.11, 0.725, cx + 0.11, 1.775, C["steel"], r=0.05)
    v.rect(cx - 0.085, 0.75, cx + 0.085, 1.75, C["window green"], r=0.03)
    for a in ([(0, 1.75), (0, 1.32)], [(0, 1.32), (0.085, 1.11), (0, 0.9), (-0.085, 1.11), (0, 1.32)], [(0, 0.9), (0, 0.75)]):
        v.path([(cx + p, q) for p, q in a], C["steel light"], 3)


# ------------------------------------------------------------------ the lift car
head(80, "Lift car (set lift). Origin: middle of the door line on the floor, front (-y) = the way out")
v = View(210, 500, "from inside, facing the doors")  # screen right = -x
v.flip = True
v.rect(-0.85, 0, 0.85, 2.30, C["steel"])
v.rect(-0.55, 0, 0.55, 2.10, "#20262b")
for x, j in ((-0.275, 1), (0.275, -1)):
    leaf(v, x, j)
    v.rect(x - 0.28, 0, x + 0.28, 2.10, None)
v.rect(-0.82, 0.675, -0.58, 1.825, C["steel light"], r=0.03)
v.rect(-0.31, 2.12, 0.31, 2.28, C["display"])
for k in range(3):
    for j in range(5):
        v.oval(-0.76 + k * 0.06, 0.85 + j * 0.09, 0.022, fill="#ffffff", line=SOFT)
v.wide(-0.55, 0.55, -0.06, "opening 1.10")
v.tall(0, 2.30, -0.95, "2.30")
text(*v.p(-0.70, 0.62), "panel", 13, anchor="ma")
s = View(470, 500, "side wall (y 0.17 .. 1.85)")
s.rect(0.12, 0, 0.17, 2.30, C["steel dark"])
for k in range(3):
    s.rect(0.17 + k * 0.56, 0, 0.17 + (k + 1) * 0.56, 2.30, C["steel"])
s.rect(0.17, 0, 1.85, 0.12, C["skirting"])
s.path([(0.40, 0.85), (1.70, 0.85)], C["steel light"], 6)
for y in (0.40, 1.70):
    s.oval(y, 0.85, 0.035, fill=C["steel dark"])
s.wide(0.17, 1.85, -0.06, "1.68")
s.tall(0, 0.85, 1.93, "bar 0.85")
r = View(920, 500, "lift_back (rear wall)")
r.rect(-0.85, 0, 0.85, 2.30, C["steel"])
r.rect(-0.60, 0.80, 0.60, 2.0, "#cfe0e6")
r.path([(-0.42, 1.5), (-0.1, 1.9)], "#ffffff", 5)
r.rect(-0.85, 0, 0.85, 0.12, C["skirting"])
r.path([(-0.7, 0.85), (0.7, 0.85)], C["steel light"], 6)
r.tall(0.80, 2.0, 0.94, "mirror 0.8 .. 2.0")
p = View(1350, 500, "plan (front at the bottom)")
p.rect(-0.85, 0.17, 0.85, 1.85, C["floor speckle"])
p.rect(-0.55, 0.12, 0.55, 0.19, C["steel"])
for x0, x1 in ((-0.85, -0.55), (0.55, 0.85)):
    p.rect(x0, 0.12, x1, 0.17, C["steel dark"])
for x in (-0.79, 0.79):
    p.path([(x * 1.07, 0.4), (x, 0.45), (x, 1.65), (x * 1.07, 1.7)], C["steel light"], 4)
for x in (-0.36, 0.36):
    p.rect(x - 0.22, 0.55, x + 0.22, 1.45, C["lamp"])
p.oval(-0.73, 0.30, 0.06, fill=C["display"])
p.wide(-0.85, 0.85, -0.02, "1.70")
p.tall(0.17, 1.85, 0.93, "1.68")
q = Iso(1900, 440, "")
q.q = lambda x, y, z: (-x - (y - 0.17) * 0.4, z - (y - 0.17) * 0.32)  # from behind, above: the front wall at the back
text(1800, 530, "three quarters (rear wall off)", 16, True, anchor="ma")
q.face([(-0.85, 0.12, 0), (0.85, 0.12, 0), (0.85, 1.85, 0), (-0.85, 1.85, 0)], C["floor speckle"])
q.face([(0.85, 0.17, 0), (0.85, 1.85, 0), (0.85, 1.85, 2.3), (0.85, 0.17, 2.3)], C["steel"])
q.face([(-0.85, 0.17, 0), (0.85, 0.17, 0), (0.85, 0.17, 2.3), (-0.85, 0.17, 2.3)], C["steel"])
q.face([(-0.55, 0.168, 0), (0.55, 0.168, 0), (0.55, 0.168, 2.1), (-0.55, 0.168, 2.1)], C["laminate"])
q.face([(-0.31, 0.205, 2.12), (0.31, 0.205, 2.12), (0.31, 0.205, 2.28), (-0.31, 0.205, 2.28)], C["display"])
q.face([(-0.82, 0.185, 0.675), (-0.58, 0.185, 0.675), (-0.58, 0.185, 1.825), (-0.82, 0.185, 1.825)], C["steel light"])
q.path([q.q(0.79, 0.4, 0.85), q.q(0.79, 1.7, 0.85)], C["steel light"], 6)

# ------------------------------------------------------------------ leaves and landing pieces
head(560, "Door leaves, landing architrave, call plate, sign, notice board")
v = View(230, 940, "leaf_l, leaf_r outside (0.56 x 2.11 x 0.05)")
leaf(v, -0.31, 1)
leaf(v, 0.31, -1)
v.tall(0.75, 1.75, 0.66, "0.75 .. 1.75")
v = View(620, 940, "inside: wood laminate")
v.rect(-0.28, 0, 0.28, 2.11, C["laminate"])
v.rect(-0.155, 0.725, 0.065, 1.775, C["steel"], r=0.05)
v.rect(-0.13, 0.75, 0.04, 1.75, C["window green"], r=0.03)
v = View(960, 940, "lift_frame (0.12 wide, 0.03 proud)")
v.poly([(-0.67, 0), (-0.55, 0), (-0.55, 2.10), (0.55, 2.10), (0.55, 0), (0.67, 0), (0.67, 2.22), (-0.67, 2.22)], C["steel light"])
v.wide(-0.55, 0.55, 0.1, "1.10")
v.tall(0, 2.10, 0.72, "2.10")
v = View(1280, 940, "lift_call 0.13 x 0.34")
v.rect(-0.065, 0.93, 0.065, 1.27, C["steel"], r=0.02)
for z in (1.13, 1.03):
    v.oval(0, z, 0.03, fill=C["steel light"], line=SOFT)
v.tall(0, 1.1, 0.14, "centre 1.1")
v = View(1560, 760, "lift_sign 0.62 x 0.18 x 0.05")
v.rect(-0.31, -0.09, 0.31, 0.09, C["steel"], r=0.01)
v.rect(-0.29, -0.07, 0.29, 0.07, C["display"])
v = View(2000, 940, "lift_board 0.90 x 0.65")
v.rect(-0.45, 0, 0.45, 0.65, C["steel"])
v.rect(-0.42, 0.03, 0.42, 0.62, C["cork"])
for i, col in enumerate(("#ffffff", "#f6e27a", "#bfe0f0", "#f4c6cf", "#cdeac0", "#ffffff")):
    x, z = -0.39 + (i % 3) * 0.27, 0.33 - (i // 3) * 0.28
    v.rect(x, z, x + 0.23, z + 0.26, col)
    for k in range(4):
        v.path([(x + 0.03, z + 0.19 - k * 0.04), (x + 0.2 - (k % 2) * 0.04, z + 0.19 - k * 0.04)], SOFT, 1)
    v.oval(x + 0.115, z + 0.24, 0.012, fill="#c8453a")

# ------------------------------------------------------------------ corridor
head(1000, "Corridor (set corr): gates, door, window")


def gate_frame(v, col):
    v.rect(-0.475, 0, 0.475, 2.10, "#f0e8da", line=C["steel dark"])
    v.path([(-0.455, 0), (-0.455, 2.08), (0.455, 2.08), (0.455, 0)], col, 6)
    v.path([(-0.2175, 0), (-0.2175, 2.08)], col, 6)
    v.path([(-0.455, 0.03), (0.455, 0.03)], col, 6)


def star(v, cx, cz, R, col, sz=1.0):
    pts = []
    for i in range(17):
        a, k = i * math.pi / 8, R if i % 2 == 0 else R * math.cos(math.pi / 4) / math.cos(math.pi / 8)
        pts.append((cx + k * math.cos(a), cz + k * math.sin(a) * sz))
    v.path(pts, col, 2)


v = View(150, 1400, "gate_vert")
gate_frame(v, C["@gate white"])
for i in range(12):
    v.path([(-0.39 + i * 0.072, 0.03), (-0.39 + i * 0.072, 2.08)], "#c4c8c4", 4)
v.rect(-0.2, 0.92, 0.435, 1.14, C["@gate white"])
v.rect(-0.19, 0.93, -0.12, 1.17, C["skirting"])
v.rect(-0.02, 1.58, 0.24, 1.66, "#ffffff")
v.tall(0, 2.10, 0.55, "2.10")
v.wide(-0.475, 0.475, -0.06, "0.95")
v = View(390, 1400, "gate_oval")
gate_frame(v, C["@gate grey"])
for k in range(17):
    v.path([(-0.45, 0.1 + k * 0.118), (0.45, 0.1 + k * 0.118)], C["@gate grey"], 2)
for x in (-0.335, -0.06, 0.29):
    v.path([(x, 0), (x, 2.08)], C["@gate grey"], 2)
for x in (-0.06, 0.29):
    for z in (0.2, 0.47, 0.74, 1.30, 1.57, 1.84):
        v.rect(x - 0.13, z - 0.075, x + 0.13, z + 0.075, None, C["steel dark"], r=0.075, width=3)
v.rect(-0.2, 0.92, 0.435, 1.14, C["@gate grey"])
v = View(630, 1400, "gate_star (khatam)")
gate_frame(v, C["@gate teal"])
p, ph = 0.2175, 2.02 / 9
for i in range(4):
    for j in range(9):
        star(v, -0.435 + p * (i + 0.5), 0.04 + ph * (j + 0.5), p / 2, C["@gate teal"], ph / p)
v.rect(-0.2, 0.93, -0.13, 1.17, C["@gate teal"])
v = View(920, 1400, "flat_door (0.06 behind a gate)")
v.rect(-0.475, 0, 0.475, 2.10, "#e8e6e0")
v.rect(-0.42, 0, 0.42, 2.045, C["@door wood"])
for x0, z0, x1, z1 in ((-0.32, 0.16, -0.05, 0.86), (0.05, 0.16, 0.32, 0.86), (-0.32, 1.02, -0.05, 1.9), (0.05, 1.02, 0.32, 1.9)):
    v.rect(x0, z0, x1, z1, None, C["dark wood"], r=0.02, width=4)
v.oval(0, 1.55, 0.018, fill="#d9a441")
v.rect(-0.38, 0.92, -0.33, 1.14, C["steel"])
v.path([(-0.355, 1.02), (-0.27, 1.02)], C["steel dark"], 6)
v = View(1310, 1340, "louvre_win 1.40 x 1.10")
v.rect(-0.70, 0, 0.70, 1.10, C["steel"])
v.rect(-0.65, 0.07, 0.65, 1.05, "#5f7d92")
for k in range(8):
    v.path([(-0.65, 0.15 + k * 0.115), (0.65, 0.15 + k * 0.115)], "#b8d0dc", 5)
v.path([(0, 0.07), (0, 1.05)], C["steel"], 7)
for i in range(10):
    v.path([(-0.63 + i * 0.14, 0.05), (-0.63 + i * 0.14, 1.07)], "#ffffff", 3)
for z in (0.3, 0.82):
    v.path([(-0.67, z), (0.67, z)], "#ffffff", 4)
v.rect(-0.72, 0, 0.72, 0.045, "#d8d2c6")
v.rect(0.42, 0.045, 0.52, 0.12, C["terracotta"])
v.rect(0.445, 0.12, 0.495, 0.25, C["leaf"], r=0.025)
v.wide(-0.70, 0.70, -0.06, "1.40")
v = View(1860, 1400, "riser_doors 1.1 x 2.1")
for x in (-0.55, 0.005):
    v.rect(x, 0, x + 0.545, 2.1, C["@gate grey"])
    for z in (0.22, 1.68):
        for k in range(6):
            v.path([(x + 0.1, z + k * 0.035), (x + 0.45, z + k * 0.035)], C["skirting"], 3)
v.oval(-0.06, 1.05, 0.025, fill=C["steel light"])
v = View(2180, 1400, "meter_box 0.75 x 0.3")
v.rect(-0.375, 0, 0.375, 0.3, "#d8d2c0")
for k in range(3):
    v.rect(-0.35 + k * 0.25, 0.03, -0.15 + k * 0.25, 0.27, "#e8e2d0")
    v.rect(-0.31 + k * 0.25, 0.14, -0.19 + k * 0.25, 0.23, C["display"])
v = View(2180, 1200, "batten_light 1.2")
v.rect(-0.6, -0.045, 0.6, 0, "#ffffff")
v.rect(-0.57, -0.075, 0.57, -0.045, C["lamp"])

head(1450, "Corridor: things along the way")
v = View(190, 1700, "shoe_rack 0.80 x 0.27 x 0.75 + doormat")
for x in (-0.4, 0.375):
    v.rect(x, 0, x + 0.025, 0.75, C["dark wood"])
for z in (0.08, 0.37, 0.66):
    v.rect(-0.4, z, 0.4, z + 0.025, C["@door wood"])
    for k in range(4):
        v.rect(-0.35 + k * 0.19, z + 0.025, -0.21 + k * 0.19, z + 0.1, ["#c8453a", "#f4f5f2", "#2f3338", "#2f6f80"][k], r=0.04)
v.rect(0.45, 0, 0.9, 0.02, "#8a6a3a")
v = View(620, 1700, "plant_stand 1.0 x 0.45 x 0.95")
for k, z in enumerate((0.22, 0.45, 0.68)):
    v.path([(-0.5, z), (0.5, z)], C["skirting"], 4)
    for i in range(3):
        x = -0.32 + i * 0.32
        v.poly([(x - 0.06, z), (x + 0.06, z), (x + 0.08, z + 0.12), (x - 0.08, z + 0.12)], [C["terracotta"], "#3f7f78", "#f0e8d8"][(i + k) % 3])
        v.oval(x, z + 0.2, 0.09, 0.08, fill=C["leaf"] if (i + k) % 2 else C["leaf light"])
for x in (-0.49, 0.49):
    v.path([(x, 0), (x, 0.69)], C["skirting"], 4)
for i, (n, hh) in enumerate((("pot_big_a", 1.3), ("pot_big_b", 1.15), ("pot_big_c", 1.05))):
    v = View(950 + i * 100, 1700, n[-5:])
    v.poly([(-0.1, 0), (0.1, 0), (0.14, 0.27), (-0.14, 0.27)], [C["terracotta"], "#3f7f78", "#f0e8d8"][i])
    v.path([(0, 0.27), (0, hh - 0.2)], C["dark wood"] if i == 2 else C["leaf"], 6 if i == 2 else 3)
    for k in range(7):
        v.oval((k % 3 - 1) * 0.09, 0.45 + k * (hh - 0.55) / 7, 0.085, 0.05, fill=C["leaf"] if k % 2 else C["leaf light"])
v = View(1400, 1600, "parapet_box 0.9 (z = 0: parapet top)")
v.path([(-0.55, 0), (0.55, 0)], SOFT, 4)
for x in (-0.33, 0.33):
    v.path([(x, 0), (x, -0.22)], C["skirting"], 4)
v.rect(-0.45, -0.34, 0.45, -0.18, C["terracotta"], r=0.03)
for i in range(9):
    v.oval(-0.4 + i * 0.1, -0.16, 0.06, 0.05, fill=C["leaf"])
    v.oval(-0.4 + i * 0.1, -0.13 - (i % 2) * 0.04, 0.022, fill=["#e8567a", "#f2c21a", "#ffffff"][i % 3])
    v.path([(-0.4 + i * 0.1, -0.22), (-0.38 + i * 0.1, -0.4 - (i % 3) * 0.08)], C["leaf"], 3)
v = View(1750, 1700, "kid_bike (length along x)")
for x in (-0.27, 0.27):
    v.oval(x, 0.16, 0.16, fill=None, line=C["rubber"], width=6)
v.oval(-0.33, 0.06, 0.06, line=C["rubber"], width=4)
v.path([(-0.27, 0.16), (-0.13, 0.4), (0.19, 0.38), (0.02, 0.17), (-0.27, 0.16)], "#e8567a", 7)
v.path([(0.02, 0.17), (-0.13, 0.42)], "#e8567a", 7)
v.path([(0.27, 0.16), (0.18, 0.5), (0.2, 0.58)], "#e8567a", 6)
v.rect(-0.22, 0.42, -0.05, 0.47, C["rubber"], r=0.02)
v.rect(0.24, 0.4, 0.42, 0.53, "#d3ae66")
v.path([(0.15, 0.57), (0.1, 0.47)], "#7a48b0", 3)
v = View(2120, 1700, "clothes_rack 1.1 x 0.55 x 1.1")
for x in (-0.55, 0.53):
    v.rect(x, 0, x + 0.02, 1.1, C["steel"])
v.path([(-0.55, 1.08), (0.55, 1.08)], C["steel"], 4)
for i, col in enumerate(("#5b8fd0", "#e8a0b8", "#f4f5f2", "#d9a441")):
    x = -0.46 + i * 0.25
    v.poly([(x, 1.08), (x + 0.2, 1.08), (x + 0.2, 0.6 + (i % 2) * 0.12), (x, 0.6 + (i % 2) * 0.12)], col)

head(1760, "Corridor: laundry poles and watering can")
v = View(170, 2100, "pole_laundry: side (poles 2.4 toward -y)")
v.path([(0, 1.1), (0, 2.0)], SOFT, 6)
v.path([(0, 1.85), (2.4, 1.85)], C["bamboo"], 7)
for i, (u, ln, col) in enumerate(((0.45, 0.6, "#5b8fd0"), (1.1, 0.95, "#8e2f2a"), (1.75, 0.5, "#f4f5f2"), (2.15, 0.35, "#e8a0b8"))):
    v.rect(u - 0.22, 1.85 - ln, u + 0.22, 1.85, col)
v.wide(0, 2.4, 1.05, "2.4")
v = View(700, 1900, "")
text(700, 2030, "from the end: sockets 0.35 apart", 16, True, anchor="ma")
for i, x in enumerate((-0.35, 0, 0.35)):
    v.oval(x, 0, 0.025, fill=C["bamboo"])
    v.path([(x, 0), (x + 0.02, -0.4), (x - 0.01, -0.75)], ["#5b8fd0", "#8e2f2a", "#e8a0b8"][i], 9)
v = View(980, 2000, "watering_can")
v.rect(-0.12, 0, 0.1, 0.2, "#3f9e8a", r=0.04)
v.path([(0.09, 0.05), (0.26, 0.22)], "#3f9e8a", 8)
v.path([(-0.1, 0.19), (-0.19, 0.16), (-0.17, 0.05), (-0.11, 0.05)], "#3f9e8a", 5)
v.path([(-0.07, 0.2), (-0.02, 0.28), (0.05, 0.2)], "#3f9e8a", 5)
q = Iso(1300, 2060, "three quarters: gate, door behind")
q.box(-0.475, 0.06, 0, 0.475, 0.105, 2.1, C["@door wood"])
for x in (-0.455, -0.2175, 0.455):
    q.path([q.q(x, -0.03, 0), q.q(x, -0.03, 2.08)], C["@gate teal"], 7)
q.path([q.q(-0.455, -0.03, 2.08), q.q(0.455, -0.03, 2.08)], C["@gate teal"], 7)
for i in range(4):
    for j in range(9):
        star(q, -0.435 + p * (i + 0.5) - 0.015, 0.04 + ph * (j + 0.5) - 0.01, p / 2, C["@gate teal"], ph / p)
q = Iso(1900, 2060, "three quarters: shoe rack")
for x in (-0.4, 0.375):
    q.box(x, -0.135, 0, x + 0.025, 0.135, 0.75, C["dark wood"])
for z in (0.08, 0.37, 0.66):
    q.box(-0.375, -0.135, z, 0.375, 0.135, z + 0.025, C["@door wood"])

# ------------------------------------------------------------------ Makkah
head(2150, "Makkah home (set corr)")
v = View(180, 2500, "mk_lattice 1.6 x 1.4")
v.rect(-0.8, 0, 0.8, 1.4, C["dark wood"])
v.rect(-0.72, 0.08, 0.72, 1.32, "#e8d8b0")
for k in range(-9, 10):
    for s in (-1, 1):
        a = [(k * 0.16 + s * (z - 0.7), z) for z in (0.08, 1.32)]
        u = [(max(-0.72, min(0.72, x)), z) for x, z in a]
        if abs(u[0][0] - u[1][0]) > 0.01:
            z0, z1 = [0.7 + (x - k * 0.16) / s for x, _ in u]
            v.path([(u[0][0], z0), (u[1][0], z1)], C["@door wood"], 4)
v = View(560, 2500, "mk_majlis_run front (1.4)")
v.rect(-0.7, 0, 0.7, 0.24, C["majlis red"], r=0.04)
for z, col in ((0.07, C["majlis gold"]), (0.12, "#f0e2c4"), (0.17, C["majlis gold"])):
    v.rect(-0.69, z, 0.69, z + 0.025, col, line=None)
for i in range(2):
    v.rect(-0.68 + i * 0.68, 0.24, i * 0.68, 0.62, C["majlis red"], r=0.08)
    v.rect(-0.66 + i * 0.68, 0.40, -0.02 + i * 0.68, 0.46, C["majlis gold"])
for x in (-0.57, 0.57):
    v.rect(x - 0.11, 0.24, x + 0.11, 0.44, "#a8473a", r=0.1)
v.tall(0, 0.24, 0.77, "seat 0.24")
v.tall(0.24, 0.62, 0.9, "0.62")
v = View(880, 2500, "side (0.70 deep)")
v.rect(0, 0, 0.7, 0.24, C["majlis red"], r=0.04)
v.rect(0.5, 0.24, 0.7, 0.62, C["majlis red"], r=0.08)
v.oval(0.28, 0.33, 0.1, 0.09, fill="#a8473a")
v = View(1160, 2500, "mk_majlis_corner plan")
v.rect(-0.35, 0, 0.35, 0.7, C["majlis red"])
v.rect(-0.35, 0.5, 0.35, 0.7, "#a8473a", r=0.05)
v.rect(-0.35, 0, -0.15, 0.5, "#a8473a", r=0.05)
q = Iso(1540, 2500, "three quarters: run")
q.box(-0.7, -0.35, 0, 0.7, 0.35, 0.24, C["majlis red"])
q.box(-0.68, 0.14, 0.24, 0.68, 0.33, 0.62, "#a8473a")
for x in (-0.57, 0.57):
    q.box(x - 0.1, -0.3, 0.24, x + 0.1, 0.12, 0.43, "#a8473a")
v = View(2070, 2500, "mk_curtain (1.8 window) 2.2 high")
v.path([(-1.0, 2.18), (1.0, 2.18)], "#d9a441", 7)
for s in (-1, 1):
    v.poly([(s * 0.98, 2.16), (s * 0.45, 2.16), (s * 0.5, 1.6), (s * 0.82, 0.95), (s * 0.66, 0.03), (s * 1.0, 0.03)], C["majlis red"])
    v.rect(s * 0.99 - 0.08, 0.92, s * 0.99 + 0.02, 0.99, C["majlis gold"]) if s < 0 else v.rect(0.8, 0.92, 1.0, 0.99, C["majlis gold"])
v.wide(-1.0, 1.0, -0.06, "about 2.0")

v = View(200, 2900, "mk_tray (stand 0.38)")
for s in (-1, 1):
    v.path([(s * 0.24, 0), (-s * 0.2, 0.35)], C["dark wood"], 6)
v.rect(-0.34, 0.35, 0.34, 0.38, "#d9a441")
v.poly([(-0.2, 0.38), (-0.08, 0.38), (-0.11, 0.5), (-0.085, 0.6), (-0.14, 0.68), (-0.195, 0.6), (-0.17, 0.5)], "#c8922f")
v.path([(-0.09, 0.53), (0.01, 0.64)], "#c8922f", 5)
for i in range(3):
    v.rect(0.02 + i * 0.06, 0.38, 0.065 + i * 0.06, 0.435, "#ffffff")
v.oval(0.26, 0.4, 0.07, 0.03, fill="#5a3420")
v = View(560, 2830, "")
text(560, 3040, "mk_lantern (chain top 0, 0.75 long)", 16, True, anchor="ma")
v.path([(0, 0), (0, -0.28)], "#c8922f", 3)
v.poly([(-0.05, -0.28), (0.05, -0.28), (0.14, -0.42), (0.11, -0.6), (0, -0.75), (-0.11, -0.6), (-0.14, -0.42)], "#c8922f")
for x, col in ((-0.07, "#c8453a"), (0, "#3f9e8a"), (0.07, "#e8a030")):
    v.rect(x - 0.028, -0.56, x + 0.028, -0.44, col, r=0.02)
v = View(880, 2900, "mk_incense")
v.rect(-0.2, 0.42, 0.2, 0.46, C["dark wood"])
for x in (-0.16, 0.13):
    v.rect(x, 0, x + 0.03, 0.42, C["dark wood"])
v.poly([(-0.05, 0.46), (0.05, 0.46), (0.02, 0.53), (0.07, 0.62), (-0.07, 0.62), (-0.02, 0.53)], "#c8922f")
v = View(1220, 2900, "mk_chest 1.1 x 0.5 x 0.55")
v.rect(-0.55, 0.04, 0.55, 0.40, C["@door wood"], r=0.02)
v.rect(-0.55, 0.41, 0.55, 0.55, C["dark wood"], r=0.04)
for x in (-0.36, 0, 0.36):
    v.rect(x - 0.13, 0.09, x + 0.13, 0.35, None, C["dark wood"], r=0.1, width=3)
for i in range(15):
    v.oval(-0.51 + i * 0.073, 0.38, 0.012, fill="#d9a441")
v.tall(0, 0.55, 0.64, "0.55")
q = Iso(1600, 2900, "three quarters: chest")
q.box(-0.55, -0.25, 0.04, 0.55, 0.25, 0.40, C["@door wood"])
q.box(-0.55, -0.25, 0.40, 0.55, 0.25, 0.55, C["dark wood"])
v = View(2100, 2900, "mk_wallhang 1.4 x 0.9")
v.rect(-0.7, 0, 0.7, 0.9, C["majlis red"])
v.rect(-0.62, 0.08, 0.62, 0.82, "#f0e2c4")
v.rect(-0.57, 0.13, 0.57, 0.77, "#24506a")
for i in range(3):
    x = -0.36 + i * 0.36
    v.poly([(x, 0.2), (x + 0.17, 0.45), (x, 0.7), (x - 0.17, 0.45)], C["majlis gold"])
    v.poly([(x, 0.32), (x + 0.08, 0.45), (x, 0.58), (x - 0.08, 0.45)], C["majlis red"])

# ------------------------------------------------------------------ palette
head(3120, "Palette")
for i, (n, h) in enumerate(PAL):
    x, y = 40 + (i % 6) * 390, 3180 + (i // 6) * 58
    d.rectangle((x, y, x + 56, y + 36), fill="#" + h, outline=INK)
    text(x + 66, y + 8, f"{n}  #{h}", 16)
for i, t in enumerate((
    "Materials: painted steel and gates = paint; brushed steel and plate = metal; grab bars and mirror = chrome; car floor = terrazzo;",
    "ceiling panels and tubes = lamp; brass = gold; louvres = glass over a dark backing; cloth = paint; wood = wood.",
    "Door leaves: leaf_l is the one at -x (its joint edge at +x). The window sits a little nearer the joint.",
    "Wall pieces have their back at y = 0 and come out toward -y. Hanging pieces (lantern, batten) have their top at z = 0.")):
    text(40, 3440 + i * 30, t, 18)

im.crop((0, 0, W, 3580)).save(os.path.join(HERE, "lift.png"))
print("lift.png")
