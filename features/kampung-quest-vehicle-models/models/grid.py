"""grid: a view enlarged under a pixel grid, for reading trace points off the sheets (PLAY-032).

Usage: python grid.py seal-side x0 y0 x1 y1 zoom out.png
"""

import sys

import cv2

from sheets import view


def grid(name, x0, y0, x1, y1, zoom, out, step=10):
    """Write one enlarged crop with a labelled line every ten pixels of the view."""
    pic = view(name)
    h, w = pic.shape[:2]
    x1, y1 = min(x1, w), min(y1, h)
    big = cv2.resize(pic[y0:y1, x0:x1], None, fx=zoom, fy=zoom, interpolation=cv2.INTER_LANCZOS4)
    lines = big.copy()
    xs = range((x0 + step - 1) // step * step, x1, step)
    ys = range((y0 + step - 1) // step * step, y1, step)
    for x in xs:
        cv2.line(lines, (int((x - x0) * zoom), 0), (int((x - x0) * zoom), big.shape[0]), (0, 0, 255) if x % 50 == 0 else (255, 0, 255), 1)
    for y in ys:
        cv2.line(lines, (0, int((y - y0) * zoom)), (big.shape[1], int((y - y0) * zoom)), (0, 0, 255) if y % 50 == 0 else (255, 0, 255), 1)
    big = cv2.addWeighted(big, 0.62, lines, 0.38, 0)
    margin = 26
    page = cv2.copyMakeBorder(big, margin, 0, margin + 8, 0, cv2.BORDER_CONSTANT, value=(255, 255, 255))
    for x in xs:
        cv2.putText(page, str(x), (margin - 2 + int((x - x0) * zoom), 16), 0, 0.42, (0, 0, 0), 1, cv2.LINE_AA)
    for y in ys:
        cv2.putText(page, str(y), (2, margin + int((y - y0) * zoom) + 5), 0, 0.42, (0, 0, 0), 1, cv2.LINE_AA)
    cv2.imwrite(out, page)


if __name__ == "__main__":
    grid(sys.argv[1], *map(int, sys.argv[2:6]), float(sys.argv[6]), sys.argv[7])
