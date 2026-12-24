/* ============================================================================
 * FILE: crowd-stores.js
 * PURPOSE: Puts people in the shops (KQ.Game.CrowdStores): a shopkeeper at every store and stall of the
 *          register (KQ.Stores) doing a fitting job (wok, dough, serving, till, stacking, cutting hair,
 *          sewing), and customers browsing, queueing or sitting in the barber's chair, by time of day. The
 *          shutters (one merged mesh per opening-hours class, drawn only while shut) come down at night and
 *          block the front. Everything is a crowd slot of the one instanced kit: no new draw calls.
 * BUSINESS CONTEXT: "stores must be populated with actual furniture and people depending on the stalls".
 * DEPENDENCIES: world/store-reg.js (the register), crowd-zones.js (clear), crowd-members.js (poses, outfits),
 *   figures/crowd-worker-poses.js, KQ.Sim.Crowd.
 * HOW TO TEST: tests/kampung-quest-stores.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const SC = () => KQ.Sim.Crowd;
  const region = () => (KQ.region === "haramain" ? "haramain" : "kampung");

  /** One crowd slot per staff / customer spot of every store of this region. */
  function build(world) {
    const out = [];
    KQ.Stores.list(region()).forEach(function (rec) {
      [
        ["staff", rec.staff],
        ["guest", rec.guests],
      ].forEach(function (g) {
        g[1].forEach(function (w, i) {
          out.push(slotOf(rec, g[0], w, i, world));
        });
      });
    });
    return out;
  }

  /** The slot of one spot (the spot's fields plus what the people code needs). */
  function slotOf(rec, who, w, i, world) {
    const id = "store:" + rec.id + ":" + who + ":" + i;
    const slot = {
      id,
      kind: "store",
      x: w.x,
      z: w.z,
      y: w.sit ? w.y : world.heightAt(w.x, w.z) + (w.lift || 0),
      heading: w.heading,
      lift: w.lift || 0,
      group: "store:" + rec.id,
      index: i,
      rec,
      store: {
        who,
        role: w.role || "guest",
        poses: w.poses || ["wait"],
        prop: w.prop || null,
        every: w.every || 12,
        p: w.p === undefined ? 1 : w.p,
        female: w.female,
      },
    };
    if (w.sit) Object.assign(slot, { sit: true, size: 1 });
    return slot;
  }

  /** Should this spot be occupied at this game minute? Staff while open; customers by how busy shops are. */
  function active(slot, minute) {
    if (!KQ.Stores.isOpen(slot.rec, minute)) return false;
    if (slot.store.who === "staff") return true;
    return SC().slotActive(slot.id, SC().occupancy("shop", minute) * slot.store.p, minute);
  }

  /** The pose a store person holds right now (alternating through the spot's poses). */
  function pose(m, clock) {
    const s = m.slot.store;
    if (s.poses.length === 1) return s.poses[0];
    const k = Math.floor((clock + m.t) / s.every);
    return s.poses[Math.floor(SC().hash01(m.id + ":" + k) * s.poses.length) % s.poses.length];
  }

  /** Work clothes by role: a coloured top and dark trousers; a cook's cap; in the Haramain a white thobe. */
  const UNIFORM = {
    cook: ["#e8742c", "#3b3f4a"],
    drinks: ["#2a7fc4", "#3b3f4a"],
    clerk: ["#e23b3b", "#2f3540"],
    barber: ["#1d2330", "#2f3540"],
    clinic: ["#1a8c7a", "#f4f1e8"],
    tailor: ["#7a4fc2", "#3b3f4a"],
  };

  /** The outfit of a store person (a stable look per slot and shift). */
  function outfit(slot, seed) {
    const s = slot.store;
    const staff = s.who === "staff";
    const o = SC().outfit(
      seed,
      staff ? "adult" : "any",
      staff && s.role === "vendor" ? false : s.female,
    );
    if (!staff) return o;
    if (s.role === "vendor") return thobe(o);
    const u = UNIFORM[s.role] || UNIFORM.clerk;
    Object.assign(o, {
      top: u[0],
      legs: u[1],
      skirt: false,
      shorts: false,
      kid: false,
      age: "adult",
    });
    if (!o.female && s.role === "cook") Object.assign(o, { head: "cap", headColour: u[0] });
    if (o.female) o.legs = u[1];
    return o;
  }

  /** The clothes of somebody who cooks or sells: the stall's colour and a cap; in the holy cities a white thobe. */
  function workwear(seed, colour) {
    if (region() === "haramain") return thobe(SC().outfit(seed, "adult", false));
    const o = SC().outfit(seed, "adult");
    const more = { top: colour, legs: "#3b3f4a", skirt: false, shorts: false, long: false };
    if (!o.female) Object.assign(more, { head: "cap", headColour: colour });
    return Object.assign(o, more);
  }

  /** A shopkeeper of the holy cities: a long white thobe and a white cap or head cloth. */
  function thobe(o) {
    const cloth = SC().hash01(o.top + o.skin) < 0.5;
    return Object.assign(o, {
      top: "#f6f3ea",
      legs: "#f6f3ea",
      long: true,
      skirt: false,
      shorts: false,
      kid: false,
      female: false,
      age: "adult",
      head: cloth ? "ghutra" : "kopiah",
      headColour: "#fbfaf5",
    });
  }

  /* ---- shutters: one merged mesh per opening-hours class, shown only while the stores of the class are shut ---- */

  const state = { groups: [], world: null };

  /** Make the shutter meshes and (switched-off) colliders for this region's stores; called once from Crowd.create. */
  function init(world) {
    if (state.world === world) return;
    state.world = world;
    state.groups = [];
    const byHours = {};
    KQ.Stores.list(region()).forEach(
      (r) =>
        r.shutter && (byHours[r.hours.join("-")] = (byHours[r.hours.join("-")] || []).concat(r)),
    );
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.55,
      metalness: 0.45,
    });
    Object.keys(byHours).forEach((k) => state.groups.push(makeGroup(world, byHours[k], mat)));
  }

  /** The shutter mesh and colliders of the stores that share one set of hours. */
  function makeGroup(world, stores, mat) {
    const B = new KQ.WorldParts.Batch({}, null);
    const colliders = stores.map(function (r) {
      const s = r.shutter;
      const y0 = world.heightAt((s.x0 + s.x1) / 2, s.z) || 0.1;
      B.aabb("m", s.x0, y0, s.z - 0.04, s.x1, s.y1, s.z + 0.04, 0xaeb4ba);
      for (let y = y0 + 0.2; y < s.y1; y += 0.22)
        B.aabb("m", s.x0, y, s.z + 0.04, s.x1, y + 0.05, s.z + 0.07, 0x959ca3);
      B.aabb("m", s.x0, s.y1 - 0.1, s.z - 0.07, s.x1, s.y1, s.z + 0.1, 0x7d848b);
      const box = { minX: s.x0, maxX: s.x1, minZ: s.z - 0.1, maxZ: s.z + 0.12, kind: "shutter" };
      const c = Object.assign({}, box);
      world.colliders.push(c);
      return { c, box };
    });
    const meshes = B.build({ m: mat }, world.group);
    meshes.forEach((m) => {
      m.visible = false;
      m.castShadow = false;
      m.name = "storeShutters";
    });
    const g = { hours: stores[0].hours, meshes, colliders, closed: null };
    setClosed(g, false);
    return g;
  }

  /** Show or hide a group's shutters, and arm or disarm their colliders. */
  function setClosed(g, closed) {
    g.closed = closed;
    g.meshes.forEach((m) => (m.visible = closed));
    g.colliders.forEach(function (e) {
      const b = closed ? e.box : { minX: 1e6, maxX: 1e6 + 1, minZ: 1e6, maxZ: 1e6 + 1 };
      Object.assign(e.c, b);
    });
  }

  /** Per frame: close the shutters of every group whose hours are over (cheap: only acts on a change). */
  function tick(minute) {
    state.groups.forEach(function (g) {
      const h = (((minute % 1440) + 1440) % 1440) / 60;
      const closed = !(h >= g.hours[0] && h < g.hours[1]);
      if (closed !== g.closed) setClosed(g, closed);
    });
  }

  G.CrowdStores = { build, active, pose, outfit, workwear, init, tick };
})((window.KQ = window.KQ || {}));
