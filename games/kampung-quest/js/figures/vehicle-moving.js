/* ============================================================================
 * FILE: vehicle-moving.js
 * PURPOSE: Kampung Quest: the parts of a traced vehicle that move (F.VehicleMoving). A part is cut out of the merged
 *          layers (vehicle-traced.js: only the triangle lists change) while it moves and is put back when it is shut,
 *          so a parked vehicle stays a few draw calls:
 *            doors     hinged, sliding (the Alphard's rear) or two leaves (the bus)      rig.doors[k].open(t)
 *            gates     the lorry's tail gate and drop sides                              rig.gates(name, t)
 *            roof      fades while somebody drives, so that the hero shows from above    occupy(v, on)
 *            joint     the bus bends in the middle and the bellows follow                bend(v, angle)
 *            stand     the motorcycle's side stand                                       rig.kickstand(down)
 *          t runs 0 shut .. 1 open. Hinges, angles and slides are in vehicle-traced-specs.js.
 * BUSINESS CONTEXT: PLAY-032 AC-3 and AC-5 ("show the animations of all these type of things").
 * DEPENDENCIES: KQ.Figures.VehicleTraced, VehicleMats, VehicleRig (lights, seats); THREE.
 * HOW TO TEST: npx playwright test tests/kampung-quest-vehicle-models.spec.mjs tests/kampung-quest-vehicle-rig.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const BIT = () => F.VehicleTraced.BIT;
  const rad = THREE.MathUtils.degToRad;
  const ease = (t) => t * t * (3 - 2 * t);
  const clamp01 = (t) => Math.max(0, Math.min(1, Number(t) || 0));
  /** How see-through the roof is while the hero drives. */
  const ROOF_FADE = 0.22;
  /** A bend smaller than this (radians) is drawn straight, in one piece. */
  const STRAIGHT = 0.004;
  /** A change of the bend too small to fold the bellows again: under a millimetre at the bus's side (rad). */
  const STILL = 0.0005;

  /** Show the merged layers without the parts in v.mask. */
  function remerge(v) {
    v.layers.forEach(function (m) {
      const g = v.geoSet.variant(m.userData.layer, v.mask);
      m.visible = Boolean(g);
      if (g) m.geometry = g;
    });
  }

  /**
   * Cut parts out of the merged layers: their triangles become meshes on `pivot`, which stands at `at`.
   * @param {object} v the vehicle @param {number} bits the parts @param {THREE.Object3D} pivot their new parent
   * @param {number[]} at the pivot's place in the vehicle's frame
   * @param {{name?:string, mats?:object, solid?:boolean}} [opts] mesh name prefix, other materials, shadows
   */
  function cut(v, bits, pivot, at, opts) {
    const o = Object.assign({ name: "part", mats: v.mats, solid: true }, opts);
    const shown = new Set(v.layers.map((m) => m.userData.layer));
    F.VehicleTraced.LAYERS.forEach(function (layer) {
      const g = shown.has(layer) && v.geoSet.part(layer, bits);
      if (!g) return;
      const m = new THREE.Mesh(g, o.mats[layer]);
      m.name = o.name + "-" + layer;
      Object.assign(m.userData, { layer, part: bits });
      m.position.set(-at[0], -at[1], -at[2]);
      m.castShadow = o.solid && layer === "paint";
      pivot.add(m);
    });
    v.mask |= bits;
    remerge(v);
  }

  /** Put parts back into the merged layers. */
  function mend(v, bits, pivot) {
    pivot.children.filter((m) => m.isMesh).forEach((m) => pivot.remove(m));
    v.mask &= ~bits;
    remerge(v);
  }

  /** A group standing at a place of the vehicle. */
  function pivotAt(v, at, name) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(at[0], at[1], at[2]);
    v.group.add(g);
    return g;
  }

  /* ------------------------------ doors ------------------------------ */

  /** Move a leaf to t: a hinge swings, a slide steps out and then runs back. */
  function pose(leaf, t) {
    if (!leaf.slide) {
      leaf.pivot.rotation.y = -leaf.sx * leaf.angle * ease(t);
      return;
    }
    const [out, back] = leaf.slide;
    leaf.pivot.position.set(
      leaf.hinge[0] + leaf.sx * out * Math.min(1, t / 0.18),
      leaf.hinge[1],
      leaf.hinge[2] - back * ease(clamp01((t - 0.12) / 0.88)),
    );
  }

  /** A door's controller: one leaf, or the bus's two. */
  function door(v, info) {
    const parts = info.leaves || [info];
    const leaves = parts.map((q) =>
      Object.assign({ sx: 1 }, q, { pivot: pivotAt(v, q.hinge, "door-pivot") }),
    );
    const d = Object.assign({}, info, { pivot: leaves[0].pivot, leaves, t: 0, split: false });
    d.open = function (t) {
      const x = clamp01(t);
      if (x > 0 && !d.split)
        leaves.forEach((q) => cut(v, q.bit, q.pivot, q.hinge, { name: "door" }));
      leaves.forEach((q) => pose(q, x));
      if (x === 0 && d.split) leaves.forEach((q) => mend(v, q.bit, q.pivot));
      d.split = x > 0;
      d.t = x;
    };
    return d;
  }

  /* ------------------------------ the lorry's gates ------------------------------ */

  /** The gates' controller: gates("gate2", t) drops the tail gate; gate0 / gate1 are the left / right side. */
  function gates(v, spec) {
    const list = {};
    return function (name, t) {
      if (!spec[name]) return;
      const [a, y] = spec[name];
      const tail = name === "gate2";
      const at = tail ? [0, y, a] : [a, y, 0];
      const g = list[name] || (list[name] = { pivot: pivotAt(v, at, name), t: 0 });
      const x = clamp01(t);
      if (x > 0 && !g.t) cut(v, BIT()[name], g.pivot, at, { name: "gate" });
      const turn = rad(spec.angle) * ease(x);
      if (tail) g.pivot.rotation.x = -turn;
      else g.pivot.rotation.z = -Math.sign(a) * turn;
      if (x === 0 && g.t) mend(v, BIT()[name], g.pivot);
      g.t = x;
    };
  }

  /* ------------------------------ somebody drives ------------------------------ */

  /** The materials of a roof that lets the hero show through. */
  function faded(v) {
    if (v.fade) return v.fade;
    const paint = F.VehicleMats.roof(v.colour, v.tier);
    const trim = F.VehicleMats.trim(v.colour, v.colour2);
    [paint, trim].forEach((m) =>
      Object.assign(m, { transparent: true, opacity: ROOF_FADE, depthWrite: false }),
    );
    v.roofMat = paint;
    return (v.fade = Object.assign({}, v.mats, { paint, trim }));
  }

  /** Somebody takes (or leaves) the wheel: the wheel gets its own mesh, the roof over it fades. */
  function occupy(v, on) {
    if (!v.steering || Boolean(on) === v.steering.visible) return;
    v.steering.visible = Boolean(on);
    v.steering.scale.setScalar(1); // the block hero's was his own size
    v.steering.position.y = 0;
    v.roof = v.roof || pivotAt(v, [0, 0, 0], "roof");
    v.mask = on ? v.mask | BIT().steer : v.mask & ~BIT().steer;
    if (on) cut(v, BIT().roof, v.roof, [0, 0, 0], { name: "roof", mats: faded(v), solid: false });
    else mend(v, BIT().roof, v.roof);
  }

  /* ------------------------------ the bus's joint ------------------------------ */

  /** The bellows as a mesh of its own, with the places its vertices have when the bus is straight. */
  function bellows(v) {
    const g = v.geoSet.solo("trim", BIT().bellows);
    const m = new THREE.Mesh(g, v.trimMat);
    m.name = "bellows";
    m.frustumCulled = false;
    m.visible = false;
    v.group.add(m);
    const { position, normal } = g.attributes;
    return { mesh: m, p: position.array.slice(), n: normal.array.slice() };
  }

  /** Bend the bellows: each ring turns as far as it is along the joint. */
  function fold(v, b, angle) {
    if (b.at !== undefined && Math.abs(angle - b.at) < STILL) return; // a bus that waits in a bend
    b.at = angle;
    const { from, to } = v.spec.joint;
    const { position, normal } = b.mesh.geometry.attributes;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    for (let i = 0; i < position.count; i += 1) {
      const [x, z] = [b.p[i * 3], b.p[i * 3 + 2]];
      const t = ease(clamp01((from - z) / (from - to)));
      const dz = z - v.jointZ;
      position.array[i * 3] = x * (1 - t) + (x * c + dz * s) * t;
      position.array[i * 3 + 2] = z * (1 - t) + (v.jointZ + dz * c - x * s) * t;
      const [cn, sn] = [Math.cos(angle * t), Math.sin(angle * t)];
      const [nx, nz] = [b.n[i * 3], b.n[i * 3 + 2]];
      normal.array[i * 3] = nx * cn + nz * sn;
      normal.array[i * 3 + 2] = nz * cn - nx * sn;
    }
    position.needsUpdate = normal.needsUpdate = true;
  }

  /** Where the rear tyres stand while the bus is bent. */
  function rearContacts(v, angle) {
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const dz = v.geoSet.wheels.R.at[0][2] - v.jointZ;
    [-1, 1].forEach(function (side, i) {
      const x = side * v.rearTrack;
      v.contacts[2 + i].lat = x * c + dz * s;
      v.contacts[2 + i].fwd = v.jointZ + dz * c - x * s;
    });
  }

  /**
   * Bend the bus in the middle: the rear section turns by `angle` (radians, > 0: its tail swings to the right).
   * Straight again, everything is one piece. A vehicle without a joint ignores it.
   */
  function bend(v, angle) {
    if (!v.rear || !v.spec.joint) return;
    const most = rad(v.spec.joint.most);
    const a = Math.max(-most, Math.min(most, angle || 0));
    v.trail = a;
    const bent = Math.abs(a) > STRAIGHT;
    const bits = BIT().rear | BIT().bellows;
    if (bent && !v.bent) {
      cut(v, BIT().rear, v.rear, [0, 0, v.jointZ], { name: "rear" });
      v.mask |= bits;
      remerge(v);
      v.bellows = v.bellows || bellows(v);
    }
    if (!bent && v.bent) {
      mend(v, bits, v.rear);
    }
    if (v.bellows) v.bellows.mesh.visible = bent;
    v.bent = bent ? a : 0;
    v.rear.rotation.y = v.bent;
    if (bent) fold(v, v.bellows, a);
    rearContacts(v, v.bent);
  }

  /**
   * Let the rear section of the bus follow the front, as a trailer does: it turns with the front's turn and is pulled
   * straight again as the bus rolls on.
   * @param {object} v the vehicle @param {number} dt seconds @param {number} speed m/s
   * @param {number} heading the front section's heading now (radians)
   */
  function follow(v, dt, speed, heading) {
    if (!v.rear) return;
    const last = v.lastHeading === undefined ? heading : v.lastHeading;
    v.lastHeading = heading;
    const turned = Math.atan2(Math.sin(heading - last), Math.cos(heading - last));
    if (Math.abs(turned) > 0.5) return bend(v, 0); // it was put somewhere else
    const reach = v.jointZ - v.geoSet.wheels.R.at[0][2] + 1.6;
    const pull = 1 - Math.exp((-Math.abs(speed) / reach) * dt);
    // from the true angle, not the drawn one: a gentle turn adds less in a step than what still counts as straight
    const now = (v.trail || 0) - turned;
    bend(v, now * (1 - pull));
  }

  /* ------------------------------ the motorcycle ------------------------------ */

  /** The extras of a machine with a side stand (motorcycle, e-bike): the side stand swings, a helmet for the rider. */
  function motorcycle(v, spec, hex) {
    const { rig } = v;
    rig.stand = "down";
    v.standNow = 1;
    rig.kickstand = function (down) {
      rig.stand = down ? "down" : "up";
    };
    v.tick = function (dt) {
      const want = rig.stand === "down" ? 1 : 0;
      if (v.standNow === want) return;
      const step = Math.min(Math.abs(want - v.standNow), dt * 3.2);
      v.standNow += Math.sign(want - v.standNow) * step;
      v.stand.rotation.x = rad(spec.stand.angle) * (1 - ease(v.standNow));
    };
    rig.helmet = F.VehicleRig.helmet(hex);
  }

  /** The rig of a traced vehicle: what every rig has, and its doors and gates. */
  function attach(v, opts) {
    const rig = F.VehicleRig.base(v, opts);
    rig.doors = opts.doors.map((info) => door(v, info));
    rig.gates = opts.gates ? gates(v, opts.gates) : null;
    return rig;
  }

  F.VehicleMoving = { attach, motorcycle, occupy, bend, follow, cut, pivotAt };
})((window.KQ = window.KQ || {}));
