/* ============================================================================
 * FILE: props.mjs
 * PURPOSE: In-game builders for pictures that need something put in front of the camera: a
 *          neighbour for a portrait, Mimi, balloons, the runaway trolley, a camera held on a
 *          vehicle or an animal where it stands.
 * NOTE: Every function here is sent to the page as text, so each one must stand on its own.
 * ========================================================================== */
/* global KQ, __kq */

/**
 * A neighbour moved to `at` [x, z], facing `yaw`, smiling into a camera that frames head and
 * shoulders. `lift` raises the floor, `dist` is the camera's distance.
 */
function portrait(spec, id, { at, yaw = 0, dist = 2.3, fov = 16, rise = 0.02, lift = 0 }) {
  const S = KQ.Game.S;
  Object.values(S.npcs.byId).forEach((o) => (o.group.visible = false));
  const a = S.npcs.byId[id];
  const g = a.group;
  const y = S.world.heightAt(at[0], at[1]) + lift;
  g.visible = true;
  g.matrixWorldAutoUpdate = true;
  a.rig.still = false; // a resting neighbour keeps her old bone matrices otherwise
  g.position.set(at[0], y, at[1]);
  g.rotation.set(0, yaw, 0);
  g.scale.setScalar(1);
  KQ.Figures.pose(a.rig, "idle", 1);
  KQ.Figures.setExpression(a.rig, "happy");
  g.children.forEach((c) => c.isSprite && (c.visible = false));
  g.updateMatrixWorld(true);
  const head = a.rig.head.getWorldPosition(new THREE.Vector3());
  const look = [at[0], head.y + rise, at[1]];
  const eye = [at[0] + Math.sin(yaw) * dist, look[1] + 0.04, at[1] + Math.cos(yaw) * dist];
  return { eye, look, fov };
}

/** Mimi (the game's own cat) standing at `at` [x, z], turned to `yaw`. */
function cat(spec, at, yaw) {
  const S = KQ.Game.S;
  const m = KQ.Game.Collectibles.catMesh();
  m.position.set(at[0], S.world.heightAt(at[0], at[1]) - 0.04, at[1]);
  m.rotation.y = yaw;
  m.name = "shot-prop";
  S.scene.add(m);
  return null;
}

/** Party balloons at the given [x, z] spots, without the catching rings. */
function balloons(spec, spots) {
  const all = spots.map((p, i) => i);
  KQ.Game.CourseLook.things("balloon", spots, all, 1, 0.3);
  KQ.Game.S.scene.traverse((o) => {
    if (o.isMesh && o.geometry.type === "RingGeometry") o.visible = false;
  });
  return null;
}

/** The runaway shopping trolley at `at` [x, z], heading `yaw`. */
function trolley(spec, at, yaw) {
  KQ.Game.CourseLook.trolley({ x: at[0], z: at[1], moving: true }, yaw);
  return null;
}

/** The MRT train standing in station `id` with its doors open, the hero (unseen) up on the platform. */
function mrt(spec, id) {
  const S = KQ.Game.S;
  S.player.pos.set(spec.eye[0], spec.eye[1] - 1.2, spec.eye[2]);
  S.world.train.stopAt(id);
  __kq.step(100, true);
  __kq.step(16);
  S.player.group.visible = false;
  return null;
}

/** The cable car's cabin hung at [x, y, z], turned to `yaw`. */
function cabin(spec, at, yaw) {
  const g = KQ.Game.S.scene.getObjectByName("cableCabin");
  g.position.set(...at);
  g.rotation.y = yaw;
  g.visible = true;
  g.updateMatrixWorld(true);
  return null;
}

/** The pilgrims' shuttle (white, as game/shuttle.js paints it) waiting at [x, z], nose to `yaw`. */
function shuttle(spec, at, yaw) {
  const S = KQ.Game.S;
  const mesh = KQ.Figures.Vehicles.build("bus", 0xf2f3f1, { lhd: true });
  mesh.group.name = "shot-prop";
  mesh.group.position.set(at[0], S.world.heightAt(at[0], at[1]), at[1]);
  mesh.group.rotation.y = yaw;
  S.scene.add(mesh.group);
  return null;
}

/** Muzdalifah's stony ground: the game's own pebbles, many of them, round [x, z]. */
function pebbles(spec, at) {
  const S = KQ.Game.S;
  const stone = S.collect.pebbles[0].mesh;
  const tones = [0x8d8578, 0xa89a86, 0x6f6a63];
  const coats = tones.map(() => stone.children[0].material.clone());
  coats.forEach((m, i) => m.color.setHex(tones[i]));
  for (let i = 0; i < 70; i++) {
    const m = stone.clone();
    const r = 0.21 * Math.sqrt(i);
    const x = at[0] + Math.cos(i * 2.4) * r;
    const z = at[1] + Math.sin(i * 2.4) * r;
    m.position.set(x, stone.position.y + 0.01, z);
    m.scale.setScalar(0.8 + (i % 5) * 0.25);
    m.children[0].material = coats[i % 3];
    m.visible = true;
    m.traverse((o) => (o.matrixAutoUpdate = o.matrixWorldAutoUpdate = true)); // hidden ones rest
    m.name = "shot-prop";
    S.scene.add(m);
  }
  return null;
}

/** The source of window.__props: the builders by name. */
export const PROPS = `window.__props = { portrait: ${portrait}, cat: ${cat}, balloons: ${balloons}, trolley: ${trolley}, mrt: ${mrt}, cabin: ${cabin}, shuttle: ${shuttle}, pebbles: ${pebbles} };`;
