// Dev-only: draws the reference page for the people who are not on the owner's sheet, from the same metres the game
// builds them with (js/figures/folk-builds.js). Usage: node features/kampung-quest-villagers/tools/folk-page.mjs
// Writes models/folk-reference.svg. Front is the authority; every view is at one scale.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const HERE = dirname(fileURLToPath(import.meta.url));
const FIG = join(HERE, "../../../games/kampung-quest/js/figures");
const window = {};
vm.runInNewContext(readFileSync(join(FIG, "folk-builds.js"), "utf8"), { window });
const { FOLK_KINDS: KINDS } = window.KQ.Figures;
const PX = 150;
const n = (v) => v.toFixed(1);

/** Who is drawn: kind, name, colours, head, key details. */
const HERO = { h: 1.38, head: 0.495, face: 0.236, knee: 0.27, hip: 0.44 };
const PAGE = [
  [
    "man",
    "Man",
    "#4f86c6",
    "#b49a6e",
    "#4a4a4c",
    "hair",
    "4 heads tall, square shoulders, soft waist",
  ],
  [
    "bigman",
    "Big man",
    "#8a5a2b",
    "#3b3f4a",
    "#a8a49d",
    "hair",
    "round belly, full arms, no corners",
  ],
  [
    "grandpa",
    "Grandfather",
    "#2f7466",
    "#8a2338",
    "#1c1c22",
    "songkok",
    "a little shorter, soft middle, sarong",
  ],
  [
    "woman",
    "Woman",
    "#2f8f6a",
    "#22694f",
    "#e6a33a",
    "tudung",
    "narrow shoulders, wider hips, long skirt",
  ],
  [
    "bigwoman",
    "Big woman",
    "#e0884a",
    "#5b2a1e",
    "#a8322b",
    "tudung",
    "round bust, waist and hip, one soft line",
  ],
  [
    "grandma",
    "Grandmother",
    "#d27aa6",
    "#5d3a86",
    "#7b56a8",
    "tudung",
    "the shortest grown-up, glasses",
  ],
  [
    Object.assign({}, KINDS.boy, HERO),
    "Adam (boy hero)",
    "#1d4fc6",
    "#1d4fc6",
    "#1d4fc6",
    "cap",
    "royal blue zip jacket, blue cap, freckles, white gloves, red shoes",
    "#d7232c",
    "#f6f5f0",
  ],
  [
    Object.assign({}, KINDS.girl, HERO),
    "Aina (girl hero)",
    "#2f9a8a",
    "#28806f",
    "#e46f9c",
    "hijab",
    "teal kurung, rose hijab, lashes, blush, small smile",
    "#7a4a3a",
  ],
];
const SKIN = "#e3a97c";
const mix = (a, b, t) => a + (b - a) * t;

/** Half extents of the trunk at a height, seen from an angle (0 front, 90 side): [towards -, towards +]. */
function trunk(k, robe) {
  const chin = k.h - k.head;
  const top = mix(k.hip, chin, 0.8);
  const rows = [
    [chin - 0.03, 0.06, 0.055, 0.055],
    [top, k.sh + 0.012, k.bust * 0.8, k.back * 0.85],
    [mix(k.hip, chin, 0.62), k.chest, k.bust, k.back],
    [mix(k.hip, chin, 0.32), k.waist, k.belly, k.back * 0.95],
    [k.hip, k.hipW, k.belly * 0.95, k.seat],
  ];
  if (robe) rows.push([0.1, k.hipW * 1.08, k.belly * 0.95, k.seat]);
  return rows;
}

/** A closed smooth outline through left and right half widths. */
function outline(rows, x, y0) {
  const at = (r, s) => [x + (s < 0 ? -r[1] : r[2]) * PX, y0 - r[0] * PX];
  const pts = rows
    .map((r) => at(r, 1))
    .concat(
      rows
        .slice()
        .reverse()
        .map((r) => at(r, -1)),
    );
  const m = (a, b) => `${n((a[0] + b[0]) / 2)} ${n((a[1] + b[1]) / 2)}`;
  let d = `M${m(pts[pts.length - 1], pts[0])}`;
  pts.forEach((p, i) => (d += `Q${n(p[0])} ${n(p[1])} ${m(p, pts[(i + 1) % pts.length])}`));
  return d + "Z";
}

const path = (d, hex) => `<path d="${d}" fill="${hex}" stroke="#2b211c" stroke-width=".8"/>`;
const oval = (x, y, rx, ry, hex, more = "") =>
  `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${hex}" ${more}/>`;
const limb = (a, b, w, hex) =>
  `<path d="M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}" stroke="${hex}" stroke-width="${n(w)}" stroke-linecap="round"/>`;

const INK = 'stroke="#2b211c" stroke-width=".8"';

/** A head cloth: the cape on the shoulders and the hood round the skull. */
function hoodCloth({ k, x, y, y0, w, h, hat }) {
  let out = "";
  out += path(
    outline(
      [
        [k.h - k.head * 0.55, k.face, k.face],
        [k.h - k.head - 0.05, k.sh, k.sh],
        [k.h - k.head - 0.14, k.sh * 0.9, k.sh * 0.9],
      ],
      x,
      y0,
    ),
    hat,
  );
  out += oval(x, y, w * 1.09, h * 1.05, hat, INK);
  return out;
}

/** The eyes and mouth (and the opening of a hood) as seen from the angle. */
function faceMarks({ x, y, w, h, c, s, hood }) {
  let out = "";
  const fx = x + s * w * (hood ? 0.45 : 0);
  if (hood) out += oval(fx, y + h * 0.12, w * mix(0.8, 0.42, Math.abs(s)), h * 0.72, SKIN, INK);
  [-1, 1].forEach((q) => {
    const p = (hood ? 0.8 : 1) * (q * 0.42 * c + s * (hood ? 0.62 : 0.72));
    if (Math.abs(p) < 0.95 && !(s > 0.9 && q < 0))
      out +=
        oval(x + p * w, y + h * 0.16, 7 * mix(1, 0.5, Math.abs(s)), 8, "#fbfaf6", INK) +
        oval(x + p * w, y + h * 0.18, 4 * mix(1, 0.6, Math.abs(s)), 5, "#5a2d14");
  });
  out += `<path d="M${n(x + (s * (hood ? 0.6 : 0.76) - 0.22 * c) * w)} ${n(y + h * 0.58)}q${n(0.22 * c * w)} 7 ${n(0.44 * c * w)} 0" fill="none" stroke="#7c3a2a" stroke-width="1.6"/>`;
  return out;
}

/** The ears, the hair and a songkok or cap. */
function hairAndHat({ x, y, w, h, c, s, hat, type }) {
  let out = "";
  [-1, 1].forEach((q) => {
    const p = q * c;
    if (!(Math.abs(s) > 0.9 && q > 0))
      out += oval(x + p * w * 1.02, y + h * 0.26, 5 + 3 * Math.abs(s), 8, SKIN, INK);
  });
  const hair = type === "hair" ? hat : "#3a2416";
  const low = c < -0.5 ? 0.55 : -0.12;
  out += path(
    `M${n(x - w * 1.02)} ${n(y + h * (c < -0.5 ? 0.3 : 0.05))}Q${n(x - w * 1.1)} ${n(y - h * 1.12)} ${n(x)} ${n(y - h * 1.06)}Q${n(x + w * 1.1)} ${n(y - h * 1.12)} ${n(x + w * (s > 0.9 ? 0.7 : 1.02))} ${n(y + h * (c < -0.5 ? 0.3 : -0.1))}Q${n(x)} ${n(y + h * low * 1.6)} ${n(x - w * 1.02)} ${n(y + h * (c < -0.5 ? 0.3 : 0.05))}Z`,
    hair,
  );
  if (type === "songkok")
    out += `<rect x="${n(x - w * 0.98)}" y="${n(y - h * 1.2)}" width="${n(w * 1.96)}" height="${n(h * 0.62)}" rx="5" fill="${hat}" ${INK}/>`;
  if (type === "cap") {
    out += path(
      `M${n(x - w * 1.04)} ${n(y - h * 0.3)}Q${n(x)} ${n(y - h * 2)} ${n(x + w * 1.04)} ${n(y - h * 0.3)}Z`,
      hat,
    );
    if (c > -0.5)
      out += oval(x + s * w * 1.1, y - h * 0.32, w * mix(0.8, 0.5, s), 5, "#1a45ad", INK);
  }
  return out;
}

/** The head from an angle: skull, ears, eyes, and what is worn on it. */
function head(k, x, y0, a, [, , , , hat, type]) {
  const [w, h] = [k.face * PX, (k.head / 2) * PX];
  const at = { k, x, y0, w, h, hat, type, y: y0 - (k.h - k.head / 2) * PX };
  Object.assign(at, { c: Math.cos(a), s: Math.sin(a), hood: /tudung|hijab/.test(type) });
  const skull = at.hood ? hoodCloth(at) : oval(x, at.y, w, h, SKIN, INK);
  return skull + (at.c > -0.5 ? faceMarks(at) : "") + (at.hood ? "" : hairAndHat(at));
}

/** The arms and hands: both from the front, one from the side. */
function armsOf(k, x, y0, s, top, glove) {
  const c = Math.sqrt(1 - s * s);
  let out = "";
  const arms = Math.abs(s) > 0.9 ? [0] : [-1, 1];
  arms.forEach((q) => {
    const from = [x + q * k.sh * Math.abs(c) * PX, y0 - mix(k.hip, k.h - k.head, 0.76) * PX];
    const to = [from[0] + q * 0.1 * k.arm * PX, from[1] + k.arm * 0.84 * PX];
    out +=
      limb(from, to, 0.085 * k.limb * PX + 1.6, "#2b211c") +
      limb(from, to, 0.085 * k.limb * PX, top);
    out += oval(to[0], to[1] + 6, 6, 8, glove, 'stroke="#2b211c" stroke-width=".8"');
  });
  return out;
}

/** One figure from one angle. */
function figure(rec, x, y0, a) {
  const [kind, , top, low, , type, , shoe = "#5a4136", glove = SKIN] = rec;
  const k = typeof kind === "string" ? KINDS[kind] : kind;
  const robe = /tudung|hijab|songkok/.test(type);
  const s = Math.sin(a);
  const c = Math.cos(a);
  const turn = (r) => [
    r[0],
    Math.hypot(r[1] * c, (s > 0 ? r[3] : r[2]) * s),
    Math.hypot(r[1] * c, (s > 0 ? r[2] : r[3]) * s),
  ];
  const rows = trunk(k, robe).map(turn);
  let out = "";
  const step = k.hipW * 0.62;
  [-1, 1].forEach((q) => {
    const fx = x + q * step * c * PX;
    if (!robe) out += limb([fx, y0 - k.hip * PX], [fx, y0 - 0.1 * PX], 0.115 * k.leg * PX, low);
    out += oval(
      fx + s * 9,
      y0 - 5,
      mix(10, 17, Math.abs(s)),
      6,
      shoe,
      'stroke="#2b211c" stroke-width=".8"',
    );
  });
  const body = rows.slice(0, 5);
  if (robe) out += path(outline([rows[3], rows[4], rows[5]], x, y0), low);
  if (robe) body[4] = [mix(k.hip, k.knee, 0.45), body[4][1] * 1.06, body[4][2] * 1.06];
  out += path(outline(body, x, y0), top);
  out += armsOf(k, x, y0, s, top, glove);
  return out + head(k, x, y0, a, rec);
}

const VIEWS = [
  ["front", 0],
  ["three quarter", Math.PI / 4],
  ["side", Math.PI / 2],
  ["back", Math.PI],
];
const [CW, CH] = [610, 330];
let svg = "";
PAGE.forEach((rec, i) => {
  const [x0, y0] = [20 + (i % 2) * CW, 80 + Math.floor(i / 2) * CH];
  const ground = y0 + 275;
  const k = typeof rec[0] === "string" ? KINDS[rec[0]] : rec[0];
  svg += `<text x="${x0}" y="${y0 + 4}" font-size="16" font-weight="700">${rec[1]}, ${k.h.toFixed(2)} m</text>`;
  svg += `<text x="${x0}" y="${y0 + 296}" font-size="12">${rec[6]}</text>`;
  [k.h, k.h - k.head, k.hip, k.knee, 0].forEach((h) => {
    const y = ground - h * PX;
    svg += `<path d="M${x0 + 26} ${n(y)}H${x0 + 505}" stroke="#9aa6bd" stroke-width=".6" stroke-dasharray="3 3"/><text x="${x0}" y="${n(y + 3)}" font-size="9">${h.toFixed(2)}</text>`;
  });
  VIEWS.forEach(([name, a], v) => {
    svg += figure(rec, x0 + 85 + v * 120, ground, a);
    if (i < 2)
      svg += `<text x="${x0 + 85 + v * 120}" y="${y0 + 18}" font-size="10" text-anchor="middle">${name}</text>`;
  });
  [SKIN]
    .concat(rec.slice(2, 5), rec.slice(7))
    .forEach(
      (hex, c) =>
        (svg += `<rect x="${x0 + 525}" y="${y0 + 40 + c * 26}" width="20" height="20" rx="4" fill="${hex}" stroke="#555" stroke-width=".5"/><text x="${x0 + 549}" y="${y0 + 54 + c * 26}" font-size="9">${hex}</text>`),
    );
});
const [W, H] = [CW * 2 + 30, 90 + CH * Math.ceil(PAGE.length / 2)];
writeFileSync(
  join(HERE, "../models/folk-reference.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="sans-serif" fill="#22304a"><rect width="${W}" height="${H}" fill="#eef2f9"/><text x="20" y="34" font-size="22" font-weight="700">Kampung Quest: the other neighbours, and the two heroes</text><text x="20" y="54" font-size="12">Reference page. All views at one scale, front first. Slim people, teens and small children are the same bodies with their own widths and heights.</text>${svg}</svg>\n`,
);
