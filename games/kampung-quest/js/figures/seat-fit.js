// Kampung Quest — fit any body onto any seat. Every rig has its own hip height, thigh length and torso depth
// (the toy, the chibi Dani, the kid and adult humanoids, and the instanced crowd's two bodies), so one
// "seat top less a constant" put some people inside the seat and left others floating. SeatFit measures the
// body itself: it poses a scratch copy of the joints (for a crowd extra, those of the body it wears), reads the
// real mesh vertices, and returns where the figure's origin must go so that
//   - the lowest point of the hips and thighs rests on the seat top (cross-legged / kneeling: the lowest leg point),
//   - the back of the pelvis and torso stops at the seat's backrest (`seat.back`, distance from the seat centre),
//   - the knees stop before an obstacle in front (`seat.clear`), when the seat has one.
// A seat record: { x, y (top), z, heading, back?, front?, flat?, round?, clear?, floor?, pose? }. Used by the hero's Sit, the NPC agents,
// the home family, the crowd members and the probe (tests/kq-seating-probe.mjs). Also fits a body onto the bed
// (F.SeatFit.lie) and shrink-wraps the sleeping duvet over it (F.SeatFit.duvetTop).
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  /** Poses that sit low on the ground: the lowest leg point (not just the thigh) must touch it. */
  const FLOOR = { sit_cross: 1, sit_legs: 1, julus: 1, doa: 1, lie: 1 };
  const MARGIN = 0.012;
  /** How far the shins clear a seat's front edge (a hem or a calf is wider than its axis). */
  const FRONT_MARGIN = 0.035;
  /** How far below the thighs the pelvis (not its skirt) may reach and still carry the weight. */
  const PELVIS_SAG = 0.03;

  /** The figure-space extents of a set of vertex lists. */
  function extents(parts, floorLike, drawn) {
    let low = Infinity;
    const pelvis = [];
    let rearZ = Infinity;
    let frontZ = -Infinity;
    let shinZ = Infinity;
    const lower = [];
    const under = [];
    // a villager's shins hang past the seat's edge, and so does the cloth over the knees: it does not carry the weight
    const calves = drawn && !floorLike ? parts.filter((p) => p.shin) : [];
    calves.forEach((p) => p.pts.forEach((v) => (shinZ = Math.min(shinZ, v[2]))));
    const edge = calves.length ? shinZ : Infinity;
    parts.forEach(function (p) {
      p.pts.forEach(function (v) {
        if (p.front || p.band) lower.push([v[1], v[2]]);
        if (p.low && (floorLike || p.thigh) && v[2] <= edge) {
          if (p.pelvis) pelvis.push(v[1]);
          else {
            low = Math.min(low, v[1]);
            if (drawn) under.push([v[1], v[2], v[0]]);
          }
        }
        if (p.rear) rearZ = Math.min(rearZ, v[2]);
        if (p.front) frontZ = Math.max(frontZ, v[2]);
        if (p.shin) shinZ = Math.min(shinZ, v[2]);
      });
    });
    // a long skirt's bell hangs rigid from the hips, far below the thighs: it is cloth, so it does not lift the body
    pelvis.forEach(function (y) {
      if (y >= low - PELVIS_SAG) low = Math.min(low, y);
    });
    return { low, rear: -rearZ, front: frontZ, shinRear: shinZ, lower, under };
  }

  /** Vertices of a geometry through a matrix (array of [x, y, z]); every `step`th vertex. */
  function transformed(geo, m, step) {
    const pos = geo.attributes.position;
    const out = [];
    for (let i = 0; i < pos.count; i += step) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      out.push([
        m[0] * x + m[4] * y + m[8] * z + m[12],
        m[1] * x + m[5] * y + m[9] * z + m[13],
        m[2] * x + m[6] * y + m[10] * z + m[14],
      ]);
    }
    return out;
  }

  const JOINTS = () => F.POSE_PARTS.JOINTS;

  /** The joint rotations and root offsets of a rig, to put back after a scratch pose. */
  function save(rig) {
    const snap = { y: rig.root.position.y, z: rig.root.position.z, j: {} };
    JOINTS().forEach((k) => {
      const r = rig[k].rotation;
      snap.j[k] = [r.x, r.y, r.z];
    });
    return snap;
  }

  /** Restore a saved state. */
  function restore(rig, snap) {
    JOINTS().forEach((k) => rig[k].rotation.set(snap.j[k][0], snap.j[k][1], snap.j[k][2]));
    rig.root.position.set(0, snap.y, snap.z);
  }

  /** The vertices of feet that have their own ankle joint (Dani v2, dani-body.js); other rigs' feet are in the shins. */
  function feet(rig, inv) {
    if (rig.drawnPoints) return ["footL", "footR"].map((k) => rig.drawnPoints()[k]);
    const m = new THREE.Matrix4();
    return ["footL", "footR"]
      .filter(() => rig.measureFeet)
      .map(function (k) {
        m.multiplyMatrices(inv, rig[k].matrixWorld);
        return transformed(rig.measureFeet[k], m.elements, 2);
      });
  }

  /** The block hero sits with straight legs: his shins lie on the seat like the thighs, only his feet hang past its edge. */
  function blockLegs(rig, own) {
    return [rig.kneeL, rig.kneeR].flatMap(function (knee) {
      const { position } = knee.geometry.attributes;
      const isFoot = (_, i) => position.getY(i * 2) < rig.dims.footH - rig.dims.shin;
      const leg = own(knee, { low: true, thigh: true, front: true });
      const foot = { low: true, front: true, shin: true, pts: leg.pts.filter(isFoot) };
      leg.pts = leg.pts.filter((p, i) => !isFoot(p, i));
      return [leg, foot];
    });
  }

  /** Vertex lists of a posed cast rig, in the group's own space, tagged by what they are used for. */
  function castParts(rig) {
    const g = rig.group;
    g.updateMatrixWorld(true);
    const inv = g.matrixWorld.clone().invert();
    const m = new THREE.Matrix4();
    const drawn = rig.drawnPoints ? rig.drawnPoints() : null; // a villager: the skin as it is drawn
    /** The vertices of the node's OWN mesh (its children are other body parts). */
    const own = (node, tag) => {
      const out = Object.assign({ pts: [] }, tag);
      if (!node.isMesh) return out;
      if (drawn) return Object.assign(out, { pts: drawn[node.name] });
      m.multiplyMatrices(inv, node.matrixWorld);
      out.pts = transformed(node.geometry, m.elements, 2);
      return out;
    };
    const footParts = feet(rig, inv).map((pts) => ({
      pts,
      low: true,
      front: true,
      shin: Boolean(drawn),
    }));
    if (rig.block) footParts.push(...blockLegs(rig, own));
    return footParts.concat([
      own(rig.hips, { low: true, thigh: true, rear: true, pelvis: true }),
      own(rig.legL, { low: true, thigh: true, front: true }),
      own(rig.legR, { low: true, thigh: true, front: true }),
      ...(rig.block
        ? []
        : [
            own(rig.kneeL, { low: true, front: true, shin: true }),
            own(rig.kneeR, { low: true, front: true, shin: true }),
          ]),
      own(rig.torso, { rear: true, band: true }),
      own(rig.armL, { band: true }),
      own(rig.armR, { band: true }),
      own(rig.foreL, { band: true }),
      own(rig.foreR, { band: true }),
      own(rig.handL, { band: true }),
      own(rig.handR, { band: true }),
    ]);
  }

  /** The silhouette of a cast rig in a pose (cached on the rig by pose name). */
  function castSilhouette(rig, pose, floorLike) {
    rig._seatSil = rig._seatSil || {};
    if (rig._seatSil[pose]) return rig._seatSil[pose];
    const snap = save(rig);
    const keepPos = rig.group.position.clone();
    const keepRot = rig.group.rotation.clone();
    rig.group.position.set(0, 0, 0);
    rig.group.rotation.set(0, 0, 0);
    F.pose(rig, pose, 0.3, 1);
    const sil = extents(castParts(rig), floorLike, Boolean(rig.drawnPoints));
    restore(rig, snap);
    rig.group.position.copy(keepPos);
    rig.group.rotation.copy(keepRot);
    rig.group.updateMatrixWorld(true);
    rig._seatSil = rig._seatSil || {}; // posing a hero may finish a change of clothes, which clears it
    rig._seatSil[pose] = sil;
    return sil;
  }

  /** The silhouette of `subject` (a cast rig, or { kid, outfit, dims, scale } for a crowd extra) in a pose. */
  function silhouette(subject, pose) {
    const floorLike = Boolean(FLOOR[pose]);
    return subject.root
      ? castSilhouette(subject, pose, floorLike)
      : castSilhouette(F.CrowdBody.rigFor(subject.outfit || {}, subject.kid), pose, floorLike);
  }

  /** The poses a seated person at a table holds (the arms and chest reach furthest in these). */
  const TABLE_POSES = ["sit", "eat", "sittalk", "sitphone"];

  /**
   * How far a table's edge is in front of the seat's centre as seen from the body: the part of the body that is
   * level with the top's slab (legs, chest, arms in any of the table poses) must stay out of it; legs under it
   * and arms above it are fine.
   */
  function tableClear(subject, seat, k, dropY) {
    const t = seat.table;
    if (!t || typeof t.r !== "number") return Infinity;
    const edge = Math.hypot(t.x - seat.x, t.z - seat.z) - t.r;
    const under = t.top - 0.075; // the top's underside
    let reach = 0;
    TABLE_POSES.forEach(function (name) {
      silhouette(subject, name).lower.forEach(function (v) {
        const y = dropY + v[0] * k;
        if (y > under && y < t.top + 0.01) reach = Math.max(reach, v[1] * k);
      });
    });
    return edge - MARGIN - reach;
  }

  /**
   * How far along the heading (positive = forward) a body may sit from a chair-like seat's centre: { lo, hi }.
   * lo: its back meets the backrest and its shins hang past the front edge; hi: the hips stay on the seat and the
   * body clears the obstacle and the table. When the table and the shins disagree (a deep body on a tall stool)
   * the shins may touch the edge, so the clash is shared instead of all landing on the table or the stool.
   */
  function reach(subject, seat, k, sil, dropY) {
    let lo = typeof seat.back === "number" ? sil.rear * k - seat.back + MARGIN : -Infinity;
    let hi = typeof seat.clear === "number" ? seat.clear - MARGIN - sil.front * k : Infinity;
    const tableHi = tableClear(subject, seat, k, dropY);
    if (typeof seat.front === "number") {
      const front = seat.front - sil.shinRear * k;
      const wantLo = Math.max(lo, front + FRONT_MARGIN);
      lo = tableHi < wantLo ? Math.max(lo, front + MARGIN, tableHi) : wantLo;
      hi = Math.min(hi, seat.front - 0.02);
    }
    return { lo, hi: Math.min(hi, Math.max(tableHi, lo)) };
  }

  /** The lowest point of the thighs that is over the seat, once the body sits `off` forward: the rest hangs past its edge. */
  function carried(sil, seat, k, off) {
    const edge = typeof seat.flat === "number" ? seat.flat : seat.front; // a rounded cushion carries only on its flat
    if (typeof edge !== "number") return sil.low;
    // a round stool carries nothing beside it either: broad hips hang past its rim
    const on = seat.round
      ? (v) => Math.hypot(v[1] * k + off, v[2] * k) <= seat.round
      : (v) => v[1] * k + off <= edge;
    const over = sil.under.filter(on).map((v) => v[0]);
    return over.length ? Math.min(...over) : sil.low;
  }

  /**
   * Where a figure sits on a seat: { x, y, z, heading } of its origin. `pose` is the pose it will hold (the
   * seated poses share one pair of legs, so the silhouette is measured in "sit" for chairs and in the pose
   * itself for the floor poses).
   */
  function at(subject, seat, pose) {
    const floorLike = Boolean(FLOOR[pose]) || Boolean(seat.floor) || seat.pose === "sit_cross";
    const use = floorLike ? (FLOOR[pose] ? pose : "sit_cross") : "sit";
    const sil = silhouette(subject, use);
    const k = subject.root ? 1 : subject.scale || 1;
    let low = sil.low * k;
    let off = 0;
    // twice: a body that settles lower on a small seat has its hands lower too, maybe level with the table's edge
    for (let i = 0; i < 2 && !floorLike; i += 1) {
      const r = reach(subject, seat, k, sil, seat.y - low);
      off = Math.max(Math.min(Math.max(0, r.lo), r.hi), -0.12);
      low = carried(sil, seat, k, off) * k;
    }
    return {
      x: seat.x + Math.sin(seat.heading) * off,
      y: seat.y - low,
      z: seat.z + Math.cos(seat.heading) * off,
      heading: seat.heading,
    };
  }

  /** Pose a rig for a seat (the shared entry point: the pose itself, nothing seat-specific yet). */
  function pose(rig, seat, name, phase) {
    F.pose(rig, name, phase === undefined ? 0.3 : phase, 1);
  }

  /**
   * The figure origin's height for a body on a floor-like surface at `floorY` in a floor pose (cross-legged,
   * legs out, kneeling): the lowest leg point rests on it.
   */
  function floorY(rig, floorTop, name) {
    return floorTop - silhouette(rig, name || "sit_cross").low;
  }

  /** Drop from the figure origin up to the seat top for a chair-like sit (replaces the old constant). */
  F.seatDrop = function (rig) {
    return silhouette(rig, "sit").low;
  };

  /** Room for hair, a cap or a songkok over the skull (m). */
  const HAT_ROOM = 0.07;
  /** Drop from a crowd extra's origin to the seat top (m = { kid, outfit, scale }). */
  function crowdDrop(m) {
    return silhouette({ kid: m.kid, outfit: m.outfit }, "sit").low * (m.scale || 1);
  }

  /** Height of a seated crowd extra from the seat top to the crown, with a little for hair or a hat (as crowdDrop). */
  function crowdTall(m) {
    const { low } = silhouette({ kid: m.kid, outfit: m.outfit }, "sit");
    const rig = F.CrowdBody.rigFor(m.outfit || {}, m.kid);
    if (!rig._sitTop) {
      F.pose(rig, "sit", 0.3, 1);
      rig._sitTop = Math.max(...rig.drawnPoints().head.map((q) => q[1])) + HAT_ROOM;
    }
    return (rig._sitTop - low) * (m.scale || 1);
  }

  // ------------------------------------------------------------------ the bed
  /** Every vertex of a posed rig in the group's space, split into the head (with its hair / hat) and the body. */
  function bedPoints(rig) {
    rig.group.updateMatrixWorld(true);
    const inv = rig.group.matrixWorld.clone().invert();
    const drawn = rig.drawnPoints ? rig.drawnPoints() : null;
    if (drawn) {
      const names = Object.keys(drawn).filter((k) => k !== "head");
      return { head: drawn.head, body: [].concat(...names.map((k) => drawn[k])) };
    }
    const m = new THREE.Matrix4();
    const head = [];
    const body = [].concat(...feet(rig, inv));
    rig.group.traverse(function (o) {
      if (!o.isMesh || o.isSkinnedMesh || (o.name || "").indexOf("prop-") === 0) return; // the merged draw is not a part
      m.multiplyMatrices(inv, o.matrixWorld);
      let inHead = false;
      for (let p = o; p && p !== rig.group; p = p.parent) if (p === rig.head) inHead = true;
      (inHead ? head : body).push(...transformed(o.geometry, m.elements, 2));
    });
    return { head, body };
  }

  const extent = (pts, k, min) =>
    pts.reduce((a, v) => (min ? Math.min(a, v[k]) : Math.max(a, v[k])), min ? Infinity : -Infinity);
  const centreOf = (pts, k) => (extent(pts, k, true) + extent(pts, k, false)) / 2;

  /** From the pillow's middle to the headboard (m), for the block hero's big head. */
  const HEAD_ROOM = 0.19;

  /**
   * Lie a body on the bed: back on the mattress top, the head on the pillow (the chest tilts up a little if the
   * head would sink into it), the head's centre over the pillow's centre so the feet stay inside the bed.
   * bed = { x (pillow centre), z, heading, top (mattress), pillowTop }. Returns { x, y, z, heading }.
   */
  function lie(rig, bed) {
    const keep = { p: rig.group.position.clone(), r: rig.group.rotation.clone(), s: save(rig) };
    rig.group.position.set(0, 0, 0);
    rig.group.rotation.set(0, 0, 0);
    let best = null;
    [0, 0.12, 0.24, 0.36, 0.5, 0.6, 0.7].some(function (tilt) {
      rig.dims.lieTilt = tilt;
      F.pose(rig, "lie", 0.3, 1);
      const pts = bedPoints(rig);
      const low = extent(pts.body, 1, true);
      const headLow = extent(pts.head, 1, true) - low + bed.top;
      // a head longer than the pillow lies with its top edge where the others' ends, clear of the headboard
      const long = (extent(pts.head, 2, false) - extent(pts.head, 2, true)) / 2;
      const over = F.isBlock(rig) ? Math.max(0, long - HEAD_ROOM) : 0;
      best = { low, tilt, headZ: centreOf(pts.head, 2) - over };
      return headLow >= bed.pillowTop;
    });
    restore(rig, keep.s);
    rig.group.position.copy(keep.p);
    rig.group.rotation.copy(keep.r);
    // the head is toward local -z, which the bed's heading turns to world -x
    const dx = Math.sin(bed.heading);
    const dz = Math.cos(bed.heading);
    return {
      x: bed.x - best.headZ * dx,
      y: bed.top - best.low,
      z: bed.z - best.headZ * dz,
      heading: bed.heading,
    };
  }

  /**
   * Shrink-wrap the sleeping duvet (a draped grid mesh) over a body lying in the bed: every vertex rises to the
   * body's silhouette plus a hand's breadth, falling away with the distance from it, so nothing pokes through and
   * the cover still hangs down at the sides and the foot.
   */
  function duvet(mesh, rig) {
    const pos = mesh.geometry.attributes.position;
    if (!mesh.userData.baseY) {
      mesh.userData.baseY = Float32Array.from({ length: pos.count }, (_, i) => pos.getY(i));
    }
    const pts = bedPoints(rig).body.concat(bedPoints(rig).head);
    const e = rig.group.matrixWorld.elements;
    const world = pts.map((v) => [
      e[0] * v[0] + e[4] * v[1] + e[8] * v[2] + e[12],
      e[1] * v[0] + e[5] * v[1] + e[9] * v[2] + e[13],
      e[2] * v[0] + e[6] * v[1] + e[10] * v[2] + e[14],
    ]);
    const mp = mesh.position;
    const gap = F.isBlock(rig) ? DUVET_GAP + 0.02 : DUVET_GAP; // square corners lift the cloth more
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i) + mp.x;
      const z = pos.getZ(i) + mp.z;
      let top = mesh.userData.baseY[i] + mp.y;
      for (let k = 0; k < world.length; k += 1) {
        const w = world[k];
        const d = Math.hypot(w[0] - x, w[2] - z);
        if (d < 0.5) top = Math.max(top, w[1] + gap - DUVET_FALL * d);
      }
      pos.setY(i, top - mp.y);
    }
    pos.needsUpdate = true;
    mesh.geometry.computeBoundingSphere();
    mesh.geometry.computeBoundingBox();
  }
  const DUVET_GAP = 0.065; // a hand's breadth over a real-size body (0.045 for the old toy one)
  const DUVET_FALL = 1.1;

  F.SeatFit = { at, pose, silhouette, floorY, crowdDrop, crowdTall, lie, duvet };
})((window.KQ = window.KQ || {}));
