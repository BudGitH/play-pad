/**
 * facing: which side of every triangle of a vehicle is seen (PLAY-032).
 *
 * The game draws only the outer side of a surface, Blender draws both, so a part that was modelled inside out looks
 * right in Blender and is a hole in the game. This tool looks at the model from many sides and counts, per triangle,
 * the picture dots in which its outer side and its inner side are the nearest surface. game.py turns a part over
 * when its inner side is what is seen.
 *
 * Use: node facing.mjs in.json out.json
 * in:  { p: base64 float32 (9 numbers per triangle), pass: base64 uint8 (0 = solid, 1 = glass), step: metres per dot }
 * out: { front: base64 float32, back: base64 float32 } dots per triangle
 */
import fs from "node:fs";

/** Directions to look from: round the vehicle at three heights, from above and from below. */
function views() {
  const out = [
    [0, 1, 0],
    [0, -1, 0],
  ];
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    for (const up of [0, 0.35, 0.9]) out.push([Math.sin(a), up, Math.cos(a)]);
  }
  return out.map((d) => d.map((x) => x / Math.hypot(...d)));
}

const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** Every corner of the model on the picture plane of a view: x, y in dots and the nearness. */
function project(p, d, step) {
  let x = cross(Math.abs(d[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], d);
  const long = Math.hypot(...x);
  x = x.map((v) => v / long);
  const y = cross(d, x);
  const q = new Float64Array(p.length);
  const low = [Infinity, Infinity];
  const high = [-Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3) {
    const at = [p[i], p[i + 1], p[i + 2]];
    const dot = (v) => at[0] * v[0] + at[1] * v[1] + at[2] * v[2];
    q[i] = dot(x) / step;
    q[i + 1] = dot(y) / step;
    q[i + 2] = dot(d);
    for (const k of [0, 1]) {
      low[k] = Math.min(low[k], q[i + k]);
      high[k] = Math.max(high[k], q[i + k]);
    }
  }
  const [w, h] = [0, 1].map((k) => Math.ceil(high[k] - low[k]) + 3);
  for (let i = 0; i < q.length; i += 3) {
    q[i] -= low[0] - 1;
    q[i + 1] -= low[1] - 1;
  }
  return { q, w, h };
}

/** Call `dot(index, nearness)` for every dot of triangle `f`; returns twice its area on the picture (< 0 = its back). */
function raster({ q, w }, f, dot) {
  const [ax, ay, az, bx, by, bz, cx, cy, cz] = q.subarray(f * 9, f * 9 + 9);
  const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (Math.abs(area) < 1e-6) return 0;
  for (let y = Math.ceil(Math.min(ay, by, cy)); y <= Math.max(ay, by, cy); y += 1)
    for (let x = Math.ceil(Math.min(ax, bx, cx)); x <= Math.max(ax, bx, cx); x += 1) {
      const u = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / area;
      const v = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / area;
      if (u >= 0 && v >= 0 && u + v <= 1) dot(y * w + x, az + u * (bz - az) + v * (cz - az));
    }
  return area;
}

/** Add one view to the counts. */
function look(p, pass, d, step, out) {
  const pic = project(p, d, step);
  const near = new Float32Array(pic.w * pic.h).fill(-Infinity);
  const who = new Int32Array(pic.w * pic.h).fill(-1);
  const count = (f, area, n) => ((area > 0 ? out.front : out.back)[f] += n);
  const areas = new Float64Array(pass.length);
  pass.forEach((kind, f) => {
    if (kind !== 0) return;
    areas[f] = raster(pic, f, (at, z) => {
      if (z <= near[at] + 1e-5) return;
      near[at] = z;
      who[at] = f;
    });
  });
  who.forEach((f) => f >= 0 && count(f, areas[f], 1));
  // glass hides nothing, but the body hides glass
  pass.forEach((kind, f) => {
    if (kind !== 1) return;
    let n = 0;
    const area = raster(pic, f, (at, z) => (n += z > near[at] ? 1 : 0));
    count(f, area, n);
  });
}

const job = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const bytes = Buffer.from(job.p, "base64");
const p = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
const pass = Buffer.from(job.pass, "base64");
const out = { front: new Float32Array(pass.length), back: new Float32Array(pass.length) };
views().forEach((d) => look(p, pass, d, job.step, out));
const text = (a) => Buffer.from(a.buffer).toString("base64");
fs.writeFileSync(process.argv[3], JSON.stringify({ front: text(out.front), back: text(out.back) }));
