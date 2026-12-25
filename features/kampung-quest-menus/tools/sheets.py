#!/usr/bin/env python3
"""Turn shoot.mjs's screenshots into the menu's WebP files, inside their weight limits.

sheet  out.webp size cols kb rawdir key,key,...   cells in the order of the keys; a key without a
                                                  new screenshot keeps its cell from the old sheet
photo  out.webp width height kb in.png            one picture
cut    out.webp height kb black.png white.png     a figure on a transparent ground (the same frame
                                                  drawn on black and on white gives the alpha)
check  sheet.webp size cols count out.png         the cells as 90 px circles, as the menu shows them
"""
import io
import os
import sys

from PIL import Image, ImageChops, ImageDraw, ImageEnhance


def save(img, out, kb):
    """Write `img` as WebP at the best quality that stays under `kb` kilobytes."""
    for quality in range(90, 4, -3):
        buf = io.BytesIO()
        img.save(buf, "WEBP", quality=quality, method=6, alpha_quality=80)
        if buf.tell() <= kb * 1024:
            break
    else:
        sys.exit(f"{out}: cannot get under {kb} KB")
    with open(out, "wb") as handle:
        handle.write(buf.getvalue())
    print(f"{os.path.basename(out)}: {img.width}x{img.height}, {buf.tell() / 1024:.1f} KB, q{quality}")


def cell(path, size):
    """One screenshot as a square cell, a touch brighter so that it reads when small."""
    img = Image.open(path).convert("RGB").resize((size, size), Image.LANCZOS)
    return ImageEnhance.Color(img).enhance(1.08)


def sheet(out, size, cols, kb, rawdir, keys):
    """Lay the cells out; the old sheet supplies every cell that was not taken again."""
    names = keys.split(",")
    old = Image.open(out).convert("RGB") if os.path.exists(out) else None
    img = Image.new("RGB", (cols * size, -(-len(names) // cols) * size), "white")
    for index, name in enumerate(names):
        x, y = index % cols * size, index // cols * size
        raw = os.path.join(rawdir, f"{name}.png")
        if os.path.exists(raw):
            img.paste(cell(raw, size), (x, y))
        elif old and x + size <= old.width and y + size <= old.height:
            img.paste(old.crop((x, y, x + size, y + size)), (x, y))
    save(img, out, int(kb))


def photo(out, width, height, kb, raw):
    """A start picture."""
    img = Image.open(raw).convert("RGB").resize((width, height), Image.LANCZOS)
    save(img, out, kb)


def cut(out, height, kb, black, white):
    """Alpha from the difference of the two grounds, colour from the black one: no fringe."""
    on_black = Image.open(black).convert("RGB")
    on_white = Image.open(white).convert("RGB")
    bands = ImageChops.difference(on_white, on_black).split()
    alpha = ImageChops.invert(ImageChops.lighter(ImageChops.lighter(bands[0], bands[1]), bands[2]))
    alpha = alpha.point(lambda a: 0 if a < 6 else 255 if a > 249 else a)
    # drawn over black, the colour is already multiplied by the alpha: Pillow's "RGBa"
    img = Image.merge("RGBa", (*on_black.split(), alpha))
    img = img.crop(alpha.getbbox())
    width = round(img.width * height / img.height)
    save(img.resize((width, height), Image.LANCZOS).convert("RGBA"), out, kb)


def check(path, size, cols, count, out):
    """Each cell cut to its circle at 90 px, on a dark ground."""
    src = Image.open(path).convert("RGB")
    rows = -(-count // cols)
    img = Image.new("RGB", (cols * 100 + 10, rows * 100 + 10), (40, 48, 60))
    mask = Image.new("L", (360, 360), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, 359, 359), fill=255)
    mask = mask.resize((90, 90), Image.LANCZOS)
    for index in range(count):
        x, y = index % cols * size, index // cols * size
        tile = src.crop((x, y, x + size, y + size)).resize((90, 90), Image.LANCZOS)
        img.paste(tile, (10 + index % cols * 100, 10 + index // cols * 100), mask)
    img.save(out)


def main():
    """Run the command named on the command line."""
    name, args = sys.argv[1], sys.argv[2:]
    if name == "sheet":
        sheet(args[0], int(args[1]), int(args[2]), int(args[3]), args[4], args[5])
    elif name == "photo":
        photo(args[0], int(args[1]), int(args[2]), int(args[3]), args[4])
    elif name == "cut":
        cut(args[0], int(args[1]), int(args[2]), args[3], args[4])
    elif name == "check":
        check(args[0], int(args[1]), int(args[2]), int(args[3]), args[4])
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
