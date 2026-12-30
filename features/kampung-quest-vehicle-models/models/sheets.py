"""sheets: where every view sits on the owner's reference sheets (A to C PLAY-032, D PLAY-046).

Purpose: cut the views from the untouched originals, always in the same place, so that
         "seal-side px 187, 69" means the same point in every script and note.
"""

import copy
import os

import cv2

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "reference")
FILES = {"A": "sheet-a-bus-lorry.png", "B": "sheet-b-seal-alphard.png", "C": "sheet-c-bus-motorcycle.png", "D": "sheet-d-mobot-buzz.png"}
# view: sheet, x0, y0, x1, y1 on the sheet
VIEWS = {
    "seal-front": ("B", 40, 45, 318, 245), "seal-side": ("B", 335, 28, 1012, 245),
    "seal-rear": ("B", 1036, 30, 1316, 245), "seal-top": ("B", 1370, 2, 1502, 290),
    "seal-q34": ("B", 12, 270, 510, 475), "seal-r34": ("B", 545, 270, 1002, 475),
    "alphard-front": ("B", 30, 552, 290, 752), "alphard-side": ("B", 308, 532, 908, 758),
    "alphard-rear": ("B", 962, 524, 1192, 752), "alphard-top": ("B", 1322, 526, 1448, 755),
    "alphard-q34": ("B", 28, 782, 486, 986), "alphard-r34": ("B", 562, 782, 966, 990),
    "bus-front": ("C", 4, 55, 268, 300), "bus-side": ("C", 270, 52, 1130, 300),
    "bus-rear": ("C", 1150, 50, 1346, 300), "bus-top": ("C", 1402, 14, 1514, 322),
    "bus-q34": ("C", 22, 322, 578, 556), "bus-r34": ("C", 596, 322, 1030, 556),
    "dyna-front": ("A", 8, 674, 248, 920), "dyna-side": ("A", 258, 670, 766, 908),
    "dyna-rear": ("A", 784, 672, 972, 908), "dyna-top": ("A", 1010, 656, 1126, 982),
    "dyna-q34": ("A", 1280, 632, 1518, 764), "dyna-r34": ("A", 1288, 820, 1518, 950),
    "vstrom-front": ("C", 20, 640, 224, 956), "vstrom-side": ("C", 226, 640, 668, 944),
    "vstrom-rear": ("C", 646, 634, 862, 956), "vstrom-top": ("C", 876, 620, 1012, 952),
    "vstrom-q34": ("C", 1028, 644, 1362, 960),
    "buzz-front": ("D", 14, 584, 234, 778), "buzz-side": ("D", 244, 574, 680, 778),
    "buzz-rear": ("D", 688, 566, 898, 778), "buzz-top": ("D", 924, 540, 1036, 782),
    "buzz-q34": ("D", 1056, 590, 1362, 778),
    "mobot-front": ("D", 32, 60, 228, 334), "mobot-side": ("D", 240, 12, 654, 338),
    "mobot-rear": ("D", 660, 56, 778, 334), "mobot-right": ("D", 788, 12, 1114, 338),
    "mobot-q34": ("D", 1130, 12, 1362, 340),
}
WHOLE = ("D",)  # scripts for these sheets write their points in the sheet's own px, not in the cut's
_open = {}


def view(name):
    """One view as a BGR picture, straight from the sheet."""
    sheet, x0, y0, x1, y1 = VIEWS[name]
    if sheet not in _open:
        _open[sheet] = cv2.imread(os.path.join(HERE, FILES[sheet]))
    return _open[sheet][y0:y1, x0:x1].copy()


def framed(name, frame):
    """A model's View in the px of its cut, so that every tool can lay the two over each other."""
    sheet, x0, y0, _, _ = VIEWS[name]
    if sheet not in WHOLE:
        return frame
    out = copy.copy(frame)
    out.cx, out.ground = frame.cx - x0, frame.ground - y0
    if frame.ymap:
        out.ymap = ([v - y0 for v in frame.ymap[0]], frame.ymap[1])
    return out
