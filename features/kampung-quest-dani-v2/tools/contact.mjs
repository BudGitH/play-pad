/* eslint-disable max-lines-per-function -- dev-only: the page function must be self-contained */
/* global KQ */
// Dev-only: where Dani v2 touches the world in each pose (mm above the ground): the lowest skinned point, and
// which bone it belongs to; the underside of the seat; hands and forehead in the prayer poses.
import { chromium } from "playwright";
import { figureScripts, launchArgs } from "../../kampung-quest-playability/figures/audit-lib.mjs";

const BASE = "http://localhost:5611";
const b = await chromium.launch(launchArgs());
const page = await b.newPage();
await page.goto(BASE + "/games/kampung-quest/assets/audio/azan_license.txt");
await page.setContent(`<!doctype html><body>${figureScripts(BASE).join("")}</body>`, {
  waitUntil: "load",
});
const rows = await page.evaluate(() => {
  const F = KQ.Figures;
  const g = F.build(F.CAST.hero);
  const rig = g.userData.rig;
  F.dressHuman(rig, F.DANI, null);
  F.wearDani(rig);
  F.setHeadPiece(rig, F.DANI.head);
  const m = rig.daniBody;
  const { position: pos, skinIndex, skinWeight } = m.geometry.attributes;
  const names = F.DaniBodyData.bones;
  const bone = [];
  for (let i = 0; i < pos.count; i += 1) {
    const w = [0, 1, 2, 3].map((c) => skinWeight.array[i * 4 + c]);
    bone.push(names[skinIndex.array[i * 4 + w.indexOf(Math.max(...w))]]);
  }
  const p = new THREE.Vector3();
  const lowOf = () => {
    g.updateMatrixWorld(true);
    m.skeleton.update();
    const low = {};
    for (let i = 0; i < pos.count; i += 1) {
      const y = m.boneTransform(i, p.fromBufferAttribute(pos, i)).y;
      const k = bone[i].replace(/[LR]$/, "");
      if (low[k] === undefined || y < low[k]) low[k] = y;
    }
    return low;
  };
  const mm = (v) => Math.round(v * 1000);
  const out = F.POSE_NAMES.map((n) => {
    F.pose(rig, n, 0.3, 1);
    const l = lowOf();
    return (
      n +
      " " +
      Object.keys(l)
        .map((k) => k + ":" + mm(l[k]))
        .join(" ")
    );
  });
  F.pose(rig, "sit", 0, 1);
  const l = lowOf();
  out.push(
    `seat: underside ${mm(Math.min(l.hips, l.leg))}, seatDrop ${mm(F.seatDrop(rig))}, root ${mm(rig.root.position.y)}`,
  );
  return out;
});
console.log(rows.join("\n"));
await b.close();
