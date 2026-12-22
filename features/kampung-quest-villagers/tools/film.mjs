/* eslint-disable max-lines-per-function -- dev-only: the page function must be self-contained */
/* global KQ */
// Dev-only: the film of how a villager is made, drawn by the game's own figure code. JPEG frames for ffmpeg.
// Usage: node tools/serve.mjs 5611 & then
//   PW_CHROMIUM_PATH=... node features/kampung-quest-villagers/tools/film.mjs <frames-dir> <part>/<parts> [step]
//   ffmpeg -framerate 24 -i <frames-dir>/f%05d.jpg -c:v libx264 -crf 20 -pix_fmt yuv420p out.mp4
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { figureScripts, launchArgs } from "../../kampung-quest-playability/figures/audit-lib.mjs";

const BASE = "http://localhost:5611";
const [dir, share = "0/1", step = "1"] = process.argv.slice(2);
const [part, parts] = share.split("/").map(Number);
mkdirSync(dir, { recursive: true });
const b = await chromium.launch(launchArgs());
const page = await b.newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(BASE + "/games/kampung-quest/assets/audio/azan_license.txt");
await page.setContent(`<!doctype html><body>${figureScripts(BASE).join("")}</body>`, {
  waitUntil: "load",
});
const total = await page.evaluate(async () => {
  const F = KQ.Figures;
  const [W, H] = [1280, 720];
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(W, H);
  r.outputEncoding = THREE.sRGBEncoding;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdfe7f5);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x998877, 0.75));
  const sun = new THREE.DirectionalLight(0xffffff, 0.55);
  sun.position.set(2, 3, 3);
  scene.add(sun);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshBasicMaterial({ color: 0xcdd8ea }),
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const blobMat = new THREE.MeshBasicMaterial({
    color: 0x55647c,
    transparent: true,
    opacity: 0.22,
  });
  const cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 60);
  const c = document.createElement("canvas");
  [c.width, c.height] = [W, H];
  const ctx = c.getContext("2d");
  const FIRST = {
    ling: "kurung",
    samad: "jacket",
    adi: "kite",
    tokwan: "baju",
    veer: "blue",
    faiz: "argyle",
    suri: "flower",
    hadi: "raglan",
    bakri: "vest",
    zaki: "red",
  };
  const IDS = Object.keys(FIRST);
  const LOOKS = IDS.map((id) => [
    id,
    Object.keys(F.VILLAGERS).filter((k) => k.startsWith(id + "_")),
  ]);
  const figs = {};
  const shadow = (g, w = 0.26) => {
    const s = new THREE.Mesh(new THREE.CircleGeometry(w, 24), blobMat);
    s.rotation.x = -Math.PI / 2;
    s.position.y = 0.004;
    g.add(s);
    return g;
  };
  const make = (key, tag = "") => {
    if (figs[key + tag]) return figs[key + tag];
    const g = F.build(F.VILLAGERS[key]);
    F.mergeRig(g);
    return (figs[key + tag] = shadow(g));
  };
  const dani = F.build(F.CAST.hero);
  F.dressHuman(dani.userData.rig, F.DANI, null);
  F.wearDani(dani.userData.rig);
  F.setHeadPiece(dani.userData.rig, F.DANI.head);
  F.mergeRig(dani);
  await new Promise((ok) => setTimeout(ok, 700));
  shadow(dani);
  /** A figure in a pose, turned, at a place. */
  const show = (g, pose, phase, yaw, x = 0, z = 0) => {
    F.pose(g.userData.rig, pose, ((phase % 1) + 1) % 1, 1);
    g.rotation.y = yaw;
    g.position.set(x, 0, z);
    scene.add(g);
  };
  const look = (d, y = 0.72, up = 0.35, x = 0) => {
    cam.position.set(x, y + up, d);
    cam.lookAt(x, y, 0);
  };
  const smooth = (v) => {
    const k = Math.max(0, Math.min(1, v));
    return k * k * (3 - 2 * k);
  };

  // ---- the making: shared body, bent to the person, dressed piece by piece, coloured
  const clay = new THREE.MeshStandardMaterial({ color: 0xb9a48e, roughness: 0.9 });
  const cloth = new THREE.MeshStandardMaterial({ color: 0x5f7fb0, roughness: 0.9 });
  const flat = JSON.parse(JSON.stringify(F.VillagerBuilds.hadi));
  Object.assign(flat, {
    y: F.VillagerMesh.KNOTS.y.slice(),
    arm: F.VillagerMesh.KNOTS.arm.slice(1),
  });
  ["wide", "front", "back", "headWide", "headFront", "headBack", "armFat"].forEach(
    (k) => (flat[k] = flat[k].map(() => 1)),
  );
  Object.assign(flat, { leg: 1, foot: 1, stance: 1, ear: 1, earUp: 0 });
  const mix = (a, z, k) =>
    Array.isArray(a) ? a.map((v, i) => v + (z[i] - v) * k) : a + (z - a) * k;
  const between = (id, k) => {
    const to = F.VillagerBuilds[id];
    const out = Object.assign({}, to);
    Object.keys(flat).forEach((n) => {
      if (typeof flat[n] !== "boolean" && to[n] !== undefined) out[n] = mix(flat[n], to[n], k);
    });
    return out;
  };
  const raw = (build, wear, dressed) => {
    const m = F.VillagerMesh.compose(build, wear);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(m.position, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(m.normal, 3));
    g.setIndex(m.index);
    const zones = F.VillagerKit.zones;
    const isSkin = (i) => /^(skin|ear|face)$/.test(zones[m.zone[i]]);
    const [skin, rest] = [[], []];
    for (let i = 0; i < m.index.length; i += 3)
      (isSkin(m.index[i]) ? skin : rest).push(m.index[i], m.index[i + 1], m.index[i + 2]);
    g.setIndex(skin.concat(rest));
    g.addGroup(0, skin.length, 0);
    g.addGroup(skin.length, rest.length, 1);
    void dressed;
    return new THREE.Mesh(g, [clay, cloth]);
  };
  const wire = (mesh) => {
    const l = new THREE.LineSegments(
      new THREE.WireframeGeometry(mesh.geometry),
      new THREE.LineBasicMaterial({ color: 0x33507a, transparent: true, opacity: 0.35 }),
    );
    return l;
  };
  let temp = [];
  const stage = (o, yaw, x) => {
    o.rotation.y = yaw;
    o.position.x = x;
    scene.add(o);
    temp.push(o);
  };
  const making = (id, n) => {
    const spec = F.VILLAGERS[id + "_" + FIRST[id]];
    const wear = spec.villager.wear;
    const yaw = 0.45 * Math.sin(n / 26);
    look(4.6, 0.74, 0.25);
    if (n < 24) {
      const m = raw(between(id, 0), []);
      stage(m, yaw, 0);
      const w = wire(m);
      stage(w, yaw, 0);
      return ["1. One shared body", "The same start for everyone: about 4,200 triangles"];
    }
    if (n < 60) {
      stage(raw(between(id, smooth((n - 24) / 30)), []), yaw, 0);
      return [
        "2. Bent to the person",
        "Height, trunk, head, arms and feet fitted to the traced sheet",
      ];
    }
    if (n < 60 + wear.length * 9) {
      const k = Math.floor((n - 60) / 9) + 1;
      stage(raw(F.VillagerBuilds[id], wear.slice(0, k)), yaw, 0);
      return ["3. Dressed from the wardrobe", wear.slice(0, k).join(" + ")];
    }
    const g = make(spec.id);
    F.setExpression(g.userData.rig, "happy");
    if (n < 60 + wear.length * 9 + 24) {
      F.POSE_PARTS.JOINTS.forEach((j) => g.userData.rig[j].rotation.set(0, 0, 0));
      show(g, "idle", 0, yaw);
      F.POSE_PARTS.JOINTS.forEach((j) => g.userData.rig[j].rotation.set(0, 0, 0));
      g.userData.rig.armL.rotation.z = Math.PI / 2 - 0.1;
      g.userData.rig.armR.rotation.z = 0.1 - Math.PI / 2;
      return ["4. Painted", "Face, prints and shading: one picture, one draw call"];
    }
    show(g, "walk", n / 24, 0.6);
    return ["5. On the game's skeleton", "Walking with the game's own animation"];
  };
  const makingLength = (id) =>
    60 + F.VILLAGERS[id + "_" + FIRST[id]].villager.wear.length * 9 + 24 + 36;

  // ---- line-up beside Iqbal
  const lineup = (n) => {
    const slide = smooth((n - 40) / 200);
    const x = -2.6 + slide * 5.2;
    const all = [dani].concat(IDS.map((id) => make(id + "_" + FIRST[id])));
    all.forEach((g, i) => {
      show(g, "idle", n / 60 + i * 0.13, 0.9 * Math.sin(n / 38), -3.75 + i * 0.75);
    });
    look(5.4, 0.74, 0.3, x);
    return [
      "Beside Iqbal",
      "Iqbal first (untouched), then the ten new people from the sheet, same renderer and light",
    ];
  };
  const wardrobe = (n) => {
    const [, keys] = LOOKS[Math.floor(n / 60)];
    const gap = 0.95;
    keys.forEach((k, i) =>
      show(
        make(k),
        "idle",
        n / 50 + i * 0.2,
        ((n % 60) / 60) * 6.283,
        (i - (keys.length - 1) / 2) * gap,
      ),
    );
    look(keys.length > 4 ? 6 : 5.2, 0.7, 0.3);
    return [F.VILLAGERS[keys[0]].name, "Outfits: " + keys.map((k) => k.split("_")[1]).join(", ")];
  };
  /** A plain stool under a seated figure, its top at the figure's own seat height. */
  const stool = (g, x) => {
    const box = new THREE.Box3();
    const p = new THREE.Vector3();
    g.updateMatrixWorld(true);
    ["legL", "legR"].forEach((j) => box.expandByPoint(g.userData.rig[j].getWorldPosition(p)));
    const top = box.min.y - 0.075;
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.19, top, 20),
      new THREE.MeshStandardMaterial({ color: 0x9c6b3f, roughness: 0.8 }),
    );
    m.position.set(x - 0.04, top / 2, -0.03);
    scene.add(m);
    temp.push(m);
  };
  const MOVES = [
    ["walk", "Walk", 1],
    ["run", "Run", 1.6],
    ["wave", "Wave", 0.8],
    ["talk", "Talk", 0.8],
    ["sit", "Sit", 0.5],
    ["eat", "Eat", 0.6],
    ["carry", "Carry", 1],
    ["takbir", "Prayer: takbir", 0.4],
    ["ruku", "Prayer: ruku", 0.4],
    ["sujud", "Prayer: sujud", 0.4],
    ["julus", "Prayer: sitting", 0.4],
  ].filter((m) => F.POSES[m[0]]);
  const TEAM = [
    ["samad_jacket", "ling_kurung", "adi_kite", "bakri_vest", "suri_flower"],
    ["tokwan_haram", "faiz_haram", "suri_haram", "hadi_haram", "zaki_haram"],
  ];
  const moves = (n) => {
    const [pose, name, rate] = MOVES[Math.floor(n / 48)];
    const team = TEAM[/^Prayer/.test(name) ? 1 : 0];
    team.forEach((k, i) =>
      show(make(k), pose, ((n % 48) / 24) * rate + i * 0.17, 0.75, (i - 2) * 0.95),
    );
    look(6.2, 0.62, 0.35);
    if (pose === "sit" || pose === "eat") team.forEach((k, i) => stool(make(k), (i - 2) * 0.95));
    return [name, "All ten use the same skeleton and the game's animations"];
  };
  const FACES = ["happy", "blink", "surprised", "sad", "talk", "wink", "laugh"];
  const faces = (n) => {
    const f = FACES[Math.floor(n / 14) % FACES.length];
    ["ling_kurung", "samad_jacket", "veer_blue", "bakri_vest", "zaki_red"].forEach((k, i) => {
      const g = make(k);
      F.setExpression(g.userData.rig, f);
      show(g, "idle", n / 60, 0.2, (i - 2) * 0.62);
    });
    look(4.6, 0.9, 0.05);
    return ["Expressions", f];
  };
  // ---- the two heroes, dressed by the game's own wardrobe
  const hero = (who, pick, style) => {
    const key = [who, pick, style].join(" ");
    if (figs[key]) return figs[key];
    const [H, W] = [KQ.Sim.Hero, who === "girl" ? KQ.Sim.Hero.GIRL : KQ.Sim.Wardrobe];
    const g = F.build("hero");
    const { rig } = g.userData;
    const f = W.fill(Object.assign({}, W.DEFAULT, pick === "ihram" ? {} : { wear: pick }));
    const ihram = pick === "ihram";
    if (who === "girl") {
      F.dressHero(rig, ihram ? H.ihramSpec() : W.specFor(f), F.HERO_GIRL);
      F.setHeadPiece(rig, ihram ? H.ihramHead() : H.headFor({ gender: "girl", style }, f));
    } else {
      F.dressHero(rig, ihram || W.isDefault(f) ? null : W.specFor(f));
      F.setIhram(rig, ihram);
      const own = W.isDefault(f) ? F.CAST.hero.head : W.headFor(f);
      F.setHeadPiece(rig, ihram ? F.IHRAM_HEAD.none : own);
    }
    F.mergeRig(g);
    return (figs[key] = shadow(g));
  };
  const BOY = KQ.Sim.Wardrobe.OUTFITS.map((o) => ["boy", o.id]).concat([["boy", "ihram"]]);
  const STYLES = KQ.Sim.Hero.STYLES.map((x) => x.id);
  const GIRL = KQ.Sim.Hero.GIRL.OUTFITS.map((o, i) => ["girl", o.id, STYLES[i % STYLES.length]]);
  GIRL.push(["girl", "ihram", STYLES[0]]);
  const HERO_TIME = 80;
  const heroes = (all, name) => (n) => {
    const page = Math.floor(n / HERO_TIME);
    const some = all.slice(page * 5, page * 5 + 5);
    some.forEach((a, i) => {
      const x = (i - (some.length - 1) / 2) * 0.95;
      show(hero(...a), "idle", n / 50 + i * 0.2, ((n % HERO_TIME) / HERO_TIME) * 6.283, x);
    });
    look(6.9, 0.72, 0.3);
    return [
      name,
      some
        .map((a) => a[1].replace("_", " ") + (a[2] ? " + " + a[2].replace("_", " ") : ""))
        .join(", "),
    ];
  };

  // ---- everybody else: the neighbours one by one, then the crowd
  const CAST = Object.keys(F.CAST).filter((id) => id !== "hero");
  const cast = (n) => {
    const x = 1.6 + n / 14;
    CAST.forEach(function (id, i) {
      if (Math.abs(i * 0.9 - x) > 3.6) return;
      if (!figs[id]) {
        figs[id] = shadow(F.build(F.CAST[id]));
        F.mergeRig(figs[id]);
      }
      show(figs[id], "idle", n / 60 + i * 0.13, 0.5 * Math.sin(n / 40 + i), i * 0.9);
    });
    look(5.6, 0.86, 0.3, x);
    const mid = F.CAST[CAST[Math.min(CAST.length - 1, Math.round(x / 0.9))]];
    return ["The neighbours, guides, helpers and families: all new", mid.name || ""];
  };
  const kit = F.CrowdKit.create(scene, 80);
  const PEOPLE = Array.from({ length: 48 }, (_, i) => {
    const seed = ["tawaf:", "pray:", "tawaf:tour3:", "street:"][i % 4] + i;
    if (i < 24) return KQ.Sim.Crowd.outfit("film:" + i, ["adult", "elder", "kid", "teen"][i % 4]);
    const code = ["ihram", "thobe", "ihram", "mix"][i % 4];
    return KQ.Sim.Crowd.PilgrimDress.dress(KQ.Sim.Crowd.outfit(seed, "any"), seed, code);
  });
  const crowd = (n) => {
    F.CrowdKit.begin(kit);
    PEOPLE.slice(n < 100 ? 0 : 24, n < 100 ? 24 : 48).forEach((f, i) => {
      const [col, row] = [i % 8, Math.floor(i / 8)];
      F.CrowdKit.add(kit, {
        ...{ x: (col - 3.5) * 0.95 + (row % 2) * 0.4, y: 0, z: -row * 1.3 },
        ...{ heading: 0.5, scale: f.scale, girth: f.girth, pose: "walk", kid: f.kid },
        ...{ phase: n / 30 + i * 0.17, outfit: f, prop: null },
      });
    });
    F.CrowdKit.end(kit);
    kit.group.visible = true;
    look(8.4, 0.7, 1.6);
    return [
      "The crowd on the street and in the holy cities",
      "Same people, lighter copies: men, women, children, elders",
    ];
  };
  const PALMS = [
    ["qiyam", "Prayer: qiyam, hands folded on the chest"],
    ["ruku", "Prayer: ruku, hands on the knees"],
    ["sujud", "Prayer: sujud, palms flat on the mat"],
    ["julus", "Prayer: julus, palms flat on the thighs"],
    ["doa", "Doa: palms together, tilted to the face"],
  ];
  const palms = (n) => {
    const [pose, name] = PALMS[Math.floor(n / 75)];
    const team = [
      hero("boy", "baju_melayu"),
      hero("girl", "abaya", "hijab"),
      figs.makcik_siti,
      figs.atuk,
    ];
    const turn = 0.75 + 0.8 * smooth((n % 75) / 70);
    team.forEach((g, i) => show(g, pose, n / 120 + i * 0.1, turn, (i - 1.5) * 1.05));
    look(6, 0.55, 0.45);
    return [name, "The same for everyone: the wrists follow the mat, the lap or the face"];
  };
  const running = (n) => {
    [
      hero("boy", "classic"),
      hero("girl", "tracksuit", "ponytail"),
      make("bakri_vest"),
      make("adi_kite"),
    ].forEach((g, i) =>
      show(g, n < 90 ? "run" : "wave", n / (n < 90 ? 19 : 34) + i * 0.17, 0.8, (i - 1.5) * 1.05),
    );
    look(5.2, 0.7, 0.35);
    return n < 90
      ? ["Run", "Softer bounce"]
      : ["Say hi", "The arm keeps clear of the head and hair"];
  };
  const card = (title, sub) => (n) => {
    const all = [
      hero("boy", "classic"),
      hero("girl", "kurung", "hijab"),
      make("bakri_vest"),
      make("samad_jacket"),
      make("ling_kurung"),
    ];
    all.forEach((g, i) => show(g, "wave", n / 34 + i * 0.1, 0, (i - 2) * 0.8));
    look(5.2, 0.9, 0.2);
    return [title, sub];
  };
  const scenes = [
    [
      60,
      card(
        "Kampung Quest: everyone remade",
        "Drawn by the game's own code; only Iqbal keeps his own model",
      ),
    ],
    ...["tokwan", "bakri"].map((id) => [makingLength(id), (n) => making(id, n)]),
    [240, lineup],
    [600, wardrobe],
    [HERO_TIME * Math.ceil(BOY.length / 5), heroes(BOY, "The boy hero, every outfit")],
    [
      HERO_TIME * Math.ceil(GIRL.length / 5),
      heroes(GIRL, "The girl hero, every outfit and head style"),
    ],
    [Math.round((CAST.length * 0.9 - 3) * 14), cast],
    [200, crowd],
    [180, running],
    [PALMS.length * 75, palms],
    [4 * 48, (n) => moves(n + 3 * 48)],
    [98, faces],
  ];
  window.kqFrame = (n) => {
    let k = n;
    const s = scenes.find(([len]) => (k < len ? true : ((k -= len), false)));
    const words = s[1](k);
    scene.updateMatrixWorld(true);
    r.render(scene, cam);
    ctx.drawImage(r.domElement, 0, 0);
    ctx.fillStyle = "rgba(20,32,56,.82)";
    ctx.fillRect(0, H - 84, W, 84);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 30px sans-serif";
    ctx.fillText(words[0], 32, H - 46);
    ctx.font = "20px sans-serif";
    ctx.fillText(words[1], 32, H - 17);
    kit.group.visible = false;
    temp.forEach((o) => {
      scene.remove(o);
      o.geometry.dispose();
    });
    temp = [];
    scene.children.filter((o) => o.isGroup && o !== kit.group).forEach((o) => scene.remove(o));
    return c.toDataURL("image/jpeg", 0.92);
  };
  return scenes.reduce((a, s) => a + s[0], 0);
});
if (part === 0) console.log("frames", total);
for (let n = part * Number(step); n < total; n += parts * Number(step)) {
  const url = await page.evaluate((k) => window.kqFrame(k), n);
  writeFileSync(
    `${dir}/f${String(n).padStart(5, "0")}.jpg`,
    Buffer.from(url.split(",")[1], "base64"),
  );
}
await b.close();
