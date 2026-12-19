/* eslint-disable max-lines-per-function, no-undef -- the in-page code runs in the browser, one long probe */
// Clip probe for the humanoid people: samples every animation clip at 10 phases for each body kind and
// measures how far the arms / hands sink into the torso, pelvis and skirt, and how far a skirted thigh
// sticks out through its bell. Numbers are in cm (a grown-up is ~170 cm = ~1.07 figure units).
// Usage: node features/kampung-quest-characters/clip-probe.mjs [--json out.json] [--sheet out.png]
//   PW_CHROMIUM_PATH=<chromium> (optional)   the game is served by tools/serve.mjs on PW_PORT (default 5871)
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const arg = (k) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : null;
};
const PORT = process.env.PW_PORT || "5871";
const BASE = `http://localhost:${PORT}`;
const CM = 160; // figure units -> cm (a 1.07 unit adult is ~1.7 m)

const server = spawn("node", ["tools/serve.mjs", PORT], { cwd: root, stdio: "ignore" });
await new Promise((r) => setTimeout(r, 1200));
const html = readFileSync(path.join(root, "games/kampung-quest/index.html"), "utf8");
const KEEP = /^(three\.min\.js|js\/(data|sim|figures)\/)/;
const tags = [...html.matchAll(/<script src="([^"]+)"/g)]
  .map((m) => m[1])
  .filter((s) => KEEP.test(s))
  .map((s) => `<script src="${BASE}/games/kampung-quest/${s}"></script>`)
  .join("\n");
const browser = await chromium.launch({
  executablePath: process.env.PW_CHROMIUM_PATH || undefined,
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--no-sandbox",
  ],
});
const page = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
await page.goto(BASE + "/games/kampung-quest/assets/audio/azan_license.txt");
await page.setContent(`<!doctype html><html><body style="margin:0">${tags}</body></html>`, {
  waitUntil: "load",
});

const all = await page.evaluate((CM) => {
  const F = KQ.Figures;
  const H = F.HShape;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const POSES = [
    "idle",
    "walk",
    "run",
    "wave",
    "talk",
    "carry",
    "eat",
    "sit",
    "sit_doa",
    "takbir",
    "qiyam",
    "ruku",
    "itidal",
    "sujud",
    "julus",
    "salam_r",
    "salam_l",
    "doa",
    "wudu_hands",
    "wudu_face",
  ];
  /** body kinds: id -> spec (cast ids plus a crowd-style robe wearer that keeps the full stride) */
  const kinds = {};
  F.CAST_IDS.filter((i) => i !== "hero").forEach((id) => (kinds[id] = F.CAST[id]));

  /** Interpolated ellipse [rx, rz, z0] of a ring table at height y, or null outside it. */
  function section(rings, y) {
    for (let i = 1; i < rings.length; i += 1) {
      const a = rings[i - 1];
      const b = rings[i];
      if (y >= a.y && y <= b.y && b.y > a.y) {
        const t = (y - a.y) / (b.y - a.y);
        return [
          a.rx + (b.rx - a.rx) * t,
          a.rz + (b.rz - a.rz) * t,
          (a.z || 0) + ((b.z || 0) - (a.z || 0)) * t,
        ];
      }
    }
    return null;
  }
  /** Signed distance (figure units, negative inside) of a local point to an elliptical loft. */
  function sd(rings, p) {
    const s = section(rings, p.y);
    if (!s || s[0] < 1e-4) return Infinity;
    const zz = p.z - s[2];
    const nd = Math.hypot(p.x / s[0], zz / s[1]);
    const grad = Math.hypot(p.x / (s[0] * s[0]), zz / (s[1] * s[1])) / Math.max(nd, 1e-6);
    return (nd - 1) / Math.max(grad, 1e-6);
  }
  function envelope(rig) {
    const d = rig.dims;
    const fem = F.isFemaleSpec(rig.spec);
    const tor = H.torsoRings(d, fem, F.HBodyLOD.cast).filter((r) => r.rx > 1e-4);
    const pel = H.pelvisRings(d, fem, F.HBodyLOD.cast).filter((r) => r.rx > 1e-4);
    const env = [
      { node: rig.torso, rings: tor, name: "torso" },
      { node: rig.hips, rings: pel, name: "pelvis" },
    ];
    if (rig.spec.skirt && H.skirtRows) {
      const rows = H.skirtRows(rig.spec, d)
        .slice()
        .sort((a, b) => a[0] - b[0]);
      env.push({
        node: rig.hips,
        rings: rows.map((r) => ({ y: r[0], rx: r[1], rz: r[2] })),
        name: "skirt",
      });
    }
    return env;
  }
  const lerp = (a, b, t) => a.clone().lerp(b, t);
  function samples(rig) {
    const k = rig.dims.limb;
    const out = [];
    ["L", "R"].forEach((s) => {
      const sh = rig["arm" + s].getWorldPosition(V());
      const el = rig["fore" + s].getWorldPosition(V());
      const wr = rig["hand" + s].getWorldPosition(V());
      const tip = rig["hand" + s].localToWorld(V(0, -0.058, 0));
      for (let i = 3; i <= 5; i += 1)
        out.push({
          p: lerp(sh, el, i / 5),
          r: 0.036 * k - 0.004 * (i / 5) * k,
          tag: "arm" + s + "-upper",
        });
      for (let i = 1; i <= 5; i += 1)
        out.push({
          p: lerp(el, wr, i / 5),
          r: 0.027 * k - 0.006 * (i / 5) * k,
          tag: "arm" + s + "-fore",
        });
      for (let i = 0; i <= 3; i += 1)
        out.push({ p: lerp(wr, tip, i / 3), r: 0.019 * k, tag: "hand" + s });
    });
    return out;
  }
  /** Skirted thigh panels vs the bell: how far the panel's outer skin is outside the bell (cm). */
  function thighBell(rig, env) {
    const bell = env.find((e) => e.name === "skirt");
    if (!bell) return 0;
    const k = rig.dims.limb;
    let worst = 0;
    ["L", "R"].forEach((s) => {
      const hip = rig["leg" + s].getWorldPosition(V());
      const kn = rig["knee" + s].getWorldPosition(V());
      for (let i = 1; i <= 5; i += 1) {
        const t = i / 5;
        const p = bell.node.worldToLocal(lerp(hip, kn, t));
        const g = (rig.spec.skirt && rig.spec.skirt.lower ? 0.098 : 0.088) * k * 0.66;
        const panel = 0.066 * k + (g - 0.066 * k) * Math.pow(t, 1.25);
        const dist = sd(bell.rings, p);
        if (dist !== Infinity && dist + panel > worst) {
          worst = dist + panel;
        }
      }
    });
    return worst * CM;
  }
  function measure(rig) {
    rig.group.updateMatrixWorld(true);
    const env = envelope(rig);
    let worst = 0;
    let where = "";
    samples(rig).forEach((smp) => {
      env.forEach((e) => {
        const dist = sd(e.rings, e.node.worldToLocal(smp.p.clone()));
        if (dist === Infinity) return;
        const clip = smp.r * 0.8 - dist;
        if (clip * CM > worst) {
          worst = clip * CM;
          where = smp.tag + "/" + e.name;
        }
      });
    });
    return { arm: Math.max(0, worst), where, thigh: Math.max(0, thighBell(rig, env)) };
  }
  const rows = [];
  Object.keys(kinds).forEach((id) => {
    const g = F.build(id);
    const rig = g.userData.rig;
    POSES.forEach((pose) => {
      let arm = 0,
        thigh = 0,
        where = "",
        phase = 0;
      for (let i = 0; i < 10; i += 1) {
        const ph = i / 10;
        F.pose(rig, pose, ph, 1);
        const m = measure(rig);
        if (m.arm > arm) {
          arm = m.arm;
          where = m.where;
          phase = ph;
        }
        if (/^(idle|walk|run|wave|talk|carry)$/.test(pose)) thigh = Math.max(thigh, m.thigh); // a seated skirt drapes over the lap on purpose
      }
      rows.push({ id, pose, arm: +arm.toFixed(2), where, phase, thigh: +thigh.toFixed(2) });
    });
  });
  return rows.concat(beardRows());

  /** Beard vertices (head piece facial hair) against the torso / pelvis loft, for head turns and nods. */
  function beardRows() {
    const out = [];
    const POSES_B = [
      "idle",
      "walk",
      "run",
      "talk",
      "sit",
      "ruku",
      "sujud",
      "julus",
      "doa",
      "takbir",
    ];
    const TURNS = [
      [0, 0],
      [1.05, 0],
      [-1.05, 0],
      [0, 0.2],
      [0, -0.45],
    ]; // yaw +-60 deg, a nod of 11 deg down, 26 deg up, on top of the pose
    Object.keys(kinds).forEach((id) => {
      const fac = kinds[id].head && kinds[id].head.facial;
      if (!fac) return;
      const geo = F.humanFacialHair(fac);
      const pos = geo.attributes.position;
      const g = F.build(id);
      const rig = g.userData.rig;
      POSES_B.forEach((pose) => {
        TURNS.forEach(([yaw, nod]) => {
          let worst = 0;
          let headWorst = 0; // the skin of the head itself: the beard may not sink further than that
          for (let i = 0; i < 10; i += 1) {
            F.pose(rig, pose, i / 10, 1);
            rig.head.rotation.y += yaw;
            rig.head.rotation.x += nod;
            rig.group.updateMatrixWorld(true);
            const env = envelope(rig);
            const sink = (att, step, bound) => {
              for (let v = 0; v < att.count; v += step) {
                const w = rig.head.localToWorld(V(att.getX(v), att.getY(v), att.getZ(v)));
                env.forEach((e) => {
                  const dist = sd(e.rings, e.node.worldToLocal(w.clone()));
                  if (dist !== Infinity) bound(-dist * CM);
                });
              }
            };
            sink(pos, 2, (c) => (worst = Math.max(worst, c)));
            sink(
              rig.head.geometry.attributes.position,
              3,
              (c) => (headWorst = Math.max(headWorst, c)),
            );
          }
          out.push({
            id,
            pose: "beard:" + pose + "@" + yaw + "/" + nod,
            arm: +Math.max(0, worst - headWorst).toFixed(2),
            skin: +headWorst.toFixed(2),
            thigh: 0,
            beard: true,
          });
        });
      });
    });
    return out;
  }
}, CM);

const result = all.filter((r) => !r.beard);
const beards = all.filter((r) => r.beard);
const LIM = 1.0;
const bad = result.filter((r) => r.arm > LIM || r.thigh > LIM);
const worstByPose = {};
result.forEach((r) => {
  worstByPose[r.pose] = Math.max(worstByPose[r.pose] || 0, r.arm);
});
console.log(`samples: ${result.length} (spec x pose, 10 phases each)`);
console.log("worst arm/hand sink-in (cm) by pose:", JSON.stringify(worstByPose));
console.log(
  `over 1.0 cm: ${bad.length}  | mean arm ${(result.reduce((a, r) => a + r.arm, 0) / result.length).toFixed(2)} cm | max arm ${Math.max(...result.map((r) => r.arm)).toFixed(2)} cm | max thigh-through-skirt ${Math.max(...result.map((r) => r.thigh)).toFixed(2)} cm`,
);
const seen = {};
result.forEach((r) => {
  if (!seen[r.pose] || r.arm > seen[r.pose].arm) seen[r.pose] = r;
});
console.log("worst per pose:");
Object.values(seen)
  .filter((r) => r.arm > LIM)
  .forEach((r) =>
    console.log(`  ${r.pose.padEnd(10)} ${r.id.padEnd(15)} ${r.arm} cm ${r.where} @${r.phase}`),
  );
bad
  .sort((a, b) => Math.max(b.arm, b.thigh) - Math.max(a.arm, a.thigh))
  .slice(0, 8)
  .forEach((r) =>
    console.log(
      `  ${r.id.padEnd(16)} ${r.pose.padEnd(10)} arm ${String(r.arm).padStart(5)} (${r.where} @${r.phase}) thigh ${r.thigh}`,
    ),
  );
const beardWorst = beards.reduce((a, r) => (r.arm > a.arm ? r : a), { arm: 0 });
console.log(
  `beard vs body: ${beards.length} (figure x pose x head turn/nod, 10 phases) | worst sink-in beyond the head's own skin ${beardWorst.arm} cm ${beardWorst.id || ""} ${beardWorst.pose || ""}`,
);
if (beardWorst.arm > 1.0) process.exitCode = 1;
if (arg("--json")) writeFileSync(arg("--json"), JSON.stringify(all, null, 1));
if (arg("--sheet")) {
  await page.evaluate(() => {
    const F = KQ.Figures;
    const kinds = [
      "hawker_ali",
      "imam_hakim",
      "makcik_siti",
      "dr_nurul",
      "nenek",
      "kid_irfan",
      "kid_aisyah",
    ];
    const cols = [
      ["walk", 0.25],
      ["walk", 0.75],
      ["run", 0.25],
      ["talk", 0.3],
      ["wave", 0.25],
      ["ruku", 0.2],
    ];
    const cw = 230,
      ch = 300,
      W = cw * cols.length,
      Hh = ch * kinds.length;
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    r.setSize(W, Hh);
    r.outputEncoding = THREE.sRGBEncoding;
    r.setClearColor(0xbfe0f5);
    r.setScissorTest(true);
    document.body.innerHTML = "";
    document.body.appendChild(r.domElement);
    const scene = new THREE.Scene();
    scene.environment = F.makeEnv(r);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 0.8));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(-2, 3, 4);
    scene.add(sun);
    const figs = kinds.map((id) => {
      const g = F.build(id);
      scene.add(g);
      return g;
    });
    figs.forEach((g, ri) =>
      cols.forEach((c, ci) => {
        figs.forEach((o) => (o.visible = o === g));
        F.pose(g.userData.rig, c[0], c[1], 1);
        g.rotation.y = 0.7;
        const x = ci * cw,
          y = Hh - (ri + 1) * ch;
        const cam = new THREE.PerspectiveCamera(24, cw / ch, 0.1, 50);
        cam.position.set(0, 0.6, 4.4);
        cam.lookAt(0, 0.52, 0);
        r.setViewport(x, y, cw, ch);
        r.setScissor(x, y, cw, ch);
        r.render(scene, cam);
      }),
    );
  });
  await page.setViewportSize({ width: 1380, height: 2100 });
  await page.screenshot({ path: arg("--sheet"), clip: { x: 0, y: 0, width: 1380, height: 2100 } });
}
await browser.close();
server.kill();
