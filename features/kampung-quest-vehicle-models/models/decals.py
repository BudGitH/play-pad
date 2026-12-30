"""decals: the one small picture that holds every plate, badge and sign (PLAY-032).

Purpose: lettering that is too fine to model. Drawn here from shapes and free fonts
         (Inter and Liberation Sans, both SIL OFL), never copied from the sheets.
Every entry is kept on its own named box, so a real maker's mark can be swapped or
left out by changing one entry. Run: python decals.py -> atlas.png and atlas.json
"""

import json
import math
import os

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
SIZE = 1024
UP = 4  # drawn larger, then reduced, for clean edges
FONTS = {
    "bold": "/usr/share/fonts/opentype/inter/Inter-Bold.otf",
    "semi": "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf",
    "wide": "/usr/share/fonts/opentype/inter/InterDisplay-SemiBold.otf",
    "bolditalic": "/usr/share/fonts/opentype/inter/Inter-BoldItalic.otf",
    "medium": "/usr/share/fonts/opentype/inter/Inter-Medium.otf",
    "sans": "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "italic": "/usr/share/fonts/truetype/liberation/LiberationSans-BoldItalic.ttf",
}
WHITE, INK, CLEAR = (245, 246, 248, 255), (12, 12, 13, 255), (0, 0, 0, 0)
RED, AMBER = (232, 24, 24, 255), (255, 136, 0, 255)


def text(size, words, font, colour, back=CLEAR, stretch=1.0, fit=0.86, spacing=0):
    """Words filling a picture of the given size, stretched sideways if asked."""
    w, h = int(size[0] * UP), int(size[1] * UP)
    face = ImageFont.truetype(FONTS[font], int(h * 1.2))
    x0, y0, x1, y1 = face.getbbox(words)
    wide = x1 - x0 + spacing * UP * (len(words) - 1)
    word = Image.new("RGBA", (int(wide) + 8, y1 - y0 + 8), CLEAR)
    pen, x = ImageDraw.Draw(word), 4 - x0
    if spacing:
        for letter in words:
            pen.text((x, 4 - y0), letter, font=face, fill=colour)
            x += face.getlength(letter) + spacing * UP
    else:
        pen.text((x, 4 - y0), words, font=face, fill=colour)
    k = min(w * fit / (word.width * stretch), h * fit / word.height)
    word = word.resize((max(1, int(word.width * stretch * k)), max(1, int(word.height * k))), Image.LANCZOS)
    out = Image.new("RGBA", (w, h), back)
    out.alpha_composite(word, ((w - word.width) // 2, (h - word.height) // 2))
    return out


def heart(pen, cx, cy, r, colour):
    """A heart from two circles and a point."""
    pts = []
    for k in range(80):
        t = 2 * math.pi * k / 80
        pts.append((cx + r * 16 * math.sin(t) ** 3 / 16, cy - r * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 15))
    pen.polygon(pts, fill=colour)


def love_bus(size, tagline):
    """SG (heart) BUS, with or without the line under it."""
    w, h = size[0] * UP, size[1] * UP
    out = Image.new("RGBA", (w, h), CLEAR)
    row = h * (0.74 if tagline else 0.90)
    a = text((size[0] * 0.33, row / UP), "SG", "sans", INK, fit=0.98)
    b = text((size[0] * 0.47, row / UP), "BUS", "sans", INK, fit=0.98)
    out.alpha_composite(a, (0, 0))
    out.alpha_composite(b, (int(w * 0.53), 0))
    heart(ImageDraw.Draw(out), w * 0.43, row * 0.50, w * 0.104, RED)
    if tagline:
        c = text((size[0] * 0.48, size[1] * 0.2), "Moving Ahead Together", "medium", INK, fit=0.98)
        out.alpha_composite(c, (int(w * 0.52), int(h * 0.79)))
    return out


def byd(size, colour):
    """The three open letters of the badge, as strokes."""
    w, h = size[0] * UP, size[1] * UP
    out = Image.new("RGBA", (w, h), CLEAR)
    pen, t = ImageDraw.Draw(out), int(h * 0.17)

    def stroke(pts):
        p = [(x * w, y * h) for x, y in pts]
        pen.line(p, fill=colour, width=t, joint="curve")

    stroke([(0.03, 0.14), (0.27, 0.14), (0.30, 0.30), (0.27, 0.48), (0.05, 0.48)])
    stroke([(0.27, 0.48), (0.30, 0.66), (0.27, 0.86), (0.03, 0.86)])
    stroke([(0.35, 0.10), (0.42, 0.50), (0.58, 0.50), (0.65, 0.10)])
    stroke([(0.50, 0.50), (0.50, 0.92)])
    stroke([(0.70, 0.14), (0.92, 0.14), (0.97, 0.36), (0.97, 0.64), (0.92, 0.86), (0.70, 0.86)])
    return out


def ovals(size, colour=(222, 224, 228, 255), back=CLEAR):
    """The three-ellipse badge: outer ring, upright and flat ellipses."""
    w, h = size[0] * UP, size[1] * UP
    out = Image.new("RGBA", (w, h), CLEAR)
    pen, t = ImageDraw.Draw(out), int(h * 0.085)
    pen.ellipse((2, 2, w - 3, h - 3), fill=back if back[3] else None, outline=colour, width=t)
    pen.ellipse((w * 0.36, h * 0.07, w * 0.64, h * 0.93), outline=colour, width=t)
    pen.ellipse((w * 0.15, h * 0.12, w * 0.85, h * 0.52), outline=colour, width=t)
    return out


def crest(size):
    """The grille shield: a dark rounded shield with a leaning double-bar letter."""
    w, h = size[0] * UP, size[1] * UP
    out = Image.new("RGBA", (w, h), CLEAR)
    pen = ImageDraw.Draw(out)
    silver = (230, 232, 236, 255)

    def bar(x0, y0, x1, y1, wide):
        """A leaning slot of the shield's ground colour."""
        dx, dy = (y1 - y0) * h, -(x1 - x0) * w
        n = math.hypot(dx, dy) / (wide * w / 2)
        pen.polygon([(x * w + s * dx / n, y * h + s * dy / n) for x, y, s in ((x0, y0, 1), (x1, y1, 1), (x1, y1, -1), (x0, y0, -1))], fill=(16, 16, 18, 255))

    pen.ellipse([w * 0.10, h * 0.08, w * 0.90, h * 0.92], fill=silver)
    bar(0.20, 0.62, 0.52, 0.02, 0.10)
    bar(0.48, 0.98, 0.80, 0.38, 0.10)
    return out


def sbs(size):
    """The operator's name: red SBS, violet Transit, a red swoosh."""
    w, h = size[0] * UP, size[1] * UP
    out = Image.new("RGBA", (w, h), CLEAR)
    out.alpha_composite(text((size[0] * 0.33, size[1] * 0.62), "SBS", "italic", RED, fit=0.98), (0, int(h * 0.30)))
    out.alpha_composite(text((size[0] * 0.67, size[1] * 0.80), "Transit", "italic", (70, 30, 120, 255), fit=0.99), (int(w * 0.33), int(h * 0.18)))
    ImageDraw.Draw(out).polygon([(w * 0.20, h * 0.10), (w * 0.62, h * 0.12), (w * 0.62, h * 0.20), (w * 0.28, h * 0.17)], fill=RED)
    return out


def dots(size, rows):
    """An LED destination sign: words sampled on to a dot grid."""
    w, h = size[0], size[1]
    small = Image.new("L", (w, h), 0)
    pen = ImageDraw.Draw(small)
    for words, box, font in rows:
        x0, y0, x1, y1 = box
        img = text((x1 - x0, y1 - y0), words, font, (255, 255, 255, 255), fit=0.98)
        small.paste(img.getchannel("A").resize((x1 - x0, y1 - y0), Image.LANCZOS), (x0, y0))
    pen.rectangle((0, 0, 0, 0), fill=0)
    out = Image.new("RGBA", (w * UP, h * UP), (6, 6, 7, 255))
    pen, step = ImageDraw.Draw(out), 3
    for y in range(1, h, step):
        for x in range(1, w, step):
            on = small.getpixel((x, y)) > 110
            r = 1.35 * UP
            cx, cy = (x + 0.5) * UP, (y + 0.5) * UP
            pen.ellipse((cx - r, cy - r, cx + r, cy + r), fill=AMBER if on else (26, 18, 10, 255))
    return out


def sign(size):
    """The blue wheelchair sticker."""
    w, h = size[0] * UP, size[1] * UP
    out = Image.new("RGBA", (w, h), (18, 96, 200, 255))
    pen, t = ImageDraw.Draw(out), int(w * 0.075)
    pen.rectangle((t // 2, t // 2, w - t // 2, h - t // 2), outline=WHITE, width=t // 2)
    pen.ellipse((w * 0.36, h * 0.12, w * 0.50, h * 0.26), fill=WHITE)
    pen.line([(w * 0.43, h * 0.30), (w * 0.46, h * 0.54), (w * 0.66, h * 0.54), (w * 0.76, h * 0.80)], fill=WHITE, width=t, joint="curve")
    pen.line([(w * 0.45, h * 0.40), (w * 0.62, h * 0.40)], fill=WHITE, width=t)
    pen.arc((w * 0.24, h * 0.42, w * 0.64, h * 0.84), 40, 230, fill=WHITE, width=t)
    return out


def sx(size):
    """The fairing letters: navy with a red bar, leaning."""
    w, h = size[0] * UP, size[1] * UP
    out = Image.new("RGBA", (w, h), CLEAR)
    pen, navy, t = ImageDraw.Draw(out), (22, 34, 64, 255), int(h * 0.17)
    pen.line([(w * 0.42, h * 0.16), (w * 0.14, h * 0.16), (w * 0.09, h * 0.46), (w * 0.36, h * 0.50), (w * 0.30, h * 0.84), (w * 0.02, h * 0.84)], fill=navy, width=t, joint="curve")
    pen.line([(w * 0.50, h * 0.12), (w * 0.72, h * 0.90)], fill=navy, width=t)
    pen.line([(w * 0.78, h * 0.12), (w * 0.44, h * 0.90)], fill=navy, width=t)
    pen.polygon([(w * 0.70, h * 0.08), (w, h * 0.08), (w * 0.93, h * 0.28), (w * 0.66, h * 0.28)], fill=(224, 40, 36, 255))
    return out


def roundel(size, back):
    """The two stacked letters in a ring, on a dark disc or on none."""
    w, h = size[0] * UP, size[1] * UP
    out = Image.new("RGBA", (w, h), CLEAR)
    pen, t = ImageDraw.Draw(out), int(w * 0.062)
    pen.ellipse((2, 2, w - 3, h - 3), fill=back)
    pen.ellipse((w * 0.06, h * 0.06, w * 0.94, h * 0.94), outline=WHITE, width=t)
    for run in ([(0.335, 0.13), (0.50, 0.475), (0.665, 0.13)], [(0.135, 0.30), (0.345, 0.83), (0.50, 0.545), (0.655, 0.83), (0.865, 0.30)]):
        pen.line([(x * w, y * h) for x, y in run], fill=WHITE, width=int(t * 1.25), joint="curve")
    return out


def honeycomb(size):
    """The van's lower grille: rows of dark leaf-shaped openings; the paint shows between them."""
    w, h = size[0] * UP, size[1] * UP
    out = Image.new("RGBA", (w, h), CLEAR)
    pen, cols, rows = ImageDraw.Draw(out), 17, 6
    for r in range(rows):
        for c in range(cols + 1):
            x, y = (c + (r % 2) / 2) / cols, (r + 0.5) / rows
            off = abs(x - 0.5) * 2
            lift = 0.42 * max(0, off - 0.30) ** 2.0  # the outer cells climb towards the lamps
            y = y * (1 - 0.30 * off) - lift + 0.30 * off
            grow = 1 - 0.42 * max(0, off - 0.55) / 0.45
            a, b = 0.45 * w / cols * grow, 0.44 * h / rows * grow
            if off > 0.985 or not 0.02 < y < 0.98:
                continue
            cx, cy = x * w, y * h
            pen.polygon([(cx - a, cy), (cx - a * 0.45, cy - b), (cx + a * 0.45, cy - b), (cx + a, cy), (cx + a * 0.45, cy + b), (cx - a * 0.45, cy + b)], fill=(9, 9, 10, 255))
    return out


def mobot(size):
    """The frame's name: a small folded mark and wide white letters."""
    w, h = size[0] * UP, size[1] * UP
    out = Image.new("RGBA", (w, h), CLEAR)
    out.alpha_composite(text((size[0] * 0.80, size[1]), "MOBOT", "bold", WHITE, stretch=1.15, fit=0.98), (int(w * 0.20), 0))
    pen, t = ImageDraw.Draw(out), int(h * 0.20)
    pen.line([(w * 0.02, h * 0.18), (w * 0.09, h * 0.50), (w * 0.16, h * 0.18)], fill=WHITE, width=t, joint="curve")
    pen.line([(w * 0.02, h * 0.82), (w * 0.09, h * 0.50), (w * 0.16, h * 0.82)], fill=WHITE, width=t, joint="curve")
    return out


def triangle(size):
    """The small yellow warning mark on the bus mirrors."""
    w, h = size[0] * UP, size[1] * UP
    out = Image.new("RGBA", (w, h), CLEAR)
    ImageDraw.Draw(out).polygon([(w * 0.5, h * 0.06), (w * 0.96, h * 0.9), (w * 0.04, h * 0.9)], fill=(255, 214, 0, 255))
    return out


ENTRIES = {
    "busside": ((640, 176), lambda s: love_bus(s, True)),
    "bus": ((384, 76), lambda s: love_bus(s, False)),
    "led": ((516, 105), lambda s: dots(s, [("TERMINATES AT", (62, 6, 352, 50), "sans"), ("YISHUN INT", (92, 56, 326, 100), "sans"), ("811T", (392, 10, 512, 96), "sans")])),
    "sbs": ((256, 60), sbs),
    "man": ((168, 40), lambda s: text(s, "MAN", "bold", WHITE, stretch=1.45)),
    "busplate": ((256, 56), lambda s: text(s, "SMB8006S", "sans", INK, (240, 240, 238, 255), stretch=0.92, fit=0.84)),
    "sealplate": ((320, 88), lambda s: text(s, "BYD SEAL", "wide", WHITE, (20, 22, 27, 255), stretch=1.25, fit=0.74)),
    "byd": ((180, 32), lambda s: byd(s, (225, 228, 234, 255))),
    "alphardplate": ((288, 100), lambda s: text(s, "ALPHARD", "wide", WHITE, (12, 12, 14, 255), stretch=1.25, fit=0.80)),
    "alphard": ((180, 24), lambda s: text(s, "ALPHARD", "wide", (60, 62, 66, 255), stretch=1.35, fit=0.94)),
    "ovals": ((120, 80), ovals),
    "ovalsdark": ((120, 80), lambda s: ovals(s, back=(14, 14, 16, 255))),
    "crest": ((96, 96), crest),
    "dyna": ((160, 44), lambda s: text(s, "Dyna", "bolditalic", (22, 22, 24, 255), stretch=1.35, fit=0.94)),
    "wheelchair": ((72, 80), sign),
    "suzuki": ((220, 44), lambda s: text(s, "SUZUKI", "bold", WHITE, stretch=1.2, fit=0.96)),
    "sx": ((280, 80), sx),
    "warn": ((32, 32), triangle),
    "roundel": ((160, 160), lambda s: roundel(s, (10, 10, 11, 255))),
    "honeycomb": ((640, 140), honeycomb),
    "buzzplate": ((256, 52), lambda s: text(s, "ID. Buzz", "bold", INK, (240, 240, 238, 255), stretch=1.15, fit=0.66)),
    "buzz": ((160, 36), lambda s: text(s, "ID. Buzz", "semi", (232, 233, 236, 255), stretch=1.1, fit=0.94)),
    "mobot": ((256, 48), mobot),
}


def main():
    """Pack the entries in rows and write the picture and its boxes."""
    sheet, boxes = Image.new("RGBA", (SIZE, SIZE), CLEAR), {}
    x = y = tall = 0
    for name, (size, make) in sorted(ENTRIES.items(), key=lambda e: -e[1][0][1]):
        if x + size[0] + 4 > SIZE:
            x, y, tall = 0, y + tall + 4, 0
        art = make(size).resize(size, Image.LANCZOS)
        sheet.paste(art, (x, y))
        boxes[name] = [round((x + 0.5) / SIZE, 5), round((y + 0.5) / SIZE, 5), round((x + size[0] - 0.5) / SIZE, 5), round((y + size[1] - 0.5) / SIZE, 5)]
        x, tall = x + size[0] + 4, max(tall, size[1])
    used = y + tall
    high = next(p for p in (512, 768, 1024) if used <= p)
    sheet = sheet.crop((0, 0, SIZE, high))
    boxes = {k: [b[0], round(b[1] * SIZE / high, 5), b[2], round(b[3] * SIZE / high, 5)] for k, b in boxes.items()}
    # Clear pixels keep the colour of their neighbours, so edges do not go dark when filtered.
    sheet.save(os.path.join(HERE, "atlas.png"), optimize=True)
    with open(os.path.join(HERE, "atlas.json"), "w") as f:
        json.dump(boxes, f, indent=1, sort_keys=True)
    print("rows used", used, "of", high, "bytes", os.path.getsize(os.path.join(HERE, "atlas.png")))


if __name__ == "__main__":
    main()
