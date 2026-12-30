// Shared in-page probe for Kampung Quest seating (tests/kampung-quest-seating.spec.mjs and the contact-sheet
// script): put any character on any seat, then measure how much of its body mesh is inside the furniture, the
// floor, the table or the bed, and how far its thighs float over the seat top. Dev-only, no assertions of its own.
//
// How it measures (exact, no guessed furniture boxes): every triangle of the real scene meshes inside a small box
// round the seat is gathered once (the seat's own furniture, the table, the floor, the bed, the duvet; the
// figures, the crowd, dish props and see-through glass are left out). Every vertex of the posed figure is then
// tested against the nearest triangle: behind its face = inside the furniture, and by how deep. The part of the
// body (thigh, torso, head ...) comes from the rig's own joint names, so the report says WHAT clips.
// A person on a seat is placed with the game's own function (`KQ.Figures.SeatFit` when it exists, the old
// "seat top less the seat drop" formula otherwise), so the same probe measures before and after a fix.
/* eslint-disable max-lines-per-function -- in-page measuring code reads best in one piece */
import { fileURLToPath } from "node:url";

const CROWD_POINTS = fileURLToPath(new URL("./kq-crowd-points.js", import.meta.url));

/** The page-side probe: installs `window.__sp` (run through `page.evaluate`, so it must stay self-contained). */
export function installSeatProbe() {
  const KQ = window.KQ;
  const G = KQ.Game;
  const F = KQ.Figures;
  const S = () => G.S;
  const PARTS = [
    "hips",
    "legL",
    "legR",
    "kneeL",
    "kneeR",
    "torso",
    "head",
    "armL",
    "armR",
    "foreL",
    "foreR",
    "handL",
    "handR",
  ];
  const rigs = {};
  const kits = {};

  // ------------------------------------------------------------------ triangles of the furniture
  const visibleChain = (o) => {
    for (let p = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  };
  const skipped = (o) => {
    for (let p = o; p; p = p.parent) {
      const n = p.name || "";
      if (p.userData && p.userData.seatProbe) return true;
      if (
        n.indexOf("figure-") === 0 ||
        /^home-home_/.test(n) ||
        n === "crowd" ||
        n.indexOf("prop-") === 0
      )
        return true;
    }
    const m = o.material;
    return Boolean(m && (m.opacity < 0.6 || m.side === window.THREE.BackSide));
  };

  /** Push every triangle of mesh `o` (given its world matrix) that overlaps the box into `out`. */
  function meshTriangles(o, mw, box, out) {
    const g = o.geometry;
    const pos = g.attributes.position;
    const ix = g.index;
    const n = ix ? ix.count : pos.count;
    const v = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    const e = mw.elements;
    for (let t = 0; t + 2 < n; t += 3) {
      let lo0 = 1e9;
      let lo1 = 1e9;
      let lo2 = 1e9;
      let hi0 = -1e9;
      let hi1 = -1e9;
      let hi2 = -1e9;
      for (let k = 0; k < 3; k += 1) {
        const i = ix ? ix.getX(t + k) : t + k;
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const wx = e[0] * x + e[4] * y + e[8] * z + e[12];
        const wy = e[1] * x + e[5] * y + e[9] * z + e[13];
        const wz = e[2] * x + e[6] * y + e[10] * z + e[14];
        v[k * 3] = wx;
        v[k * 3 + 1] = wy;
        v[k * 3 + 2] = wz;
        lo0 = Math.min(lo0, wx);
        hi0 = Math.max(hi0, wx);
        lo1 = Math.min(lo1, wy);
        hi1 = Math.max(hi1, wy);
        lo2 = Math.min(lo2, wz);
        hi2 = Math.max(hi2, wz);
      }
      if (hi0 < box[0] || lo0 > box[3] || hi1 < box[1] || lo1 > box[4]) continue;
      if (hi2 < box[2] || lo2 > box[5]) continue;
      out.push(v.slice());
    }
  }

  /** All scene triangles overlapping `box` = [x0, y0, z0, x1, y1, z1] (arrays of 9 world numbers). */
  function gather(box) {
    const T = window.THREE;
    const out = [];
    const scene = S().scene;
    scene.updateMatrixWorld(true);
    const bb = new T.Box3();
    const mine = new T.Box3(
      new T.Vector3(box[0], box[1], box[2]),
      new T.Vector3(box[3], box[4], box[5]),
    );
    const m = new T.Matrix4();
    scene.traverse((o) => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      if (!visibleChain(o) || skipped(o)) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      if (o.isInstancedMesh) {
        for (let i = 0; i < o.count; i += 1) {
          o.getMatrixAt(i, m);
          m.premultiply(o.matrixWorld);
          bb.copy(o.geometry.boundingBox).applyMatrix4(m);
          if (bb.intersectsBox(mine)) meshTriangles(o, m, box, out);
        }
        return;
      }
      bb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
      if (bb.intersectsBox(mine)) meshTriangles(o, o.matrixWorld, box, out);
    });
    return out;
  }

  // ------------------------------------------------------------------ geometry maths
  /** Signed distance of point p to the nearest of the triangles within `reach` (negative = behind the face). */
  function signedNear(p, tris, reach) {
    let best = null;
    let bd = reach * reach;
    for (let i = 0; i < tris.length; i += 1) {
      const t = tris[i];
      const c = closestOnTri(p, t);
      const dx = p[0] - c[0];
      const dy = p[1] - c[1];
      const dz = p[2] - c[2];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bd) {
        bd = d2;
        best = { t, c, dx, dy, dz };
      }
    }
    if (!best) return null;
    const t = best.t;
    const ux = t[3] - t[0];
    const uy = t[4] - t[1];
    const uz = t[5] - t[2];
    const wx = t[6] - t[0];
    const wy = t[7] - t[1];
    const wz = t[8] - t[2];
    let nx = uy * wz - uz * wy;
    let ny = uz * wx - ux * wz;
    let nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const side = best.dx * nx + best.dy * ny + best.dz * nz;
    const dist = Math.sqrt(bd);
    // behind the face only when the offset runs along the normal: at an edge or a corner the sign is ambiguous
    // (a point above a tapered drum is NOT inside it), so it counts as outside
    const inside = side < 0 && -side > 0.85 * dist;
    return { sd: inside ? -dist : dist, n: [nx, ny, nz], at: best.c };
  }

  /** The closest point of triangle t (9 numbers) to p (Ericson, Real-Time Collision Detection 5.1.5). */
  function closestOnTri(p, t) {
    const ax = t[0];
    const ay = t[1];
    const az = t[2];
    const abx = t[3] - ax;
    const aby = t[4] - ay;
    const abz = t[5] - az;
    const acx = t[6] - ax;
    const acy = t[7] - ay;
    const acz = t[8] - az;
    const apx = p[0] - ax;
    const apy = p[1] - ay;
    const apz = p[2] - az;
    const d1 = abx * apx + aby * apy + abz * apz;
    const d2 = acx * apx + acy * apy + acz * apz;
    if (d1 <= 0 && d2 <= 0) return [ax, ay, az];
    const bpx = p[0] - t[3];
    const bpy = p[1] - t[4];
    const bpz = p[2] - t[5];
    const d3 = abx * bpx + aby * bpy + abz * bpz;
    const d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) return [t[3], t[4], t[5]];
    const vc = d1 * d4 - d3 * d2;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) {
      const v = d1 / (d1 - d3);
      return [ax + abx * v, ay + aby * v, az + abz * v];
    }
    const cpx = p[0] - t[6];
    const cpy = p[1] - t[7];
    const cpz = p[2] - t[8];
    const d5 = abx * cpx + aby * cpy + abz * cpz;
    const d6 = acx * cpx + acy * cpy + acz * cpz;
    if (d6 >= 0 && d5 <= d6) return [t[6], t[7], t[8]];
    const vb = d5 * d2 - d1 * d6;
    if (vb <= 0 && d2 >= 0 && d6 <= 0) {
      const w = d2 / (d2 - d6);
      return [ax + acx * w, ay + acy * w, az + acz * w];
    }
    const va = d3 * d6 - d5 * d4;
    if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
      const w = (d4 - d3) / (d4 - d3 + (d5 - d6));
      return [t[3] + (t[6] - t[3]) * w, t[4] + (t[7] - t[4]) * w, t[5] + (t[8] - t[5]) * w];
    }
    const den = 1 / (va + vb + vc);
    const v = vb * den;
    const w = vc * den;
    return [ax + abx * v + acx * w, ay + aby * v + acy * w, az + abz * v + acz * w];
  }

  /** The highest upward-facing surface at or below y + slack straight under (x, z), or null. */
  function topBelow(x, y, z, tris, slack) {
    let top = null;
    for (let i = 0; i < tris.length; i += 1) {
      const t = tris[i];
      const ux = t[3] - t[0];
      const uy = t[4] - t[1];
      const uz = t[5] - t[2];
      const wx = t[6] - t[0];
      const wy = t[7] - t[1];
      const wz = t[8] - t[2];
      const ny = uz * wx - ux * wz;
      if (ny <= 1e-9) continue; // not facing up
      const d = ux * wz - uz * wx; // = -ny, the xz area
      if (Math.abs(d) < 1e-12) continue;
      const px = x - t[0];
      const pz = z - t[2];
      const a = (px * wz - pz * wx) / d;
      const b = (ux * pz - uz * px) / d;
      if (a < 0 || b < 0 || a + b > 1) continue;
      const hy = t[1] + a * uy + b * wy;
      if (hy <= y + slack && (top === null || hy > top)) top = hy;
    }
    return top;
  }

  // ------------------------------------------------------------------ figures
  /** Spec of a probe character: a cast id, or a crowd body ("crowd_adult" / "crowd_kid"). */
  function rigOf(id) {
    if (rigs[id]) return rigs[id];
    if (id === "block") {
      // the block hero: solid pieces on the hero's rig
      const own = F.build(Object.assign({}, F.CAST.hero, { undressed: true }));
      F.wearBlock(own.userData.rig);
      own.userData.seatProbe = true;
      S().scene.add(own);
      return (rigs[id] = own.userData.rig);
    }
    const v2 = id === "dani_v2"; // the skinned body, worn on the hero's rig as the game does
    const spec =
      id === "hero_girl"
        ? F.HERO_GIRL
        : F.HUMAN_HEROES[id] || F.VILLAGERS[id] || F.CAST[v2 ? "hero" : id];
    const group = F.build(spec);
    const rig = group.userData.rig;
    if (v2) {
      F.dressHuman(rig, F.DANI, null);
      F.wearDani(rig);
      F.setHeadPiece(rig, F.DANI.head);
    }
    group.userData.seatProbe = true;
    S().scene.add(group);
    rigs[id] = rig;
    return rig;
  }

  /** The joint-name of the rig part that owns object o (hair and hats count as the head). */
  function partOf(o, rig) {
    for (let p = o; p; p = p.parent) {
      if (PARTS.indexOf(p.name) !== -1 && rig[p.name] === p) return p.name;
      if (p === rig.group) break;
    }
    return "other";
  }

  /** Every vertex of a skinned body as drawn (world), with the part of its heaviest bone (a foot = its shin). */
  function skinnedPoints(rig, mesh, step, bones) {
    const p = new window.THREE.Vector3();
    const { position: pos, skinIndex, skinWeight } = mesh.geometry.attributes;
    mesh.skeleton.update();
    const out = [];
    for (let i = 0; i < pos.count; i += step) {
      const w = [0, 1, 2, 3].map((c) => skinWeight.array[i * 4 + c]);
      const bone = bones[skinIndex.array[i * 4 + w.indexOf(Math.max(...w))]];
      mesh.boneTransform(i, p.fromBufferAttribute(pos, i)).applyMatrix4(mesh.matrixWorld);
      out.push([p.x, p.y, p.z, bone.replace("foot", "knee")]);
    }
    return out;
  }

  /** Every vertex of a posed cast rig (world), with the body part it belongs to. */
  function rigPoints(rig, step) {
    rig.group.updateMatrixWorld(true);
    const out = F.isDaniV2(rig)
      ? skinnedPoints(rig, rig.daniBody, step, F.DaniBodyData.bones)
      : rig.villagerBody
        ? skinnedPoints(rig, rig.villagerBody, step, F.VillagerKit.bones)
        : [];
    rig.group.traverse((o) => {
      if (!o.isMesh || !o.visible || !o.geometry || skipped0(o)) return;
      const pos = o.geometry.attributes.position;
      const part = partOf(o, rig);
      const e = o.matrixWorld.elements;
      for (let i = 0; i < pos.count; i += step) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        out.push([
          e[0] * x + e[4] * y + e[8] * z + e[12],
          e[1] * x + e[5] * y + e[9] * z + e[13],
          e[2] * x + e[6] * y + e[10] * z + e[14],
          part,
        ]);
      }
    });
    return out;
  }
  const skipped0 = (o) =>
    (o.name || "").indexOf("prop-") === 0 ||
    o.isSkinnedMesh || // a body: counted once, as it is drawn
    o.geometry.userData.measureOnly ||
    o.isSprite ||
    o.isPoints;

  /** Vertices of one crowd person drawn by a one-person CrowdKit (parts and the body they belong to). */
  function crowdPoints(spec, seat, pose, step) {
    const key = "kit";
    if (!kits[key]) {
      kits[key] = F.CrowdKit.create(S().scene, 1);
      kits[key].group.userData.seatProbe = true;
    }
    const kit = kits[key];
    const { x, y, z, heading } = placeOf(spec, seat, pose);
    const { scale, kid, outfit } = spec;
    F.CrowdKit.begin(kit);
    F.CrowdKit.add(kit, { x, y, z, heading, scale, pose, phase: 0.3, kid, outfit, prop: null });
    F.CrowdKit.end(kit);
    kit.group.updateMatrixWorld(true);
    return window.KQCrowd.posed(kit).flatMap((m) => m.points.filter((_, i) => i % step === 0));
  }

  // ------------------------------------------------------------------ placing a person
  /** Where (and how) a character sits on a seat: the game's own function, or the old formula. */
  function placeOf(spec, seat, pose) {
    if (F.SeatFit && F.SeatFit.at) return F.SeatFit.at(spec.rig || spec, seat, pose);
    const floor = pose === "sit_cross" || seat.pose === "sit_cross" || Boolean(seat.floor);
    const d = spec.dims || spec.rig.dims;
    const drop = floor ? 0 : (d.hipH - d.legD / 2) * d.scale * (spec.scale || 1);
    return { x: seat.x, y: seat.y - drop, z: seat.z, heading: seat.heading };
  }

  /** Pose a cast rig on a seat exactly like the game does. */
  function sitRig(rig, seat, pose) {
    const spot = placeOf(rig, seat, pose);
    rig.group.position.set(spot.x, spot.y, spot.z);
    rig.group.rotation.set(0, spot.heading, 0);
    rig.group.visible = true;
    rig.root.position.set(0, 0, 0);
    if (F.SeatFit && F.SeatFit.pose) F.SeatFit.pose(rig, seat, pose, 0.3);
    else F.pose(rig, pose, 0.3, 1);
    return spot;
  }

  // ------------------------------------------------------------------ measuring
  /** Clip report of a point cloud against triangles. */
  function measureCloud(points, tris) {
    const byPart = {};
    let worst = { pen: 0, part: "", at: null };
    const near = [];
    // tris near the figure only
    let lo = [1e9, 1e9, 1e9];
    let hi = [-1e9, -1e9, -1e9];
    points.forEach((p) => {
      for (let k = 0; k < 3; k += 1) {
        lo[k] = Math.min(lo[k], p[k]);
        hi[k] = Math.max(hi[k], p[k]);
      }
    });
    tris.forEach((t) => {
      for (let k = 0; k < 3; k += 1) {
        const a = Math.min(t[k], t[3 + k], t[6 + k]);
        const b = Math.max(t[k], t[3 + k], t[6 + k]);
        if (b < lo[k] - 0.06 || a > hi[k] + 0.06) return;
      }
      near.push(t);
    });
    let gap = null;
    let lowGap = null;
    let skirt = 0;
    // A long skirt's bell hangs rigid from the hips, well below the thighs (a pose cannot fold it): it is cloth,
    // so it is reported as `skirt` (how deep it hangs into the seat) and kept out of the clip and rest figures.
    const thighLow = points.reduce(
      (m, p) => (p[3] === "legL" || p[3] === "legR" ? Math.min(m, p[1]) : m),
      1e9,
    );
    points.forEach((p) => {
      const r = signedNear(p, near, 0.3);
      if (p[3] === "hips" && p[1] < thighLow - 0.03) {
        if (r && r.sd < 0) skirt = Math.max(skirt, -r.sd);
        return;
      }
      if (r && r.sd < 0) {
        const pen = -r.sd;
        byPart[p[3]] = Math.max(byPart[p[3]] || 0, pen);
        if (pen > worst.pen) worst = { pen, part: p[3], at: p.slice(0, 3), n: r.n };
      }
      const under = topBelow(p[0], p[1], p[2], near, 0.03);
      if (under !== null && (lowGap === null || p[1] - under < lowGap)) lowGap = p[1] - under;
      if (p[3] === "hips" || p[3] === "legL" || p[3] === "legR") {
        const top = topBelow(p[0], p[1], p[2], near, 0.03);
        if (top !== null) {
          const g = p[1] - top;
          if (gap === null || g < gap) gap = g;
        }
      }
    });
    return {
      clip: worst.pen,
      part: worst.part,
      at: worst.at,
      byPart,
      thighGap: gap,
      lowGap,
      tris: near.length,
    };
  }

  /** The tris of a seat's neighbourhood, cached by seat object. */
  function seatTris(seat) {
    const r = 1.3;
    return gather([seat.x - r, -0.2, seat.z - r, seat.x + r, 1.7, seat.z + r]);
  }

  // ------------------------------------------------------------------ seats
  /** The seat sets of the page: world seats (hawker stools, benches, bus bench) with their kind names. */
  function worldSeats() {
    const list = [];
    const w = S().world;
    const seats = S().npcs.seats;
    const used = new Set();
    w.colliders.forEach((c) => {
      if (c.kind !== "table" && c.kind !== "bench" && c.kind !== "bus-bench") return;
      const cx = (c.minX + c.maxX) / 2;
      const cz = (c.minZ + c.maxZ) / 2;
      const mine = seats.filter((s) => !used.has(s) && Math.hypot(s.x - cx, s.z - cz) < 1.3);
      mine.forEach((s) => used.add(s));
      list.push({ kind: c.kind, cx, cz, seats: mine });
    });
    return list;
  }

  /** One seat of each of the main world kinds (stool at a hawker table, park bench, bus-stop bench). */
  function worldPicks() {
    const sets = worldSeats();
    const pick = (kind) => sets.find((s) => s.kind === kind && s.seats.length > 0);
    const out = [];
    const t = pick("table");
    if (t) t.seats.forEach((s, i) => out.push({ label: "stool" + i, seat: s, group: "stool" }));
    const t2 = sets.filter((s) => s.kind === "table" && s.seats.length > 1)[3];
    if (t2) out.push({ label: "stool-b", seat: t2.seats[1], group: "stool" });
    const b = pick("bench");
    if (b) b.seats.forEach((s, i) => out.push({ label: "bench" + i, seat: s, group: "bench" }));
    const bb = pick("bus-bench");
    if (bb) bb.seats.forEach((s, i) => out.push({ label: "bus" + i, seat: s, group: "busbench" }));
    return out.concat(modelledPicks());
  }

  /** One seat of each kind the modelled world adds: kopi chair, shop sofa, umbrella-table chair, hut bench, the
   * clinic, the barber's chair (PLAY-033). */
  function modelledPicks() {
    // The world hides the small parts of far cells; the furniture has to be there to be measured.
    S().world.group.children.forEach((m) => {
      if (/^batch:/.test(m.name) || m.userData.span) m.visible = true;
    });
    const spots = S().npcs.seats;
    const pick = (label, group, ok) => {
      const seat = spots.find(ok);
      return seat ? [{ label, group, seat }] : [];
    };
    return [].concat(
      pick("kopi", "chair", (s) => s.back === 0.17 && s.table),
      pick("shopsofa", "sofa", (s) => s.front === 0.29 && s.back === 0.24),
      pick("umbrella", "chair", (s) => /^cafe:/.test(s.group || "")),
      pick("hut", "bench", (s) => s.kind === "bench" && s.y > 0.6 && s.front === 0.2),
      clinicPicks(),
      barberPicks(),
    );
  }

  /** The free chair at the barber's, where one sits for a trim. */
  function barberPicks() {
    const rec = window.KQ.ShopSpots && window.KQ.ShopSpots.get("barber");
    return rec ? [{ label: "barberchair", group: "chair", seat: rec.spots.chair.seats[0] }] : [];
  }

  /** The seats of a visit to the doctor: a chair of the waiting room and the couch. */
  function clinicPicks() {
    const rec = window.KQ.ShopSpots && window.KQ.ShopSpots.get("clinic");
    if (!rec) return [];
    return [
      { label: "clinicchair", group: "bench", seat: rec.spots.wait.seats[0] },
      { label: "couch", group: "bench", seat: rec.spots.couch.seats[0] },
    ];
  }

  /** The seats inside the home (needs the home built): chairs, sofa, cushions, sufra places, desk chair. */
  function homeSeats() {
    const h = G.Home.home();
    const m = h.spots.meal;
    const out = [];
    m.seats.forEach((s, i) =>
      out.push({
        label: (s.pose === "sit_cross" ? "sufra" : "chair") + i,
        seat: s,
        group: s.pose === "sit_cross" ? "sufra" : "chair",
      }),
    );
    m.sofa.forEach((s, i) => out.push({ label: "sofa" + i, seat: s, group: "sofa" }));
    m.cushion.forEach((s, i) => out.push({ label: "cushion" + i, seat: s, group: "cushion" }));
    out.push({ label: "desk", group: "desk", seat: h.spots.desk });
    return out;
  }

  /** The bed's lie spot and the pillow, in world coordinates. */
  function bedSpot() {
    const h = G.Home.home();
    return { lie: h.spots.bedLie, home: h };
  }

  // ------------------------------------------------------------------ pictures
  let sheet = null;
  /** Start a contact sheet: a 2d canvas of cols x rows cells. */
  function sheetStart(cols, rows, cw, ch) {
    const c = document.createElement("canvas");
    c.width = cols * cw;
    c.height = rows * ch;
    const x = c.getContext("2d");
    x.fillStyle = "#222";
    x.fillRect(0, 0, c.width, c.height);
    sheet = { c, x, cols, cw, ch, n: 0 };
    return true;
  }

  /** Hide every figure and the crowd except `keep` (rigs) while a picture is taken. */
  function hideOthers(keep) {
    const hid = [];
    S().scene.traverse((o) => {
      const n = o.name || "";
      if (!(n.indexOf("figure-") === 0 || n.indexOf("home-home_") === 0 || n === "crowd")) return;
      if (keep.indexOf(o) !== -1 || !o.visible) return;
      o.visible = false;
      hid.push(o);
    });
    return () => hid.forEach((o) => (o.visible = true));
  }

  /** Draw one cell: the scene seen from `view` = { at:[x,y,z], yaw, pitch, dist, label } into the sheet. */
  function sheetCell(view, keep) {
    const T = window.THREE;
    const cam = new T.PerspectiveCamera(36, sheet.cw / sheet.ch, 0.05, 200);
    const r = view.dist * Math.cos(view.pitch);
    cam.position.set(
      view.at[0] + Math.sin(view.yaw) * r,
      view.at[1] + Math.sin(view.pitch) * view.dist,
      view.at[2] + Math.cos(view.yaw) * r,
    );
    cam.lookAt(view.at[0], view.at[1], view.at[2]);
    const renderer = S().renderer;
    const stage = S().stage;
    const size = renderer.getSize(new T.Vector2());
    const back = hideOthers(keep);
    const homeCut = G.Home && G.Home.home && G.Home.home().cut;
    const cutWas = homeCut ? homeCut.uCut.value : 0;
    if (homeCut) {
      // the dollhouse cut-away, aimed from the figure towards the camera (what the game does indoors)
      const dx = cam.position.x - view.at[0];
      const dz = cam.position.z - view.at[2];
      const len = Math.hypot(dx, dz) || 1;
      homeCut.uHero.value.set(view.at[0], view.at[1], view.at[2]);
      homeCut.uCamDir.value.set(dx / len, dz / len);
      homeCut.uCut.value = 1;
    }
    renderer.render(S().scene, cam);
    if (homeCut) homeCut.uCut.value = cutWas;
    back();
    const i = sheet.n++;
    const dx = (i % sheet.cols) * sheet.cw;
    const dy = Math.floor(i / sheet.cols) * sheet.ch;
    const k = Math.min(size.x / sheet.cw, size.y / sheet.ch);
    const sw = sheet.cw * k;
    const sh = sheet.ch * k;
    sheet.x.drawImage(
      stage,
      (size.x - sw) / 2,
      (size.y - sh) / 2,
      sw,
      sh,
      dx,
      dy,
      sheet.cw,
      sheet.ch,
    );
    sheet.x.fillStyle = "rgba(0,0,0,.6)";
    sheet.x.fillRect(dx, dy, sheet.cw, 14);
    sheet.x.fillStyle = "#fff";
    sheet.x.font = "11px monospace";
    sheet.x.fillText(view.label || "", dx + 3, dy + 11);
    return true;
  }
  const sheetUrl = () => sheet.c.toDataURL("image/png");

  /** Side and front-3/4 views of a seated figure (around its hips). */
  function viewsOf(spot, label, wide) {
    const hy = spot.y + 0.55;
    const d = wide || 2.6;
    return [
      {
        at: [spot.x, hy, spot.z],
        yaw: spot.heading + Math.PI / 2,
        pitch: 0.12,
        dist: d,
        label: label + " side",
      },
      {
        at: [spot.x, hy, spot.z],
        yaw: spot.heading + 0.7,
        pitch: 0.25,
        dist: d,
        label: label + " front",
      },
    ];
  }

  /** The poses a seat kind is used with. */
  const POSES = {
    stool: ["sit", "eat"],
    chair: ["sit", "eat"],
    desk: ["sit"],
    bench: ["sit"],
    busbench: ["sit"],
    sofa: ["sit"],
    cushion: ["sit_cross"],
    sufra: ["sit_cross"],
    floor: ["sit_cross", "sit_legs", "julus"],
  };

  const FLOOR_POSES = ["sit_cross", "sit_legs", "julus", "doa"];
  /** What "resting on it" means: hips / thighs on a seat top, but the lowest part touching the floor for a floor pose. */
  const restGap = (m, pose) => (FLOOR_POSES.indexOf(pose) >= 0 ? m.lowGap : m.thighGap);

  /** Seat a cast figure and measure it; `shot` also draws two views into the open sheet. */
  function runSeat(id, desc, pose, shot) {
    const rig = rigOf(id);
    if (!desc.tris) desc.tris = seatTris(desc.seat);
    const spot = sitRig(rig, desc.seat, pose);
    const m = measureCloud(rigPoints(rig, 2), desc.tris);
    if (shot)
      viewsOf(spot, desc.label + ":" + pose + " " + m.clip.toFixed(3)).forEach((v) =>
        sheetCell(v, [rig.group]),
      );
    rig.group.visible = false;
    return {
      seat: desc.label,
      pose,
      clip: m.clip,
      part: m.part,
      gap: restGap(m, pose),
      byPart: m.byPart,
      at: m.at,
      skirt: m.skirt,
    };
  }

  /** Same for a crowd extra: `kind` is "crowd_adult", "crowd_woman" (long skirt, tudung) or "crowd_kid". */
  function runCrowd(kind, desc, pose, shot) {
    if (!desc.tris) desc.tris = seatTris(desc.seat);
    const kid = kind === "crowd_kid";
    const outfit = KQ.Sim.Crowd.outfit(
      "probe:" + kind,
      kid ? "kid" : "adult",
      kind === "crowd_woman",
    );
    const subject = {
      kid,
      outfit,
      scale: outfit.scale || 1,
    };
    const pts = crowdPoints(subject, desc.seat, pose, 1); // every vertex: a skirt hem has an odd ring count, and every 2nd one missed the lowest line
    const spot = placeOf(subject, desc.seat, pose);
    const m = measureCloud(pts, desc.tris);
    if (shot)
      viewsOf(spot, desc.label + ":" + pose + " " + m.clip.toFixed(3)).forEach((v) =>
        sheetCell(v, [kits.kit.group]),
      );
    return {
      seat: desc.label,
      pose,
      clip: m.clip,
      part: m.part,
      gap: restGap(m, pose),
      byPart: m.byPart,
      at: m.at,
      skirt: m.skirt,
    };
  }

  // ------------------------------------------------------------------ the bed
  /** World triangles of one mesh (all of them). */
  function wholeMesh(o) {
    const out = [];
    o.updateMatrixWorld(true);
    meshTriangles(o, o.matrixWorld, [-1e9, -1e9, -1e9, 1e9, 1e9, 1e9], out);
    return out;
  }

  let bedCache = null;
  /** The bed's furniture triangles (without the sleeping duvet) and the duvet's own. */
  function bedTris() {
    const h = G.Home.home();
    if (bedCache && bedCache.home === h) return bedCache;
    const lie = h.spots.bedLie;
    const was = h.blanket.visible;
    h.sleepLook(true);
    const duvet = wholeMesh(h.blanket);
    h.blanket.visible = false;
    const furniture = gather([lie.x - 2.2, -0.2, lie.z - 1.1, lie.x + 2.2, 1.7, lie.z + 1.1]);
    h.blanket.visible = was;
    bedCache = { home: h, duvet, furniture };
    return bedCache;
  }

  /** Lie a cast figure in the bed (as the Sleep action does) and measure it; the duvet is checked separately. */
  function runBed(id, shot) {
    const h = G.Home.home();
    const rig = rigOf(id);
    const lie = F.SeatFit && F.SeatFit.lie ? F.SeatFit.lie(rig, h.spots.bed) : h.spots.bedLie;
    rig.group.position.set(lie.x, lie.y, lie.z);
    rig.group.rotation.set(0, lie.heading, 0);
    rig.group.visible = true;
    rig.root.position.set(0, 0, 0);
    F.pose(rig, "lie", 0.3, 1);
    if (F.SeatFit && F.SeatFit.duvet) F.SeatFit.duvet(h.blanket, rig);
    h.sleepLook(true);
    const bt = bedTris();
    const pts = rigPoints(rig, 2);
    const m = measureCloud(pts, bt.furniture);
    const duvet = wholeMesh(h.blanket);
    let poke = 0;
    let pokePart = "";
    let covered = 0;
    pts.forEach((p) => {
      const top = topBelow(p[0], 9, p[2], duvet, 0);
      if (top === null) return;
      covered += 1;
      if (p[1] - top > poke) {
        poke = p[1] - top;
        pokePart = p[3];
      }
    });
    if (shot) {
      const at = [lie.x, 0.75, lie.z];
      sheetCell(
        {
          at,
          yaw: Math.PI * 0.95,
          pitch: 0.5,
          dist: 3.2,
          label: "bed top " + m.clip.toFixed(3) + "/" + poke.toFixed(3),
        },
        [rig.group],
      );
      sheetCell({ at, yaw: Math.PI * 0.95, pitch: 0.12, dist: 2.2, label: "bed side" }, [
        rig.group,
      ]);
    }
    rig.group.visible = false;
    h.sleepLook(false);
    return {
      seat: "bed",
      pose: "lie",
      clip: m.clip,
      part: m.part,
      gap: m.thighGap,
      byPart: m.byPart,
      poke,
      pokePart,
      covered,
    };
  }

  const cache = {};
  /** Memoised seat lists, so the (slow) triangle gathering of a seat is done once per page. */
  function seats(which) {
    if (cache[which]) return cache[which];
    let list;
    if (which === "world") list = worldPicks();
    else if (which === "home") list = homeSeats();
    else list = floorSeats();
    cache[which] = list;
    return list;
  }

  /** A bare floor spot (the mosque hall's floor) for cross-legged and kneeling poses. */
  function floorSeats() {
    const w = S().world;
    const poi = w.pois.mosque_hall || w.pois.park;
    const x = poi.pos.x + 0.5;
    const z = poi.pos.z + 0.5;
    return [
      {
        label: "floor",
        group: "floor",
        seat: { x, z, y: w.heightAt(x, z), heading: 0, pose: "sit_cross", floor: true },
      },
    ];
  }

  /** The poses a crowd extra holds on each kind of seat (js/game/crowd-members.js sittingPose, the pilgrims' rest poses). */
  const POSES_CROWD = {
    stool: ["sit", "eat", "sittalk", "sitphone"],
    bench: ["sit", "sitphone", "sittalk"],
    busbench: ["sit", "sitphone"],
    chair: ["sit", "eat"],
    sofa: ["sit"],
    floor: ["sit_legs", "julus", "doa"],
  };

  /** Forget the built rigs (going home hides every street mesh, rigs included; build them again afterwards). */
  function reset() {
    Object.keys(rigs).forEach((k) => {
      S().scene.remove(rigs[k].group);
      delete rigs[k];
    });
    if (kits.kit) S().scene.remove(kits.kit.group);
    delete kits.kit;
    return true;
  }

  window.__sp = {
    reset,
    POSES_CROWD,
    seats,
    rigOf,
    gather,
    rigPoints,
    crowdPoints,
    sitRig,
    placeOf,
    measureCloud,
    seatTris,
    worldPicks,
    homeSeats,
    bedSpot,
    topBelow,
    signedNear,
    runBed,
    bedTris,
    runSeat,
    runCrowd,
    POSES,
    sheetStart,
    sheetCell,
    sheetUrl,
    viewsOf,
    rigs,
  };
  return true;
}

/** Boot the game on a URL, press Start and settle (the same dance as the other Kampung Quest specs). */
export async function bootKq(page, url) {
  await page.goto(url, { timeout: 120_000 });
  await page.waitForFunction(() => window.__kq && window.__kq.loaded, null, { timeout: 120_000 });
  await page.locator("#kqStart").click({ timeout: 120_000 });
  await page.waitForFunction(() => window.__kq.ready, null, { timeout: 60_000 });
  await page.evaluate(() => window.__kq.step(200));
  await page.addScriptTag({ path: CROWD_POINTS });
  await page.evaluate(installSeatProbe);
}
