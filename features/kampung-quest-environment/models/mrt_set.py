"""MRT station assets, from photos of Singapore stations (reference/reference.md): fare gates, ticket machines, the
passenger service booth, platform doors, seats, displays, the route map stand, lift, planters."""
import math

from envkit import arc, model, rrect

STEEL, DARK, INK = "metal:b9bec3", "dark:23282d", "plastic:15181b"
GREEN, RED, AMBER = "lamp:39d98a", "lamp:ff5a4a", "lamp:ffb03a"


def pod(m, x, flap=1, wide=0.30, closed=True):
    """One gate pod: a long steel body with round ends, a black top deck, a slanted reader, flaps and lamps."""
    w = wide / 2
    out = [(x - w, -0.72), (x - w + 0.05, -0.83), (x, -0.88), (x + w - 0.05, -0.83), (x + w, -0.72),
           (x + w, 0.72), (x + w - 0.05, 0.83), (x, 0.88), (x - w + 0.05, 0.83), (x - w, 0.72)]
    small = [(x + (px - x) * 0.86, py * 0.975) for px, py in out]
    m.prism("plastic:2b3035", small, 0, 0.09, plane="xy")
    m.prism(STEEL, out, 0.09, 0.88, plane="xy", b=0.012, seg=2)
    m.prism(INK, [(x + (px - x) * 0.97, py * 0.99) for px, py in out], 0.88, 0.935, plane="xy", b=0.012)
    for s in (-1, 1):
        # the raised end console: a slanted glass reader and the lit arrow or cross facing the queue
        with m.at(x, s * 0.55, 0.935, rz=0 if s < 0 else 180):
            m.prism(STEEL, [(-0.21, 0), (0.24, 0), (0.24, 0.035), (0.16, 0.115), (-0.17, 0.05)], -w * 0.94, w * 0.94, plane="yz", b=0.008)
            m.quad("artLit:tap_pad", (-w * 0.72, -0.135, 0.0655), (w * 0.72, -0.135, 0.0655), (w * 0.72, 0.14, 0.119), (-w * 0.72, 0.14, 0.119))
            m.quad("artLit:gate_go" if s < 0 else "artLit:gate_stop",
                   (-0.075, -0.338, -0.36), (0.075, -0.338, -0.36), (0.075, -0.338, -0.21), (-0.075, -0.338, -0.21))
        with m.fine():
            for h in (0.30, 0.62):
                m.box("dark:6d7277", x - w - 0.002, s * 0.42 - 0.22, h - 0.003, x + w + 0.002, s * 0.42 + 0.22, h + 0.003)
    m.box("plastic:e8892f", x - w - 0.004, -0.055, 0.12, x + w + 0.004, 0.055, 0.86, b=0.004)
    if closed and flap:
        for s in ((-1, 1) if flap == 2 else (flap,)):
            paddle(m, x + s * w, s)


def paddle(m, x, s, reach=0.42):
    """A red retracting flap: a quarter-round panel reaching into the aisle."""
    pts = [(0, 0.22), (0, 0.80)] + arc(0, 0.38, 0.42, 90, 0, 6)[1:] + [(0.40, 0.22)]
    pts = [(p * reach / 0.42, z) for p, z in pts]
    with m.at(x, 0, 0, sx=s):
        m.prism("plastic:c9352b", pts, -0.016, 0.016, b=0.006)


@model("mrt_gate", ao=0.5)
def gate(m):
    """One pod of the gate row, a flap on each side (the game sets eight of them 1.4 m apart)."""
    pod(m, 0, flap=2)


@model("mrt_gate_end", ao=0.5)
def gate_end(m):
    """The first or last pod of a row: a flap on its right side only (the game mirrors it)."""
    pod(m, 0, flap=1)


@model("mrt_gate_wing", ao=0.5)
def gate_wing(m):
    """One metre of the glass barrier between the last pod and the wall (the game stretches it)."""
    glass_wing(m, -0.5, 0.5)


def glass_wing(m, a, b):
    """The glass and steel barrier between the last pod and the wall."""
    lo, hi = min(a, b), max(a, b)
    m.box(STEEL, lo, -0.03, 0.02, hi, 0.03, 0.10)
    m.box("glass:bcd3dc", lo, -0.006, 0.10, hi, 0.006, 1.05)
    m.sweep(STEEL, [(lo, 0, 1.07), (hi, 0, 1.07)], 0.025, 8)
    for i in range(2):
        m.box(STEEL, lo + (hi - lo) * i - 0.02, -0.025, 0, lo + (hi - lo) * i + 0.02, 0.025, 1.07)


@model("mrt_gate_wide", ao=0.5)
def gate_wide(m):
    """The wide accessible aisle: two pods 1.7 m apart with their flaps folded away, and the floor symbol."""
    pod(m, -0.85, closed=False)
    pod(m, 0.85, closed=False)
    m.quad("art:access", (-0.45, -1.75, 0.006), (0.45, -1.75, 0.006), (0.45, -0.95, 0.006), (-0.45, -0.95, 0.006))


@model("mrt_ticket", ao=0.6)
def ticket(m):
    """The top-up and ticket machine: a brushed steel cabinet with a tilted screen, teal panel and coin tray."""
    m.box("dark:2b3035", -0.46, -0.30, 0, 0.46, 0.30, 0.10)
    m.prism(STEEL, [(-0.34, 0.10), (0.34, 0.10), (0.34, 2.02), (-0.20, 2.02), (-0.20, 1.72), (-0.34, 0.92)], -0.48, 0.48, plane="yz", b=0.012, seg=2)
    face = lambda z: -0.20 - 0.14 * (1.72 - z) / 0.80 - 0.004  # noqa: E731  the slanted face
    m.quad("artLit:ticket_ui", (-0.33, face(1.03), 1.03), (0.33, face(1.03), 1.03), (0.33, face(1.42), 1.42), (-0.33, face(1.42), 1.42))
    for a, b in (((-0.36, 1.00), (0.36, 1.025)), ((-0.36, 1.425), (0.36, 1.45))):
        z0, z1 = a[1], b[1]
        m.quad(DARK, (a[0], face(z0) - 0.003, z0), (b[0], face(z0) - 0.003, z0), (b[0], face(z1) - 0.003, z1), (a[0], face(z1) - 0.003, z1))
    m.quad("plastic:1f6f7c", (-0.40, face(1.47), 1.47), (0.40, face(1.47), 1.47), (0.40, face(1.69), 1.69), (-0.40, face(1.69), 1.69))
    with m.fine():
        for x, w, z in ((-0.27, 0.07, 1.58), (-0.06, 0.05, 1.58), (0.22, 0.09, 1.58)):
            m.cbox(INK, x, face(z) - 0.006, z, w * 2, 0.02, 0.09, b=0.004, rx=-10)
        m.cyl("metal:8a9096", 0.09, face(1.58) - 0.03, 1.58, 0.025, 0.03, seg=12, axis="y")
    m.box("artLit:ticket_top=ffffff", -0.44, -0.205, 1.78, 0.44, -0.2, 1.96)
    m.card("artLit:ticket_top", 0, -0.208, 1.87, 0.86, 0.17)
    m.box(INK, -0.30, -0.375, 0.62, 0.02, -0.33, 0.80, b=0.01)
    m.box("metal:8a9096", -0.27, -0.382, 0.645, -0.01, -0.36, 0.70, b=0.006)
    m.box(INK, 0.12, -0.36, 0.66, 0.34, -0.335, 0.70, b=0.004)
    m.box("plastic:1f6f7c", -0.46, -0.348, 0.52, 0.46, -0.338, 0.86, b=0.003)


@model("mrt_kiosk", ao=0.6)
def kiosk(m):
    """The newer teal self-service kiosk on a steel drum."""
    m.cyl("metal:a7adb2", 0, 0, 0, 0.24, 0.92, seg=24, b=0.012)
    out = [(x, z) for x, z in rrect(-0.31, 0.90, 0.31, 1.86, 0.16, 5)]
    m.prism("plastic:19a3b4", out, -0.13, 0.13, b=0.03, seg=2)
    m.prism("plastic:f1f3f4", rrect(-0.255, 0.96, 0.255, 1.80, 0.11, 4), -0.139, -0.12)
    m.card("artLit:kiosk_ui", 0, -0.1405, 1.53, 0.42, 0.42)
    m.cbox(INK, 0, -0.16, 1.17, 0.38, 0.06, 0.16, b=0.012, rx=-28)
    m.card("artLit:tap_pad", 0, -0.202, 1.175, 0.24, 0.12)


@model("mrt_booth", ao=1.2)
def booth(m):
    """The passenger service booth: 3.0 m wide, 2.6 m deep, glass over a teal and steel counter, a lit sign."""
    w, d, h = 1.5, 1.35, 2.62
    m.box("dark:2b3035", -w, -d, 0, w, d, 0.10)
    m.box("plastic:eef0ef", -w, -d, 0.10, w, d, 0.98, b=0.01)
    m.box("plastic:1b6d78", -w - 0.006, -d - 0.006, 0.78, w + 0.006, d + 0.006, 0.90)
    m.box("metal:c3c8cc", -w - 0.09, -d - 0.16, 0.98, w + 0.09, d + 0.05, 1.03, b=0.012)
    for x in (-w + 0.03, 0, w - 0.03):
        m.box("metal:8a9096", x - 0.025, -d, 1.03, x + 0.025, -d + 0.05, h)
    for x in (-w, w - 0.05):
        for y in (-d, d - 0.05):
            m.box("metal:8a9096", x, y, 1.03, x + 0.05, y + 0.05, h)
    m.box("glass:cfe3ea", -w + 0.03, -d + 0.02, 1.22, w - 0.03, -d + 0.03, h)
    for x in (-w + 0.02, w - 0.03):
        m.box("glass:cfe3ea", x, -d + 0.03, 1.03, x + 0.01, d - 0.03, h)
    m.box("plastic:dfe3e4", -w, d - 0.02, 0.98, w, d, h)
    m.box("plastic:f4f5f4", -w - 0.12, -d - 0.12, h, w + 0.12, d + 0.02, h + 0.12, b=0.02)
    m.box("plastic:23282d", -w - 0.02, -d - 0.05, h + 0.12, w + 0.02, -d + 0.03, h + 0.52, b=0.01)
    m.card("artLit:service", 0, -d - 0.054, h + 0.32, 2.9, 0.36)
    # inside: a desk, a chair back, two screens, a lamp
    m.box("wood:9a7a55", -w + 0.1, -d + 0.1, 0.98, w - 0.1, -d + 0.6, 1.0)
    for x in (-0.7, 0.65):
        with m.at(x, -d + 0.38, 1.0, rz=8):
            m.box(INK, -0.24, 0, 0.10, 0.24, 0.03, 0.42, b=0.008)
            m.box("metal:8a9096", -0.03, 0.01, 0, 0.03, 0.05, 0.12)
            m.box("metal:8a9096", -0.12, -0.05, 0, 0.12, 0.09, 0.012)
    m.box("lamp:ffffff", -w + 0.3, -0.2, h - 0.03, w - 0.3, 0.0, h - 0.005)
    with m.fine():
        for i in range(5):
            m.box(["paint:e8c74a", "paint:d9584a", "paint:4a8fd0", "paint:58b27a", "paint:f1efe8"][i], 1.05 + i * 0.065, -d + 0.14, 1.0, 1.105 + i * 0.065, -d + 0.34, 1.24)
        m.box("art:leaflet=ffffff", -1.35, -d - 0.13, 1.03, -1.13, -d - 0.03, 1.24)


@model("mrt_psd", ao=0.7)
def psd(m):
    """One half-height platform screen panel, 1 m wide and 1.45 m high (the game stretches it between doors)."""
    m.box("plastic:e6e9eb", -0.5, -0.055, 0, 0.5, 0.055, 0.46, b=0.006)
    m.box("metal:9aa0a6", -0.5, -0.06, 0, 0.5, 0.06, 0.09)
    m.box("marking:f2c230", -0.5, -0.062, 0.09, 0.5, 0.062, 0.12)
    m.box("glass:c3d9e2", -0.5, -0.012, 0.46, 0.5, 0.012, 1.36)
    m.box("metal:8f959b", -0.5, -0.05, 1.36, 0.5, 0.05, 1.45, b=0.01)
    m.box("marking:e34b3f", -0.5, -0.0135, 0.95, 0.5, 0.0135, 0.985)


@model("mrt_psd_post", ao=0.7)
def psd_post(m):
    """The post beside a door opening: a white cabinet with a lamp and a warning label."""
    m.box("plastic:f1f3f4", -0.075, -0.10, 0, 0.075, 0.10, 1.47, b=0.015, seg=2)
    m.box("metal:9aa0a6", -0.08, -0.105, 0, 0.08, 0.105, 0.09)
    m.box(GREEN, -0.03, -0.103, 1.33, 0.03, 0.103, 1.38)
    m.card("art:door_label", 0, -0.102, 1.02, 0.12, 0.18)


@model("mrt_seat", ao=0.7)
def seat(m):
    """A platform bench: four shaped seats on a steel beam, 2.0 m long."""
    m.sweep("metal:8f959b", [(-1.0, 0, 0.36), (1.0, 0, 0.36)], prof=[(-0.05, -0.03), (0.05, -0.03), (0.05, 0.03), (-0.05, 0.03)])
    for x in (-0.72, 0.72):
        m.box("metal:8f959b", x - 0.03, -0.03, 0.02, x + 0.03, 0.03, 0.34)
        m.box("metal:8f959b", x - 0.05, -0.20, 0, x + 0.05, 0.20, 0.02)
    prof = [(-0.23, 0.42), (-0.20, 0.44), (-0.05, 0.415), (0.10, 0.42), (0.155, 0.46), (0.195, 0.60), (0.235, 0.81),
            (0.258, 0.805), (0.22, 0.60), (0.18, 0.44), (0.11, 0.395), (-0.05, 0.39), (-0.20, 0.412)]
    for i in range(4):
        x = -0.75 + i * 0.5
        m.prism("plastic:@seat=2f7f8c", prof, x - 0.225, x + 0.225, plane="yz", b=0.006)
        m.box("metal:8f959b", x - 0.04, -0.08, 0.38, x + 0.04, 0.08, 0.41)


@model("mrt_lean", ao=0.7)
def lean(m):
    """The angled steel lean bar by the lift."""
    for x in (-0.6, 0.6):
        m.sweep("metal:8f959b", [(x, 0.12, 0), (x, 0.12, 0.62), (x, 0.0, 0.80)], 0.025, 8, up=(1, 0, 0))
    m.cbox("plastic:@seat=2f7f8c", 0, -0.02, 0.82, 1.4, 0.22, 0.05, b=0.02, seg=2, rx=-28)


@model("mrt_display", ground=False, ao=0.4)
def display(m):
    """The hanging next-train display, readable from both ends of the platform; hangs from z = 0 down to -0.95."""
    for y in (-0.62, 0.62):
        m.cyl("metal:8f959b", 0, y, -0.47, 0.018, 0.47, seg=8)
    m.box("plastic:1b1f23", -0.07, -0.85, -0.95, 0.07, 0.85, -0.47, b=0.02, seg=2)
    for s in (-1, 1):
        a, b = (0.85, -0.85) if s < 0 else (-0.85, 0.85)
        x = s * 0.0725
        m.quad("artLit:next_train", (x, a * 0.96, -0.93), (x, b * 0.96, -0.93), (x, b * 0.96, -0.49), (x, a * 0.96, -0.49))


@model("mrt_nameboard", ao=0.4)
def nameboard(m):
    """A free-standing platform name board (its face is the game's station sign, drawn over the panel)."""
    for x in (-1.05, 1.05):
        m.cyl("metal:8f959b", x, 0, 0, 0.03, 2.25, seg=10)
    m.box("plastic:23282d", -1.12, -0.035, 1.45, 1.12, 0.035, 2.2, b=0.012)
    m.card("artLit:@name", 0, -0.0365, 1.825, 2.16, 0.68)
    with m.at(rz=180):
        m.card("artLit:@name", 0, -0.0365, 1.825, 2.16, 0.68)


@model("mrt_totem", ao=0.5)
def totem(m):
    """The tall lit station pillar at the entrance: a slim wedge with a generic train mark."""
    m.box("concrete:b9b4aa", -0.55, -0.30, 0, 0.55, 0.30, 0.10, b=0.01)
    m.prism("plastic:f4f5f3", [(-0.42, 0.1), (0.42, 0.1), (0.42, 3.35), (0.30, 3.5), (-0.30, 3.5), (-0.42, 3.35)], -0.14, 0.14, b=0.02, seg=2)
    for s in (0, 180):
        with m.at(rz=s):
            m.card("artLit:totem", 0, -0.1415, 2.55, 0.72, 1.56)
            m.card("art:route_map", 0, -0.1415, 1.18, 0.62, 0.78)
    m.box("plastic:2b3035", -0.425, -0.145, 0.1, 0.425, 0.145, 0.34)


@model("mrt_mapstand", ao=0.4)
def mapstand(m):
    """A wall case with the line map and the street map."""
    m.box("metal:9aa0a6", -1.55, -0.05, 0.85, 1.55, 0.0, 2.15, b=0.012)
    m.card("art:route_map", -0.76, -0.052, 1.5, 1.44, 1.2)
    m.card("art:area_map", 0.76, -0.052, 1.5, 1.44, 1.2)


@model("mrt_planter", ao=0.6)
def planter(m):
    """The low brown granite planter with ferns that stands along concourses."""
    m.box("terrazzo:7a4a3a", -1.6, -0.38, 0, 1.6, 0.38, 0.52, b=0.02)
    m.box("terrazzo:5d372b", -1.63, -0.41, 0.46, 1.63, 0.41, 0.54, b=0.012)
    m.box("soil:5a3f2c", -1.52, -0.31, 0.5, 1.52, 0.31, 0.545)
    for i in range(9):
        fern(m, -1.35 + i * 0.335, 0.08 * (-1) ** i, 0.54, 0.34 + 0.07 * (i % 3), 7, i * 23)


def fern(m, x, y, z, r, n, turn=0, col="leaf:5f9a48"):
    """A tuft of arching blades."""
    with m.shade(180):
        for k in range(n):
            a = math.radians(turn + 360 * k / n)
            c, s = math.cos(a), math.sin(a)
            w = r * 0.13
            pts = [(0.0, 0.0, w * 0.5), (0.45, 0.62, w), (0.85, 0.72, w * 0.7), (1.1, 0.5, 0.01)]
            rings = []
            for d, h, hw in pts:
                rings.append([(x + c * d * r - s * hw, y + s * d * r + c * hw, z + h * r), (x + c * d * r + s * hw, y + s * d * r - c * hw, z + h * r)])
            m.loft(col, rings, closed=False, caps=False, recalc=False)
            m.loft(col, [list(reversed(q)) for q in rings], closed=False, caps=False, recalc=False)


@model("mrt_lift", ao=1.4)
def lift(m):
    """The glass lift tower at concourse level: 2.2 m square, 4.2 m high, steel frame and doors."""
    w, h = 1.1, 4.18
    m.box("metal:9aa0a6", -w, -w, 0, w, w, 0.08)
    for x in (-w, w - 0.12):
        for y in (-w, w - 0.12):
            m.box("metal:8f959b", x, y, 0.08, x + 0.12, y + 0.12, h, b=0.01)
    for z in (2.35, h - 0.16):
        m.box("metal:8f959b", -w, -w, z, w, -w + 0.12, z + 0.16)
        m.box("metal:8f959b", -w, w - 0.12, z, w, w, z + 0.16)
        for x in (-w, w - 0.12):
            m.box("metal:8f959b", x, -w, z, x + 0.12, w, z + 0.16)
    for x in (-w + 0.05, w - 0.06):
        m.box("glass:c3d9e2", x, -w + 0.12, 0.08, x + 0.01, w - 0.12, h - 0.1)
    m.box("glass:c3d9e2", -w + 0.12, w - 0.06, 0.08, w - 0.12, w - 0.05, h - 0.1)
    m.box("glass:c3d9e2", -w + 0.12, -w + 0.05, 2.5, w - 0.12, -w + 0.06, h - 0.1)
    for s in (-1, 1):
        m.box("metal:c3c8cc", min(0, s * 0.62) + 0.004, -w + 0.03, 0.08, max(0, s * 0.62) - 0.004, -w + 0.07, 2.25)
        m.box("metal:aeb4b9", min(s * 0.62, s * (w - 0.12)), -w + 0.01, 0.08, max(s * 0.62, s * (w - 0.12)), -w + 0.09, 2.35)
    m.box("metal:aeb4b9", -0.62, -w + 0.01, 2.25, 0.62, -w + 0.09, 2.35)
    m.box(INK, 0.76, -w - 0.005, 1.0, 0.88, -w + 0.02, 1.32, b=0.004)
    m.card("artLit:lift", 0, -w - 0.004, 2.44, 0.5, 0.14)
