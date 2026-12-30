// Shared in-page probe for the block hero (tests/kampung-quest-block-hero.spec.mjs and the lab in
// features/kampung-quest-new-rides/tools/): builds him, poses him, and measures how deep one solid piece is in another.
// How it measures: every piece is (nearly) convex, so its shape is held as the furthest extent in 400 directions; a
// point of another piece is as deep inside as its distance to the nearest of those planes. This does not use the boxes
// the game itself keeps the arms clear with. Dev-only, no assertions of its own.
/* eslint-disable max-lines-per-function -- in-page measuring code reads best in one piece */

/** Browser-side: installs window.__bp (run through page.evaluate, so it must stay self-contained). */
export function installBlockProbe() {
  const { THREE, KQ } = window;
  const F = KQ.Figures;
  const v = new THREE.Vector3();
  const DIRS = Array.from({ length: 400 }, function (_, i) {
    const y = 1 - (2 * (i + 0.5)) / 400;
    const a = i * Math.PI * (3 - Math.sqrt(5));
    const r = Math.sqrt(1 - y * y);
    return new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a));
  });
  "x y z"
    .split(" ")
    .forEach((k) =>
      [1, -1].forEach((s) => DIRS.push(new THREE.Vector3().setComponent("xyz".indexOf(k), s))),
    );

  /** A figure in the block hero's body. */
  const build = function (ihram) {
    const group = F.build(Object.assign({}, F.CAST.hero, { undressed: true }));
    const { rig } = group.userData;
    F.wearBlock(rig, ihram);
    F.refreshRig(rig);
    F.pose(rig, "idle", 0, 1);
    return { group, rig };
  };

  const hulls = {};
  /** The points of a piece (its barrels and pegs left out) and its extents. */
  const hull = function (rig, k) {
    if (hulls[k]) return hulls[k];
    const { position, color } = rig[k].geometry.attributes;
    const groove = F.trueLin(F.BlockShape.COLOURS.groove).r;
    const pts = [];
    for (let i = 0; i < position.count; i += 1)
      if (Math.abs(color.getX(i) - groove) > 0.004) pts.push(new THREE.Vector3().fromBufferAttribute(position, i)); // prettier-ignore
    const far = DIRS.map((d) => Math.max(...pts.map((p) => p.dot(d))));
    return (hulls[k] = { pts, far });
  };

  /** How deep (figure units) the points of piece a, those `keep` lets through, are inside piece b. */
  const deep = function (rig, a, b, keep) {
    const A = hull(rig, a);
    const B = hull(rig, b);
    const m = rig[b].matrixWorld.clone().invert().multiply(rig[a].matrixWorld);
    let most = 0;
    A.pts.forEach(function (p) {
      if (keep && !keep(p)) return;
      v.copy(p).applyMatrix4(m);
      let least = Infinity;
      for (let i = 0; i < DIRS.length && least > most; i += 1)
        least = Math.min(least, B.far[i] - v.dot(DIRS[i]));
      most = Math.max(most, least);
    });
    return most;
  };

  const PX = F.BlockShape.PX;
  /** Arms are looked at beyond the shoulder, which sits against the body. */
  const beyond = (p) => p.y < -30 * PX;
  /** The knee is a hinge: what lies near its axle is meant to turn inside its neighbour. */
  const PAIRS = [];
  ["L", "R"].forEach(function (s) {
    ["head", "torso", "legL", "legR", "kneeL", "kneeR"].forEach(function (b) {
      PAIRS.push(["arm" + s, b, beyond], ["hand" + s, b], [b, "hand" + s]);
    });
    PAIRS.push(["knee" + s, "torso"], ["torso", "knee" + s]);
  });
  PAIRS.push(
    ["legL", "legR", (p) => p.y < 0], // above the axle both are under the body
    ["kneeL", "kneeR"],
    ["kneeL", "legR"],
    ["kneeR", "legL"],
  );
  PAIRS.push(["armL", "armR", beyond], ["handL", "handR"], ["head", "torso", (p) => p.y > 10 * PX]);

  /** The deepest pairs of a posed rig, in millimetres. */
  const clips = function (rig) {
    rig.group.updateMatrixWorld(true);
    return PAIRS.map(([a, b, keep]) => ({ pair: a + "-" + b, mm: deep(rig, a, b, keep) * 1570 }))
      .filter((c) => c.mm > 1)
      .sort((x, y) => y.mm - x.mm);
  };

  /** The lowest point of each piece above the group's floor, in metres. */
  const low = function (rig, k) {
    rig.group.updateMatrixWorld(true);
    const floor = rig.group.position.y;
    return Math.min(...hull(rig, k).pts.map((p) => v.copy(p).applyMatrix4(rig[k].matrixWorld).y)) - floor; // prettier-ignore
  };

  /** A picture with every pose at four phases, and a line for each pose. */
  const sheet = function (names, yaw) {
    const { rig, group } = build();
    const list = names || Object.keys(F.POSES);
    const W = 210;
    const H = 230;
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.setSize(W, H);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#b9bccb");
    scene.add(new THREE.HemisphereLight("#ffffff", "#8a8f9f", 0.75), group);
    const sun = new THREE.DirectionalLight("#ffffff", 0.75);
    sun.position.set(-1.5, 3, 2.5);
    scene.add(sun);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshLambertMaterial({ color: "#a2a7ba" })); // prettier-ignore
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
    const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 20);
    cam.position.set(Math.sin(yaw) * 3.7, 1.25, Math.cos(yaw) * 3.7);
    cam.lookAt(0, 0.62, 0);
    const COLS = 8;
    const sheetCanvas = document.createElement("canvas");
    sheetCanvas.width = W * COLS;
    sheetCanvas.height = H * Math.ceil((list.length * 4) / COLS);
    const c = sheetCanvas.getContext("2d");
    c.font = "13px sans-serif";
    const report = [];
    let n = 0;
    list.forEach(function (name) {
      const worst = {};
      let [lo, hi] = [9, -9];
      for (let i = 0; i < 24; i += 1) {
        F.pose(rig, name, i / 24, 1);
        clips(rig).forEach((q) => (worst[q.pair] = Math.max(worst[q.pair] || 0, q.mm)));
        const y = Math.min(...["kneeL", "kneeR", "legL", "legR"].map((k) => low(rig, k)));
        [lo, hi] = [Math.min(lo, y), Math.max(hi, y)];
        if (i % 6) continue;
        renderer.render(scene, cam);
        const [x, yy] = [(n % COLS) * W, Math.floor(n / COLS) * H];
        c.drawImage(renderer.domElement, x, yy);
        c.fillText(name + " " + i / 24, x + 6, yy + 16);
        n += 1;
      }
      const bad = Object.entries(worst).sort((a, b) => b[1] - a[1]).slice(0, 5); // prettier-ignore
      report.push(name + " low " + lo.toFixed(3) + ".." + hi.toFixed(3) + " | " + bad.map(([k, m]) => k + " " + m.toFixed(0)).join(", ")); // prettier-ignore
    });
    return { png: sheetCanvas.toDataURL(), report };
  };

  /**
   * Every pose at twelve phases: what breaks a limit, as readable lines. o = {clip (mm), sole (m), carried (the names
   * of the poses in which something else than his feet carries him, as a pattern)}.
   */
  const sweep = function ({ clip, sole, carried }) {
    const { rig } = build();
    const PARTS = "head torso armL armR foreL foreR handL handR legL legR kneeL kneeR".split(" ");
    const at = Object.fromEntries(PARTS.map((k) => [k, rig[k].position.clone()]));
    const flies = new RegExp(carried);
    const out = [];
    Object.keys(F.POSES).forEach(function (name) {
      for (let i = 0; i < 12; i += 1) {
        F.pose(rig, name, i / 12, 1);
        const tell = (what) => out.push(`${name} ${i}/12: ${what}`);
        window.__bp
          .clips(rig)
          .forEach((c) => c.mm > clip && tell(`${c.pair} ${c.mm.toFixed(1)} mm`));
        PARTS.forEach(function (k) {
          if (rig[k].position.distanceTo(at[k]) > 1e-6) tell(k + " left its joint");
          if (Math.abs(rig[k].scale.x - 1) + Math.abs(rig[k].scale.y - 1) > 1e-6)
            tell(k + " is stretched");
        });
        // hinges: an elbow does not exist, a knee turns one way only
        if (Math.abs(rig.kneeL.rotation.y) + Math.abs(rig.kneeL.rotation.z) > 1e-6)
          tell("the knee twists");
        if (rig.kneeL.rotation.x < -1e-6 || rig.kneeR.rotation.x < -1e-6)
          tell("a knee bends forward");
        if (flies.test(name)) continue;
        const low = Math.min(...["kneeL", "kneeR", "legL", "legR"].map((k) => low(rig, k)));
        if (Math.abs(low) > sole) tell(`soles at ${(low * 1000).toFixed(1)} mm`);
      }
    });
    return out;
  };

  window.__bp = { build, clips, low, sheet, sweep };
}
