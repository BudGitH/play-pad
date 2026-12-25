"""Draw home.png, the modelling reference of the flat's furniture (PLAY-037, home_set.py): every piece from the front,
the side, above where the plan matters, and at three quarters, all at one scale, with sizes and the palette.
    python draw_home.py
Axes as in the kit: x to the right, z up, front = -y; the wall behind a piece is y = 0."""
import math
import os

from PIL import Image, ImageDraw, ImageFont

S, W = 120, 2400  # pixels a metre, page width
INK, PAPER, GREY = "#22343a", "#f7f4ec", "#7d8588"

P = dict(cream="#f4ecdc", white="#f7f5ef", teal="#3f8f8a", tealD="#2f6f6b", mint="#8fc7b5", mustard="#e0a33a",
         coral="#e8735a", red="#c8473a", indigo="#33568a", green="#4f8a4a", plum="#7a4a78", pink="#e98fa8",
         sky="#8cc4e2", yellow="#f2c440", honey="#c08a52", wood="#9a6436", woodD="#6e4426", rattan="#cf9f5f",
         steel="#c9ccd0", black="#2b2f35", screen="#141a22", leaf="#4f8f3a", leafL="#7ab04a", soil="#6b4a33",
         terra="#c0653f", glass="#cfe3ea", gold="#d9a441")


def b(x0, y0, z0, x1, y1, z1, c, r=0.0):
    return ("b", (x0, y0, z0, x1, y1, z1), P.get(c, c), r)


def cyl(x, y, z0, r, h, c, r2=None):
    return ("c", (x, y, z0, r, h, r if r2 is None else r2), P.get(c, c))


def ball(x, y, z, r, c):
    return ("s", (x, y, z, r), P.get(c, c))


def poly(pts, y0, y1, c):
    """A flat outline in (x, z), y0 (front) .. y1."""
    return ("p", (pts, y0, y1), P.get(c, c))


def legs(x, y0, y1, h, c="woodD", t=0.05):
    return [b(sx * x - t / 2, yy - t / 2, 0, sx * x + t / 2, yy + t / 2, h, c) for sx in (-1, 1) for yy in (y0, y1)]


def disc(cx, cz, r, n=20):
    return [(cx + r * math.cos(math.tau * i / n), cz + r * math.sin(math.tau * i / n)) for i in range(n)]


def framed(x, z, w, h, art):
    out = [b(x - w / 2, -0.035, z - h / 2, x + w / 2, 0, z + h / 2, "wood"),
           b(x - w / 2 + 0.03, -0.038, z - h / 2 + 0.03, x + w / 2 - 0.03, -0.03, z + h / 2 - 0.03, art[0])]
    return out + [poly([(x + u * w, z + v * h) for u, v in pts], -0.044, -0.038, c) for c, pts in art[1]]


LAND = ("sky", [("green", [(-0.42, -0.38), (0.42, -0.38), (0.2, 0.05), (-0.1, -0.15), (-0.3, 0.1)]), ("yellow", disc(0.22, 0.2, 0.1, 10))])
MOSQUE = ("mustard", [("indigo", [(-0.35, -0.38), (0.35, -0.38), (0.35, -0.05), (0.18, -0.05), (0.16, 0.14), (0, 0.32), (-0.16, 0.14), (-0.18, -0.05), (-0.35, -0.05)]),
                      ("indigo", [(-0.42, -0.38), (-0.36, -0.38), (-0.36, 0.25), (-0.39, 0.35), (-0.42, 0.25)])])
FAMILY = ("cream", [(c, p) for x, k, c in ((-0.24, 1.0, "indigo"), (0.02, 0.92, "plum"), (0.24, 0.62, "coral"))
                    for c, p in ((c, [(x - 0.11 * k, -0.38), (x + 0.11 * k, -0.38), (x + 0.07 * k, -0.38 + 0.45 * k), (x - 0.07 * k, -0.38 + 0.45 * k)]),
                                 ("#c98e68", disc(x, -0.38 + 0.57 * k, 0.09 * k, 10)))])


def chair(seat_c, top, back, hw=0.21, frame="wood", rail="wood"):
    out = [b(-hw, -hw, top - 0.06, hw, hw, top - 0.025, frame), b(-hw + 0.01, -hw, top - 0.025, hw - 0.01, hw - 0.055, top, seat_c, 0.01)]
    for sx in (-1, 1):
        x = sx * (hw - 0.025)
        out += [b(x - 0.022, -hw + 0.005, 0, x + 0.022, -hw + 0.05, top - 0.04, frame), b(x - 0.02, 0.158, 0, x + 0.02, 0.198, back, frame)]
    out += [b(-hw + 0.03, 0.155, back - 0.08, hw - 0.03, 0.18, back, rail)]
    out += [b(x - 0.022, 0.155, top + 0.08, x + 0.022, 0.18, back - 0.07, rail) for x in (-0.09, 0, 0.09)]
    return out


def pot(x, y, r, h, c="terra"):
    return [cyl(x, y, 0, r * 0.72, h, c, r), cyl(x, y, h - 0.04, r * 1.07, 0.04, c)]


def pieces():
    """name, title, views ('f' front, 's' side, 'p' plan, 'q' three quarters), primitives."""
    out = []
    a = out.append

    sofa = legs(1.05, -0.77, -0.08, 0.12) + [b(-1.13, -0.82, 0.12, 1.13, -0.02, 0.3, "tealD", 0.03), b(-0.93, -0.2, 0.3, 0.93, 0, 0.82, "tealD", 0.04)]
    for sx in (-1, 1):
        sofa.append(b(min(sx * 0.93, sx * 1.15), -0.845, 0.12, max(sx * 0.93, sx * 1.15), 0, 0.62, "teal", 0.07))
    for x in (-0.62, 0, 0.62):
        sofa += [b(x - 0.307, -0.85, 0.29, x + 0.307, -0.3, 0.44, "teal", 0.05), b(x - 0.3, -0.43, 0.425, x + 0.3, -0.17, 0.9, "teal", 0.08)]
    sofa += [b(-0.93, -0.66, 0.445, -0.84, -0.44, 0.75, "red", 0.04), b(0.84, -0.66, 0.445, 0.93, -0.44, 0.75, "mustard", 0.04)]
    a(("sofa3", "2.30 x 0.85, seat top 0.44 (exact), back face 0.42 behind the front edge, back 0.90, three seats 0.62", "fspq", sofa))

    arm = [b(-0.29, -0.76, 0.33, 0.29, -0.26, 0.44, "mustard", 0.04), b(-0.28, -0.34, 0.43, 0.28, -0.16, 0.9, "mustard", 0.08)]
    for sx in (-1, 1):
        x = sx * 0.34
        arm += [b(x - 0.035, -0.74, 0, x + 0.035, -0.67, 0.62, "rattan"), b(x - 0.035, -0.09, 0, x + 0.035, -0.02, 0.84, "rattan"), b(x - 0.05, -0.76, 0.58, x + 0.05, -0.05, 0.64, "rattan", 0.02)]
    arm += [b(-0.34, -0.74, 0.27, 0.34, -0.04, 0.33, "rattan"), b(-0.34, -0.09, 0.8, 0.34, -0.03, 0.86, "rattan"), b(-0.32, -0.12, 0.33, 0.32, -0.08, 0.8, "honey")]
    a(("armchair_rattan", "0.80 x 0.78, seat top 0.44, back 0.90", "fsq", arm))

    ct = legs(0.43, -0.2, 0.2, 0.36) + [b(-0.5, -0.275, 0.355, 0.5, 0.275, 0.4, "honey", 0.012), b(-0.44, -0.22, 0.13, 0.44, 0.22, 0.155, "wood")]
    for x, c in ((-0.3, "red"), (-0.12, "gold")):
        ct += [cyl(x, 0.02, 0.4, 0.075, 0.15, "glass"), cyl(x, 0.02, 0.4, 0.065, 0.09, "honey"), cyl(x, 0.02, 0.55, 0.078, 0.035, c)]
    ct += [b(0.05, -0.14, 0.4, 0.1, 0.04, 0.42, "black"), b(0.16, -0.12, 0.4, 0.44, 0.14, 0.418, "white")]
    a(("coffee_table", "1.00 x 0.55 x 0.40; biscuit jars, remote, folded paper", "fspq", ct))

    tv = legs(0.82, -0.38, -0.06, 0.1) + [b(-0.9, -0.45, 0.1, 0.9, 0, 0.5, "wood", 0.012)]
    for sx in (-1, 1):
        for z in (0.13, 0.31):
            tv += [b(min(sx * 0.33, sx * 0.86), -0.462, z, max(sx * 0.33, sx * 0.86), -0.45, z + 0.16, "cream"), ball(sx * 0.6, -0.47, z + 0.08, 0.018, "gold")]
    tv += [b(-0.29, -0.452, 0.14, 0.29, -0.446, 0.46, "woodD"), b(-0.22, -0.48, 0.15, 0.04, -0.3, 0.22, "white"), b(0.1, -0.47, 0.15, 0.24, -0.35, 0.3, "black")]
    tv += [b(-0.2, -0.24, 0.5, 0.2, -0.08, 0.515, "black"), b(-0.04, -0.16, 0.515, 0.04, -0.12, 0.57, "black"),
           b(-0.575, -0.17, 0.555, 0.575, -0.12, 1.215, "black", 0.008), b(-0.555, -0.176, 0.575, 0.555, -0.17, 1.195, "screen")]
    tv += [b(-0.8, -0.34, 0.5, -0.62, -0.22, 0.54, "indigo", 0.02), cyl(0.74, -0.24, 0.5, 0.075, 0.19, "coral")]
    a(("tv_unit", "console 1.80 x 0.45 x 0.50, TV 1.15 x 0.66 on it, mark screen", "fsq", tv))

    cab = [b(-0.6, -0.4, 0, 0.6, 0, 0.75, "wood", 0.01), b(-0.6, -0.4, 1.82, 0.6, 0, 1.9, "woodD", 0.012), b(-0.6, -0.03, 0.75, 0.6, 0, 1.82, "cream")]
    for x in (-0.585, 0.585):
        cab += [b(x - 0.015, -0.4, 0.75, x + 0.015, 0, 1.82, "wood")]
    cab += [b(-0.57, -0.37, z, 0.57, -0.03, z + 0.025, "wood") for z in (1.1, 1.46)]
    cab += [b(x - 0.015, -0.4, 0.75, x + 0.015, -0.38, 1.82, "wood") for x in (-0.012, 0.012)]
    for sx in (-1, 1):
        cab += [b(min(sx * 0.03, sx * 0.55), -0.412, 0.14, max(sx * 0.03, sx * 0.55), -0.4, 0.7, "honey"), ball(sx * 0.09, -0.425, 0.45, 0.02, "gold")]
    cab += [poly(disc(x, 1.62, 0.13), -0.08, -0.05, c) for x, c in ((-0.36, "indigo"), (0.0, "teal"), (0.36, "coral"))]
    cab += [ball(-0.3, -0.2, 1.22, 0.1, "teal"), cyl(0.0, -0.2, 1.125, 0.045, 0.08, "white"), cyl(0.14, -0.2, 1.125, 0.045, 0.08, "white"),
            b(0.24, -0.34, 1.125, 0.5, -0.08, 1.21, "plum", 0.02), b(-0.42, -0.34, 0.775, -0.1, -0.08, 0.9, "red", 0.02), b(0.1, -0.34, 0.775, 0.45, -0.08, 0.86, "mustard", 0.02)]
    a(("show_cabinet", "1.20 x 0.40 x 1.90; glass doors: plates, teapot, cups, folded cloth", "fsq", cab))

    ks = [b(-0.8, -0.012, 0, 0.8, 0, 1.1, "cream")]
    ks += [b(x, -0.24, 0, x + 0.025, 0, 1.1, "honey") for x in [-0.8 + i * 0.39375 for i in range(5)]]
    ks += [b(-0.8, -0.238, z, 0.8, -0.012, z + 0.025, "honey") for z in [i * 0.3583 for i in range(4)]]
    a(("keep_shelf", "1.60 x 0.24 x 1.10; twelve empty cells 4 x 3, marks k0..k11", "fsq", ks))

    ft = [b(-0.45, -0.4, 0, 0.45, 0, 0.65, "wood", 0.012), b(-0.41, -0.412, 0.08, -0.01, -0.4, 0.58, "honey"), b(0.01, -0.412, 0.08, 0.41, -0.4, 0.58, "honey"),
          b(-0.45, -0.4, 0.65, 0.45, 0, 0.69, "black"), b(-0.45, -0.4, 1.17, 0.45, 0, 1.25, "black", 0.015), b(-0.43, -0.38, 0.69, 0.43, -0.02, 1.14, "glass"),
          b(-0.43, -0.38, 0.69, 0.43, -0.02, 0.74, "#d8b98a"), b(0.1, -0.25, 0.73, 0.32, -0.12, 0.89, "#b9a590")]
    ft += [cyl(x, -0.22, 0.89, 0.04, 0.07, "coral", 0.005) for x in (0.13, 0.29)]
    ft += [poly([(x - 0.015, 0.73), (x + 0.015, 0.73), (x + 0.04, 0.73 + h), (x, 0.73 + h * 0.6)], -0.2, -0.19, c) for x, h, c in ((-0.33, 0.3, "leaf"), (-0.27, 0.22, "leafL"), (-0.2, 0.34, "leaf"), (-0.02, 0.16, "leafL"))]
    a(("fish_tank", "0.90 x 0.40, total 1.25; gravel, plants, castle, no fish; marks water, lid", "fsq", ft))

    fr = framed(-0.6, 0.66, 0.36, 0.46, MOSQUE) + framed(-0.6, 0.22, 0.4, 0.32, LAND) + framed(-0.05, 0.72, 0.62, 0.52, FAMILY) + framed(-0.14, 0.2, 0.4, 0.36, LAND)
    fr += framed(0.56, 0.78, 0.48, 0.36, LAND) + framed(0.33, 0.24, 0.34, 0.4, FAMILY) + framed(0.62, 0.4, 0.24, 0.3, ("coral", [("cream", disc(0, 0, 0.25, 8))]))
    a(("frames_home (asked as frames_wall; that name is taken)", "seven frames, 1.60 x 1.00", "fq", fr))

    motor = [cyl(0, 0, -0.04, 0.05, 0.04, "cream", 0.075), cyl(0, 0, -0.3, 0.015, 0.26, "cream"), cyl(0, 0, -0.44, 0.12, 0.14, "cream", 0.09)]
    hub = [cyl(0, 0, -0.465, 0.1, 0.025, "steel"), cyl(0, 0, -0.51, 0.055, 0.045, "white", 0.085)]
    hub += [b(-0.65, -0.07, -0.457, -0.14, 0.07, -0.445, "wood"), b(0.14, -0.07, -0.457, 0.65, 0.07, -0.445, "wood"), b(-0.07, -0.65, -0.457, 0.07, -0.14, -0.445, "wood"), b(-0.07, 0.14, -0.457, 0.07, 0.65, -0.445, "wood")]
    a(("fan_motor + fan_blades", "1.30 across; rod top z = 0, foot -0.44; blades' origin at the foot", "fpq", motor + hub))

    sf = [cyl(0, 0, 0, 0.23, 0.05, "teal", 0.2), cyl(0, 0, 0.05, 0.022, 0.93, "steel"), cyl(0, 0, 0.55, 0.035, 0.1, "teal"), b(-0.09, -0.02, 0.95, 0.09, 0.14, 1.13, "teal", 0.06),
          poly(disc(0, 1.06, 0.22), -0.11, -0.09, "steel"), poly(disc(0, 1.06, 0.2), -0.115, -0.1, "white"), poly(disc(0, 1.06, 0.05), -0.13, -0.115, "teal")]
    sf += [poly([(0, 1.06), (0.17 * math.cos(t), 1.06 + 0.17 * math.sin(t)), (0.17 * math.cos(t + 1.1), 1.06 + 0.17 * math.sin(t + 1.1))], -0.118, -0.11, "sky") for t in (1.0, 3.1, 5.2)]
    a(("stand_fan", "base 0.46 across, 1.28 high", "fsq", sf))

    cur = [b(-1.75, -0.1, 2.22, 1.75, -0.07, 2.25, "gold"), b(-1.62, -0.06, 0.03, 1.62, -0.035, 2.22, "#eef3f4")]
    for sx in (-1, 1):
        for i in range(5):
            x = sx * (1.22 + i * 0.11)
            cur.append(b(x - 0.055, -0.12 - 0.02 * (i % 2), 0.02, x + 0.055, -0.07, 2.22, "mustard" if i % 2 else "coral", 0.03))
        cur.append(b(sx * 1.44 - 0.29, -0.15, 0.95, sx * 1.44 + 0.29, -0.13, 1.03, "teal"))
    a(("curtain_living", "sheer with side drapes, rail, for a window 3.2 x 2.2", "fsq", cur))

    wg = [b(-0.8, -0.05, 0, 0.8, 0, 1.35, "steel"), b(-0.75, -0.056, 0.05, 0.75, -0.05, 1.3, "#bcdcee")]
    wg += [b(x - 0.008, -0.075, 0.04, x + 0.008, -0.062, 1.31, "white") for x in (-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75)]
    wg += [b(-0.76, -0.074, z - 0.008, 0.76, -0.063, z + 0.008, "white") for z in (0.05, 0.3, 1.05, 1.3)]
    wg += [poly([(x, 0.44), (x + 0.12, 0.675), (x, 0.91), (x - 0.12, 0.675)], -0.077, -0.07, "white") for x in (-0.5, 0, 0.5)]
    wg += [poly([(x, 0.52), (x + 0.075, 0.675), (x, 0.83), (x - 0.075, 0.675)], -0.079, -0.074, "#bcdcee") for x in (-0.5, 0, 0.5)]
    wg += [b(-0.84, -0.1, -0.0, 0.84, 0, 0.035, "steel")]
    a(("win_grille", "1.60 x 1.35, aluminium frame, painted grille; origin mid foot", "fsq", wg))

    sw = legs(0.4, -0.45, -0.05, 0.72) + [b(-0.45, -0.5, 0.72, 0.45, 0, 0.75, "honey", 0.01), b(-0.4, -0.45, 0.6, 0.4, -0.05, 0.72, "wood"),
          b(-0.24, -0.3, 0.75, 0.16, -0.14, 0.8, "white", 0.01), b(0.06, -0.28, 0.8, 0.16, -0.16, 1.0, "white", 0.03), b(-0.24, -0.28, 0.93, 0.1, -0.16, 1.02, "white", 0.03),
          b(-0.24, -0.27, 0.84, -0.17, -0.17, 0.94, "white", 0.02), poly(disc(0.185, 0.93, 0.06, 12), -0.26, -0.18, "steel")]
    sw += [b(-0.42, -0.512, 0.55, -0.12, -0.16, 0.758, "pink"), cyl(-0.05, -0.22, 1.02, 0.025, 0.07, "red")]
    sw += [cyl(x, y, 0.75, 0.028, 0.065, c) for x, y, c in ((0.27, -0.36, "indigo"), (0.34, -0.3, "yellow"), (0.3, -0.18, "green"), (0.39, -0.4, "red"))]
    a(("sewing_table", "0.90 x 0.50 x 0.75; machine, cloth, cotton reels", "fsq", sw))

    pc = [b(-0.45, -0.34, 0.06, 0.45, -0.0, 0.1, "wood"), b(-0.45, -0.34, 0.4, 0.45, 0, 0.45, "honey", 0.012)]
    pc += [b(x - 0.02, -0.34, 0, x + 0.02, 0, 0.42, "wood") for x in (-0.43, 0.43)]
    pc += [cyl(x, -0.17, 0.1, 0.065, 0.28, c) for x, c in ((-0.28, "green"), (-0.13, "indigo"))]
    pc += [b(0.05, -0.29, 0.1, 0.36, -0.05, 0.22, "white", 0.03), b(0.07, -0.28, 0.22, 0.34, -0.06, 0.28, "white", 0.02)]
    pc += [poly([(-0.14, 0.45), (-0.11, 0.45), (0.14, 0.62), (0.11, 0.62)], -0.3, -0.06, "woodD"), poly([(0.14, 0.45), (0.11, 0.45), (-0.14, 0.62), (-0.11, 0.62)], -0.3, -0.06, "woodD"),
           b(-0.14, -0.29, 0.6, 0.14, -0.07, 0.66, "#1f6a4a", 0.008), b(-0.1, -0.295, 0.615, 0.1, -0.29, 0.645, "gold")]
    a(("prayer_corner", "low shelf 0.90 x 0.34 x 0.45; closed book on a folding stand, two rolled mats, folded white clothes", "fsq", pc))

    tb = [b(-0.3, -0.4, 0, 0.3, -0.37, 0.32, "sky"), b(-0.3, -0.03, 0, 0.3, 0, 0.32, "sky"), b(-0.3, -0.4, 0, -0.27, 0, 0.32, "sky"), b(0.27, -0.4, 0, 0.3, 0, 0.32, "sky"),
          ball(-0.12, -0.2, 0.34, 0.13, "red"), b(0.04, -0.3, 0.24, 0.18, -0.16, 0.42, "yellow"), b(0.1, -0.2, 0.3, 0.24, -0.06, 0.46, "green"),
          poly(disc(0.0, 0.17, 0.09, 5), -0.41, -0.4, "yellow")]
    for i, c in enumerate(("red", "green", "indigo")):
        x = -0.24 + i * 0.17
        tb += [b(x - 0.07, -0.56, 0.035, x + 0.07, -0.46, 0.11, c, 0.015)] + [cyl(x + s * 0.045, y, 0.0, 0.025, 0.05, "woodD") for s in (-1, 1) for y in (-0.56, -0.46)]
    a(("toy_box", "open box 0.60 x 0.40 x 0.32 of toys, a wooden train in front", "fsq", tb))

    mon = pot(0, 0, 0.18, 0.34)
    for k, (x, z, r, y) in enumerate(((-0.3, 0.72, 0.17, 0), (0.28, 0.8, 0.18, -0.05), (0.02, 1.0, 0.2, 0.05), (-0.2, 0.98, 0.14, 0.1), (0.24, 0.55, 0.14, -0.2), (-0.14, 0.55, 0.14, -0.2), (0.12, 0.66, 0.15, 0.15))):
        mon += [poly([(x * 0.1 - 0.008, 0.3), (x * 0.1 + 0.008, 0.3), (x + 0.008, z), (x - 0.008, z)], y, y + 0.01, "green"),
                poly([(x, z - r), (x + r, z - r * 0.3), (x + r * 0.75, z + r * 0.7), (x, z + r * 0.6), (x - r * 0.75, z + r * 0.7), (x - r, z - r * 0.3)], y - 0.01, y, "leaf" if k % 2 else "leafL")]
    a(("plant_monstera", "pot 0.38, to 1.20", "fsq", mon))

    sn = pot(0, 0, 0.14, 0.3, "white")
    for i, (x, h) in enumerate(((-0.09, 0.5), (-0.045, 0.72), (0.0, 0.62), (0.04, 0.8), (0.085, 0.55), (-0.02, 0.45), (0.06, 0.42))):
        sn.append(poly([(x - 0.028, 0.29), (x + 0.028, 0.29), (x + 0.035 + x, 0.29 + h * 0.6), (x * 1.9, 0.29 + h), (x - 0.035 + x, 0.29 + h * 0.6)], -0.06 + 0.02 * i, -0.05 + 0.02 * i, "leaf" if i % 2 else "leafL"))
    a(("plant_snake", "pot 0.28, to 1.10", "fsq", sn))

    hg = [cyl(0, 0, -0.03, 0.02, 0.03, "steel"), cyl(0, 0, -0.62, 0.09, 0.17, "cream", 0.13)]
    hg += [poly([(-0.006, -0.02), (0.006, -0.02), (s * 0.12 + 0.006, -0.46), (s * 0.12 - 0.006, -0.46)], s * 0.02, s * 0.02 + 0.008, "woodD") for s in (-1, 0, 1)]
    for x, l in ((-0.15, 0.42), (-0.07, 0.25), (0.14, 0.5), (0.06, 0.3)):
        hg += [b(x - 0.006, -0.12, -0.46 - l, x + 0.006, -0.11, -0.46, "green")] + [ball(x + 0.02 * (-1) ** i, -0.12, -0.5 - i * 0.07, 0.033, "leafL") for i in range(int(l / 0.07))]
    hg += [ball(x, y, -0.43, 0.07, "leaf") for x, y in ((-0.07, -0.02), (0.07, 0), (0, -0.07), (0.0, 0.07))]
    a(("plant_hang", "hook at z = 0, pot at -0.50, trailing to -1.0", "fsq", hg))

    cl = [poly(disc(0, 0.19, 0.19), -0.045, 0, "wood"), poly(disc(0, 0.19, 0.16), -0.05, -0.045, "white")]
    cl += [poly(disc(0.132 * math.sin(i * math.tau / 12), 0.19 + 0.132 * math.cos(i * math.tau / 12), 0.012 if i % 3 else 0.02, 8), -0.054, -0.05, "indigo") for i in range(12)]
    cl += [poly([(-0.008, 0.19), (0.008, 0.19), (0.075, 0.245), (0.062, 0.258)], -0.058, -0.054, "black"), poly([(-0.005, 0.19), (0.005, 0.19), (-0.07, 0.29), (-0.08, 0.282)], -0.062, -0.058, "black")]
    a(("wall_clock", "0.38 across", "fsq", cl))

    ac = [b(-0.43, -0.22, 0, 0.43, 0, 0.29, "white", 0.05), b(-0.37, -0.223, 0.04, 0.37, -0.215, 0.085, "black"), b(-0.37, -0.235, 0.035, 0.37, -0.22, 0.05, "steel"), b(0.28, -0.225, 0.13, 0.33, -0.22, 0.145, "green")]
    a(("ac_unit", "0.86 x 0.22 x 0.29", "fsq", ac))

    rr = [cyl(0, 0, 0, 0.8, 0.009, "cream"), cyl(0, 0, 0.009, 0.75, 0.003, "coral"), cyl(0, 0, 0.012, 0.52, 0.002, "mustard"), cyl(0, 0, 0.014, 0.28, 0.001, "teal")]
    a(("rug_round", "1.60 across, 1.5 cm", "pq", rr))
    rb = [b(-1.0, -0.7, 0, 1.0, 0.7, 0.009, "cream"), b(-0.93, -0.63, 0.008, 0.93, 0.63, 0.012, "indigo"), b(-0.76, -0.46, 0.012, 0.76, 0.46, 0.0135, "cream")]
    rb += [b(x - 0.1, y - 0.1, 0.0135, x + 0.1, y + 0.1, 0.015, c, 0.09) for x in (-0.5, 0, 0.5) for y, c in ((-0.22, "red"), (0.22, "mustard"))]
    a(("rug_batik", "2.00 x 1.40, 1.5 cm; kawung and diamonds", "pq", rb))

    dt = legs(0.69, -0.39, 0.39, 0.71, "wood", 0.07) + [b(-0.75, -0.45, 0.705, 0.75, 0.45, 0.75, "honey", 0.012), b(-0.65, -0.35, 0.63, 0.65, 0.35, 0.705, "wood"),
          b(-0.62, -0.17, 0.749, 0.62, 0.17, 0.755, "coral"), cyl(-0.18, 0, 0.755, 0.2, 0.05, "rattan"), cyl(-0.18, 0, 0.805, 0.19, 0.08, "rattan", 0.13), cyl(-0.18, 0, 0.885, 0.13, 0.04, "rattan", 0.04), ball(-0.18, 0, 0.94, 0.028, "woodD"),
          cyl(0.34, 0.02, 0.755, 0.065, 0.2, "glass", 0.055), cyl(0.34, 0.02, 0.76, 0.055, 0.12, "sky"), cyl(0.5, -0.06, 0.755, 0.035, 0.09, "yellow", 0.042)]
    a(("dining_table", "1.50 x 0.90, top 0.75 (exact); runner, food dome, jug", "fspq", dt))
    a(("dining_chair", "seat 0.42 x 0.42, top 0.46 (exact); slats 0.155..0.18 behind centre; back 0.93", "fsq", chair("mustard", 0.46, 0.93)))

    sb = legs(0.58, -0.39, -0.06, 0.1) + [b(-0.65, -0.45, 0.1, 0.65, 0, 0.85, "wood", 0.012)]
    sb += [b(x - 0.19, -0.462, 0.66, x + 0.19, -0.45, 0.8, "cream") for x in (-0.42, 0, 0.42)] + [b(x - 0.19, -0.462, 0.15, x + 0.19, -0.45, 0.62, "honey") for x in (-0.42, 0, 0.42)]
    sb += [b(-0.58, -0.34, 0.85, -0.3, -0.08, 1.35, "white", 0.04), b(-0.55, -0.35, 1.02, -0.33, -0.34, 1.22, "coral"), b(-0.08, -0.3, 0.85, 0.24, -0.12, 1.06, "teal", 0.04),
           poly(disc(0.0, 0.95, 0.06), -0.31, -0.3, "cream"), cyl(0.45, -0.22, 0.85, 0.09, 0.08, "white", 0.15), ball(0.4, -0.22, 0.95, 0.055, "red"), ball(0.5, -0.2, 0.95, 0.055, "yellow"), ball(0.45, -0.27, 0.96, 0.05, "green")]
    a(("sideboard", "1.30 x 0.45 x 0.85; rice dispenser, radio, fruit bowl", "fsq", sb))

    kr = [b(-1.45, -0.56, 0, 1.45, 0, 0.1, "black"), b(-1.45, -0.62, 0.1, 1.45, -0.02, 0.84, "mint"), b(-1.45, -0.65, 0.84, 1.45, 0, 0.88, "#e9e2d0", 0.008), b(-1.45, -0.01, 0.88, 1.45, 0, 1.5, "cream")]
    for i in range(6):
        x = -1.45 + i * 2.9 / 6
        kr += [b(x + 0.012, -0.635, 0.12, x + 2.9 / 6 - 0.012, -0.62, 0.82, "mint", 0.006), b(x + 0.12, -0.66, 0.73, x + 0.36, -0.645, 0.75, "steel")]
    for x0, x1 in ((-1.45, -0.5), (-0.5, 0.4), (1.15, 1.45)):
        kr += [b(x0, -0.35, 1.5, x1 - 0.004, 0, 2.15, "cream"), b(x0 + 0.012, -0.365, 1.515, x1 - 0.016, -0.35, 2.135, "mint")]
    kr += [b(0.42, -0.5, 1.55, 1.13, 0, 1.68, "steel"), b(0.62, -0.28, 1.68, 0.93, 0, 2.15, "steel")]
    kr += [b(0.42, -0.58, 0.88, 1.13, -0.1, 0.895, "black"), cyl(0.6, -0.36, 0.895, 0.1, 0.025, "steel"), cyl(0.6, -0.36, 0.92, 0.08, 0.1, "black", 0.19), b(0.6, -0.62, 0.99, 0.64, -0.5, 1.02, "black"),
           cyl(0.96, -0.27, 0.895, 0.11, 0.14, "red"), cyl(0.96, -0.27, 1.035, 0.115, 0.03, "steel")]
    kr += [b(-1.3, -0.55, 0.86, -0.82, -0.15, 0.885, "steel"), b(-1.08, -0.1, 0.88, -1.04, -0.06, 1.13, "steel"), b(-1.08, -0.3, 1.1, -1.04, -0.06, 1.13, "steel"), b(-0.76, -0.45, 0.88, -0.42, -0.12, 0.92, "steel")]
    kr += [cyl(-0.72 + i * 0.07, -0.28, 0.92, 0.075, 0.012, "white") for i in range(1)] + [poly(disc(-0.7 + i * 0.07, 1.0, 0.085), -0.34, -0.2, "white") for i in range(3)]
    kr += [cyl(-0.3 + i * 0.09, -0.09, 0.88, 0.034, 0.11, c) for i, c in enumerate(("red", "yellow", "green"))]
    kr += [b(-0.2, -0.44, 0.88, 0.06, -0.18, 1.1, "white", 0.07), cyl(0.24, -0.3, 0.88, 0.085, 0.19, "coral", 0.065), b(-0.62, -0.675, 0.45, -0.42, -0.655, 0.75, "yellow"), b(1.0, -0.675, 0.42, 1.22, -0.655, 0.75, "coral")]
    a(("kitchen_run", "2.90 x 0.65, worktop 0.88, cupboards 1.50..2.15, fronts @front", "fspq", kr))

    fg = [b(-0.32, -0.64, 0, 0.32, -0.02, 0.05, "black"), b(-0.35, -0.64, 0.04, 0.35, 0, 1.75, "#e8ecee", 0.03), b(-0.345, -0.68, 0.06, 0.345, -0.64, 0.6, "#dfe7e9", 0.015), b(-0.345, -0.68, 0.62, 0.345, -0.64, 1.74, "#dfe7e9", 0.015),
          b(0.27, -0.71, 0.8, 0.3, -0.68, 1.2, "steel"), b(-0.15, -0.71, 0.5, 0.15, -0.68, 0.53, "steel"), b(-0.15, -0.682, 1.14, 0.15, -0.681, 1.36, "#ffffff")]
    fg += [poly(disc(x, z, r, n), -0.695, -0.68, c) for x, z, r, n, c in ((-0.22, 1.58, 0.05, 12, "red"), (0.02, 1.62, 0.045, 5, "yellow"), (0.18, 1.52, 0.045, 4, "green"), (-0.2, 0.96, 0.045, 3, "indigo"), (0.04, 0.9, 0.055, 6, "coral"))]
    a(("fridge", "0.70 x 0.70 x 1.75; magnets; mark art at z 1.25, 0.30 x 0.22 kept free", "fsq", fg))

    bd = [cyl(-0.38, 0, 0, 0.09, 0.07, "teal", 0.16), ball(-0.43, 0, 0.11, 0.055, "red"), ball(-0.34, 0.03, 0.11, 0.055, "yellow"), ball(-0.37, -0.06, 0.11, 0.05, "green"), ball(-0.39, 0, 0.17, 0.05, "coral"),
          cyl(0.05, 0, 0, 0.08, 0.02, "white"), cyl(0.05, 0, 0.02, 0.025, 0.06, "white"), cyl(0.05, 0, 0.08, 0.16, 0.012, "white"), cyl(0.05, 0, 0.092, 0.12, 0.09, "pink"), cyl(0.05, 0, 0.182, 0.125, 0.015, "cream"), ball(0.05, 0, 0.215, 0.022, "red"),
          cyl(0.05, 0, 0.092, 0.145, 0.15, "glass", 0.11), ball(0.05, 0, 0.3, 0.025, "steel"), cyl(0.45, 0, 0, 0.045, 0.12, "sky", 0.055)]
    bd += [b(0.43 + i * 0.022, -0.005, 0.08, 0.437 + i * 0.022, 0.005, 0.24, c) for i, c in enumerate(("red", "yellow", "green"))]
    a(("bar_dress", "1.20 long, origin on the counter", "fsq", bd))

    bs = [cyl(x, y, 0, 0.02, 0.45, "wood") for x in (-0.12, 0.12) for y in (-0.12, 0.12)] + [cyl(0, 0, 0.16, 0.17, 0.02, "steel"), cyl(0, 0, 0.44, 0.17, 0.025, "wood"), cyl(0, 0, 0.465, 0.18, 0.035, "coral")]
    a(("bar_stool", "seat 0.36 across, top 0.50 (exact)", "fsq", bs))

    ws = [b(-0.3, -0.6, 0, 0.3, 0, 0.85, "white", 0.02), poly(disc(0, 0.4, 0.22), -0.63, -0.6, "steel"), poly(disc(0, 0.4, 0.16), -0.64, -0.63, "#33465a"), b(-0.28, -0.612, 0.69, 0.28, -0.6, 0.82, "steel"),
          poly(disc(0.16, 0.755, 0.04), -0.625, -0.612, "white"), cyl(0, -0.3, 0.85, 0.17, 0.2, "rattan", 0.23), ball(-0.08, -0.3, 1.05, 0.1, "pink"), ball(0.08, -0.28, 1.06, 0.11, "sky"), ball(0.0, -0.36, 1.08, 0.09, "yellow")]
    a(("washer", "0.60 x 0.60 x 0.85 front loader, basket of clothes on top", "fsq", ws))

    cr = [b(x - 0.05, -0.34, -0.05, x + 0.05, -0.26, 0, "steel") for x in (-0.55, 0.55)] + [b(x - 0.005, -0.305, -0.36, x + 0.005, -0.295, -0.02, "woodD") for x in (-0.55, 0.55)]
    cr += [b(x - 0.02, -0.6, -0.39, x + 0.02, 0.0, -0.35, "wood") for x in (-0.68, 0.68)] + [b(-0.7, y - 0.012, -0.384, 0.7, y + 0.012, -0.36, "steel") for y in (-0.57, -0.43, -0.3, -0.17, -0.03)]
    cr += [b(x - w / 2, y - 0.02, -0.36 - h, x + w / 2, y + 0.02, -0.355, c, 0.012) for x, y, w, h, c in ((-0.45, -0.43, 0.32, 0.42, "sky"), (-0.05, -0.17, 0.36, 0.54, "plum"), (0.38, -0.43, 0.3, 0.34, "white"), (0.45, -0.17, 0.24, 0.5, "mustard"), (-0.3, -0.03, 0.3, 0.45, "coral"))]
    a(("ceiling_rack", "1.40 x 0.60, hangs from z = 0, clothes to -0.90", "fspq", cr))
    a(("bin_kitchen", "0.34 across, 0.58 high", "fsq", [cyl(0, -0.17, 0, 0.14, 0.52, "teal", 0.165), cyl(0, -0.17, 0.52, 0.172, 0.04, "steel"), ball(0, -0.17, 0.555, 0.03, "steel"), b(-0.05, -0.37, 0.01, 0.05, -0.3, 0.035, "black")]))

    bf = [b(x - 0.035, y - 0.035, 0, x + 0.035, y + 0.035, 0.38, "wood") for x in (-0.95, 0.96) for y in (-0.54, 0.54)]
    bf += [b(-0.94, -0.575, 0.24, 1.0, -0.53, 0.375, "honey", 0.01), b(-0.94, 0.53, 0.24, 1.0, 0.575, 0.375, "honey", 0.01), b(0.955, -0.575, 0.2, 1.0, 0.575, 0.5, "honey", 0.015)]
    bf += [b(-0.9 + i * 0.155, -0.53, 0.355, -0.8 + i * 0.155, 0.53, 0.38, "cream") for i in range(12)]
    for x in (-0.45, 0.47):
        bf += [b(x - 0.43, -0.56, 0.04, x + 0.43, -0.52, 0.22, "sky", 0.012), ball(x, -0.572, 0.13, 0.022, "gold")]
    bf += [poly([(0, 0), (0, 0.001), (0, 0)], 0, 0, "wood")]
    head = [("p", ([(-1.0, -0.575), (-0.94, -0.575), (-0.94, 0.575), (-1.0, 0.575)], 0, 0), P["white"])]
    a(("bed_frame", "2.00 x 1.15, slat top 0.38, cloud headboard to 1.05 at -x, drawers; no bedding", "fspq", bf[:-1] + [("h", None, P["white"])]))

    wd = [b(-1.0, -0.56, 0, 1.0, 0, 2.1, "cream", 0.015)]
    for i, c in enumerate(("sky", "yellow", "mint", "coral")):
        x = -0.98 + i * 0.49
        wd += [b(x + 0.006, -0.6, 0.12, x + 0.484, -0.56, 2.04, c, 0.012), ball(x + (0.43 if i % 2 == 0 else 0.06), -0.61, 1.05, 0.025, "steel")]
    wd += [poly(disc(x, z, r, n), -0.605, -0.6, c) for x, z, r, n, c in ((-0.75, 1.6, 0.09, 5, "yellow"), (-0.2, 1.35, 0.08, 3, "coral"), (0.3, 1.7, 0.09, 8, "white"), (0.72, 1.45, 0.08, 6, "indigo"))]
    wd += [b(-0.6, -0.48, 2.1, 0.0, -0.08, 2.34, "honey", 0.012), b(-0.32, -0.485, 2.1, -0.28, -0.075, 2.342, "red")]
    a(("wardrobe_kid", "2.00 x 0.60 x 2.10, coloured doors, stickers, a box on top", "fsq", wd))

    dk = [b(x - 0.03, y - 0.03, 0, x + 0.03, y + 0.03, 0.715, "white") for x in (-0.61, 0.61) for y in (-0.56, -0.04)]
    dk += [b(-0.65, -0.6, 0.715, 0.65, 0, 0.745, "honey", 0.008), b(0.22, -0.57, 0.45, 0.6, -0.03, 0.715, "mint"), b(0.25, -0.585, 0.6, 0.57, -0.57, 0.69, "white")]
    dk += [cyl(-0.5, -0.14, 0.745, 0.075, 0.025, "coral"), b(-0.51, -0.15, 0.77, -0.49, -0.13, 1.07, "coral"), cyl(-0.38, -0.2, 1.03, 0.085, 0.09, "coral", 0.035),
           b(-0.26, -0.2, 0.745, -0.0, -0.04, 0.78, "indigo"), b(-0.24, -0.2, 0.78, -0.02, -0.04, 0.81, "red"), cyl(0.13, -0.12, 0.745, 0.045, 0.1, "yellow"),
           cyl(0.45, -0.16, 0.745, 0.065, 0.02, "woodD"), cyl(0.45, -0.16, 0.765, 0.01, 0.06, "woodD"), ball(0.45, -0.16, 0.92, 0.11, "sky"), b(-0.24, -0.52, 0.745, 0.14, -0.27, 0.752, "white")]
    dk += [b(0.11 + i * 0.018, -0.125, 0.81, 0.122 + i * 0.018, -0.113, 0.93, c) for i, c in enumerate(("red", "green", "indigo"))]
    a(("desk_kid", "1.30 x 0.60, top 0.745; lamp, books, pencils, globe, drawing pad (mark pad)", "fspq", dk))
    a(("desk_chair", "seat 0.42 wide, top 0.46 (exact)", "fsq", chair("coral", 0.46, 0.86, frame="white", rail="sky")))

    bk = [b(x - 0.015, -0.3, 0, x + 0.015, 0, 1.5, "honey") for x in (-0.435, 0.435)] + [b(-0.45, -0.012, 0, 0.45, 0, 1.5, "mint")]
    bk += [b(-0.42, -0.295, z, 0.42, -0.012, z + 0.028, "honey") for z in (0.05, 0.41, 0.77, 1.13, 1.472)]
    for k, z in enumerate((0.078, 0.438, 0.798)):
        x = -0.4
        for i in range(9 if k != 1 else 6):
            bw, bh = 0.035 + 0.012 * ((i + k) % 3), 0.22 + 0.025 * ((i * 2 + k) % 4)
            bk.append(b(x, -0.25, z, x + bw, -0.04, z + bh, ("red", "indigo", "mustard", "green", "plum", "teal", "coral")[(i * 3 + k) % 7], 0.005))
            x += bw + 0.004
    bk += [b(-0.3, -0.21, 1.21, -0.14, -0.1, 1.37, "steel", 0.015), b(-0.27, -0.2, 1.37, -0.17, -0.11, 1.45, "steel", 0.015), b(-0.28, -0.19, 1.158, -0.24, -0.12, 1.21, "red"), b(-0.2, -0.19, 1.158, -0.16, -0.12, 1.21, "red")]
    bk += [b(0.02, -0.24, 1.185, 0.36, -0.12, 1.32, "red", 0.025), b(0.04, -0.243, 1.24, 0.34, -0.24, 1.3, "sky")] + [poly(disc(x, 1.185, 0.028, 10), -0.25, -0.23, "black") for x in (0.08, 0.3)]
    a(("book_shelf", "0.90 x 0.30 x 1.50; books, a robot, a model bus", "fsq", bk))

    cres = [(0.45 * math.cos(math.radians(t)), 0.42 + 0.42 * math.sin(math.radians(t))) for t in range(200, 341, 20)] + [(0.3 * math.cos(math.radians(t)), 0.46 + 0.22 * math.sin(math.radians(t))) for t in range(340, 199, -20)]
    wing = [(0, 0.95), (0.22, 0.88), (0.43, 0.7), (0.36, 0.55), (0.12, 0.52), (0.04, 0.35), (-0.04, 0.35), (-0.12, 0.52), (-0.36, 0.55), (-0.43, 0.7), (-0.22, 0.88)]
    ku = [poly(cres, -0.015, -0.008, "indigo"), poly(wing, -0.022, -0.015, "red"), poly(disc(0, 0.68, 0.13), -0.026, -0.022, "yellow"), poly(disc(0, 0.68, 0.07, 6), -0.03, -0.026, "green"),
          poly([(-0.02, 0.1), (0.02, 0.1), (0.02, 1.0), (-0.02, 1.0)], -0.034, -0.03, "woodD"), poly([(0, 1.12), (0.07, 1.0), (0, 0.96), (-0.07, 1.0)], -0.03, -0.015, "mustard")]
    a(("kite_wall", "wau bulan, 0.90 wide, 1.10 high", "fq", ku))

    space = ("#1f2a5a", [("coral", disc(-0.22, 0.18, 0.13, 12)), ("sky", disc(0.28, -0.2, 0.09, 10)), ("white", [(-0.02, -0.32), (0.08, -0.1), (0.08, 0.14), (0.02, 0.3), (-0.04, 0.14), (-0.04, -0.1)]), ("yellow", disc(0.25, 0.25, 0.035, 5)), ("yellow", disc(-0.3, -0.25, 0.03, 5))])
    anim = ("sky", [("green", [(-0.45, -0.42), (0.45, -0.42), (0.45, -0.18), (0, -0.1), (-0.45, -0.2)]), ("mustard", disc(-0.2, -0.04, 0.17, 12)), ("coral", disc(-0.2, 0.2, 0.11, 10)), ("plum", disc(0.2, -0.08, 0.14, 10)), ("plum", disc(0.3, 0.09, 0.08, 10)), ("yellow", disc(0.28, 0.3, 0.07, 10))])
    a(("poster_space", "0.60 x 0.45 framed", "fq", framed(0, 0.225, 0.6, 0.45, space)))
    a(("poster_animals", "0.60 x 0.45 framed", "fq", framed(0, 0.225, 0.6, 0.45, anim)))

    bu = []
    for i in range(10):
        x = -1.08 + i * 0.24
        z = 0.2 + 0.12 * (x / 1.2) ** 2
        bu.append(poly([(x - 0.09, z), (x + 0.09, z), (x, z - 0.2)], -0.02, -0.012, ("red", "yellow", "teal", "coral", "indigo")[i % 5]))
    bu += [poly([(x0, z0), (x1, z1), (x1, z1 + 0.012), (x0, z0 + 0.012)], -0.03, -0.015, "woodD") for x0, z0, x1, z1 in ((-1.2, 0.32, -0.6, 0.23), (-0.6, 0.23, 0, 0.2), (0, 0.2, 0.6, 0.23), (0.6, 0.23, 1.2, 0.32))]
    a(("bunting", "2.40 long on two nails, back at y = 0", "fq", bu))

    a(("football", "0.22 across", "fq", [ball(0, 0, 0.11, 0.11, "white"), poly(disc(0, 0.12, 0.04, 5), -0.115, -0.108, "black")]))
    bag = [b(-0.16, -0.19, 0, 0.16, -0.03, 0.38, "indigo", 0.07), b(-0.12, -0.235, 0.03, 0.12, -0.18, 0.2, "coral", 0.035), b(-0.05, -0.12, 0.38, 0.05, -0.09, 0.42, "coral"), ball(0.13, -0.24, 0.15, 0.025, "yellow")]
    bag += [b(x - 0.022, -0.035, 0.04, x + 0.022, 0.0, 0.33, "coral", 0.012) for x in (-0.09, 0.09)]
    a(("school_bag", "0.32 x 0.22 x 0.42", "fsq", bag))
    a(("night_lamp", "moon lamp, 0.24 across on a wooden foot; lamp", "fsq", [cyl(0, -0.12, 0, 0.09, 0.035, "wood", 0.07), ball(0, -0.12, 0.155, 0.12, "#fff1bf"), poly(disc(-0.04, 0.19, 0.03, 10), -0.243, -0.235, "#f0d890")]))
    star = lambda r0, r1: [(r * math.cos(math.radians(90 + i * 36)), r * math.sin(math.radians(90 + i * 36))) for i in range(10) for r in [r0 if i % 2 == 0 else r1]]  # noqa: E731
    a(("rug_star", "1.40 across, 1.5 cm", "p", [("z", (star(0.72, 0.4), 0, 0.009), P["indigo"]), ("z", (star(0.62, 0.345), 0.009, 0.012), P["yellow"]), ("z", (star(0.3, 0.17), 0.012, 0.015), P["coral"])]))

    bt = [b(-0.45, -0.16, 0.78, 0.45, 0, 0.81, "honey", 0.006)] + [b(x - 0.015, -0.12, 0.7, x + 0.015, 0, 0.78, "steel") for x in (-0.38, 0.38)]
    bt += [cyl(x, -0.08, 0.81, r, h, c) for x, r, h, c in ((-0.34, 0.045, 0.2, "teal"), (-0.22, 0.038, 0.15, "coral"), (-0.11, 0.035, 0.17, "white"), (0.12, 0.04, 0.09, "yellow"), (0.26, 0.04, 0.09, "pink"))]
    bt += [b(x - 0.007, -0.09, 0.88, x + 0.007, -0.075, 1.02, c) for x, c in ((0.11, "red"), (0.14, "indigo"), (0.27, "green"))]
    bt += [b(-0.42, -0.085, 0.53, 0.42, -0.065, 0.55, "steel"), b(-0.36, -0.11, 0.0, -0.06, -0.04, 0.555, "sky", 0.015), b(0.06, -0.11, 0.1, 0.36, -0.04, 0.555, "pink", 0.015)]
    a(("bath_dress", "0.90 wide: shelf, bottles, cups and brushes, two towels on a rail", "fsq", bt))
    a(("wash_pail", "pail 0.34 across with a dipper", "fsq", [cyl(0, 0, 0, 0.13, 0.28, "sky", 0.165), cyl(0, 0, 0.245, 0.15, 0.01, "#a9d8ee"), cyl(0.12, -0.04, 0.28, 0.06, 0.08, "coral", 0.075), b(0.17, -0.06, 0.35, 0.3, -0.02, 0.37, "coral")]))
    return out


def shade(c, k):
    v = [int(c[i:i + 2], 16) for i in (1, 3, 5)]
    return tuple(max(0, min(255, int(x * k))) for x in v)


def cloud():
    """The bed's headboard outline in (y, z): three humps."""
    pts = [(-0.575, 0.2), (0.575, 0.2), (0.575, 0.66)]
    for cy, cz, r, a0, a1 in ((0.34, 0.68, 0.235, -5, 110), (0.0, 0.76, 0.29, 30, 150), (-0.34, 0.68, 0.235, 70, 185)):
        pts += [(cy + r * math.cos(math.radians(a0 + (a1 - a0) * i / 8)), cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / 8))) for i in range(9)]
    return pts + [(-0.575, 0.66)]


def faces(prim):
    """The primitive as 3D faces (points, colour) for any view."""
    kind, g, c = prim[0], prim[1], prim[2]
    out = []

    def prism(lo, hi):
        n = len(lo)
        out.append((lo, c))
        out.append((hi, c))
        out.extend(([lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]], c) for i in range(n))

    if kind == "b":
        x0, y0, z0, x1, y1, z1 = g
        r = min(prim[3], (x1 - x0) / 2.2, (z1 - z0) / 2.2)
        if r > 0.004:
            o = []
            for cx, cz, a in ((x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180), (x1 - r, z0 + r, 270)):
                o += [(cx + r * math.cos(math.radians(a + 30 * i)), cz + r * math.sin(math.radians(a + 30 * i))) for i in range(4)]
        else:
            o = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
        prism([(x, y0, z) for x, z in o], [(x, y1, z) for x, z in o])
    elif kind == "c":
        x, y, z0, r, h, r2 = g
        n = 16
        ring = lambda rr, z: [(x + rr * math.cos(math.tau * i / n), y + rr * math.sin(math.tau * i / n), z) for i in range(n)]  # noqa: E731
        prism(ring(r, z0), ring(r2, z0 + h))
    elif kind == "s":
        x, y, z, r = g
        n = 12
        rings = [[(x + r * math.sin(a) * math.cos(math.tau * i / n), y + r * math.sin(a) * math.sin(math.tau * i / n), z - r * math.cos(a)) for i in range(n)] for a in [math.pi * k / 6 for k in range(7)]]
        for p, q in zip(rings, rings[1:]):
            out.extend(([p[i], p[(i + 1) % n], q[(i + 1) % n], q[i]], c) for i in range(n))
    elif kind == "p":
        pts, y0, y1 = g
        prism([(x, y0, z) for x, z in pts], [(x, y1, z) for x, z in pts])
    elif kind == "z":
        pts, z0, z1 = g
        prism([(x, y, z0) for x, y in pts], [(x, y, z1) for x, y in pts])
    elif kind == "h":
        o = cloud()
        prism([(-1.0, y, z) for y, z in o], [(-0.94, y, z) for y, z in o])
    return out


def project(p, view):
    """(right, up, depth): the bigger the depth the nearer the eye."""
    x, y, z = p
    if view == "f":
        return x, z, -y
    if view == "s":
        return y, z, x
    if view == "p":
        return x, y, z
    az, el = math.radians(35), math.radians(26)
    u = x * math.cos(az) + y * math.sin(az)
    d = x * math.sin(az) - y * math.cos(az)  # towards the eye
    return u, z * math.cos(el) - d * math.sin(el), d * math.cos(el) + z * math.sin(el)


def view_of(prims, view):
    fs = []
    for k, pr in enumerate(prims):
        for pts, c in faces(pr):
            q = [project(p, view) for p in pts]
            a, b_, d = [[pts[1][i] - pts[0][i] for i in range(3)], [pts[2][i] - pts[0][i] for i in range(3)], None]
            n = (a[1] * b_[2] - a[2] * b_[1], a[2] * b_[0] - a[0] * b_[2], a[0] * b_[1] - a[1] * b_[0])
            ln = math.sqrt(sum(v * v for v in n)) or 1
            lit = 0.86 + 0.14 * abs(n[2]) / ln + 0.06 * abs(n[0]) / ln
            fs.append((sum(p[2] for p in q) / len(q), k, [(p[0], p[1]) for p in q], shade(c, lit if view == "q" else 1.0)))
    fs.sort(key=lambda f: (f[0], f[1]))
    return fs


def font(n, bold=False):
    return ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/DejaVuSans{'-Bold' if bold else ''}.ttf", n)


def main():
    blocks = []
    for name, size, views, prims in pieces():
        cells = []
        for v in views:
            fs = view_of(prims, v)
            xs, ys = [p[0] for f in fs for p in f[2]], [p[1] for f in fs for p in f[2]]
            cells.append((v, fs, min(xs), max(xs), min(ys), max(ys)))
        w = sum((c[3] - c[2]) * S + 34 for c in cells)
        h = max((c[5] - c[4]) * S for c in cells)
        tw = max(font(14, True).getlength(name), font(12).getlength(size))
        blocks.append((name, size, cells, max(w, tw + 20), h + 78))
    x, y, row, placed = 20, 80, 0, []
    for bl in blocks:
        if x + bl[3] > W - 20:
            x, y, row = 20, y + row + 12, 0
        placed.append((x, y, bl))
        x, row = x + bl[3] + 22, max(row, bl[4])
    height = int(y + row + 160)
    im = Image.new("RGB", (W, height), PAPER)
    d = ImageDraw.Draw(im)
    d.text((20, 14), "The family's flat: furniture (home_set.py), PLAY-037 modelling reference", fill=INK, font=font(28, True))
    d.text((20, 52), f"One scale: {S} px = 1 m. Front, side, plan (where it matters), three quarters. Front = -y, the wall is y = 0. No brands, no letters.", fill=INK, font=font(16))
    for x, y, (name, size, cells, bw, bh) in placed:
        d.line((x, y, x + bw, y), fill=GREY)
        d.text((x, y + 4), name, fill=INK, font=font(14, True))
        d.text((x, y + 23), size, fill=GREY, font=font(12))
        base = y + bh - 24
        cx = x
        for v, fs, x0, x1, y0, y1 in cells:
            for _, _, q, c in fs:
                d.polygon([(cx + (px - x0) * S, base - (py - y0) * S) for px, py in q], fill=c, outline=shade("#%02x%02x%02x" % c, 0.72))
            label = dict(f="front", s="side", p="plan", q="3/4")[v]
            d.text((cx, base + 6), "%s %.2f x %.2f" % (label, x1 - x0, y1 - y0) if v != "q" else label, fill=GREY, font=font(11))
            cx += (x1 - x0) * S + 34
    y = height - 120
    d.text((20, y), "Palette", fill=INK, font=font(18, True))
    for i, (k, c) in enumerate(P.items()):
        px, py = 20 + (i % 15) * 156, y + 30 + (i // 15) * 40
        d.rectangle((px, py, px + 30, py + 30), fill=c, outline=INK)
        d.text((px + 38, py + 2), k, fill=INK, font=font(12, True))
        d.text((px + 38, py + 17), c, fill=GREY, font=font(11))
    im.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), "home.png"), optimize=True)
    print(im.size)


if __name__ == "__main__":
    main()
