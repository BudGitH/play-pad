/* Kampung Quest — playgrounds one can use (KQ.WorldParts.Playground), PLAY-033: the kampung's mosaic playground (an
   elephant whose trunk is the slide) and the play garden of the Hijaz quarter. Models: play_set.py and hijaz_set.py.
   What stands still goes into the static batch; what moves (swing seats, planks, the merry-go-round, spring riders)
   is one skinned mesh with a bone each, so a whole playground of moving things is one draw call.
   Rides know their seats, their way up and their way down; game/play-ride.js runs them. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const PI = Math.PI;
  const pt = (x, y, z) => ({ x, y, z });

  /** The elephant's steps, seat and slide (its length runs along +x from the rump to the end of the trunk). */
  const ELEPHANT = {
    model: "play_elephant",
    boxes: [[-2.85, -0.74, 3.45, 0.74]],
    up: [pt(-3.35, 0, 0), pt(-2.85, 0.02, 0), pt(-2.63, 0.26, 0), pt(-1.13, 1.55, 0), pt(-0.42, 1.55, 0)],
    climb: "walk",
    down: [pt(-0.3, 1.55, 0), pt(0.02, 1.55, 0), pt(0.22, 1.5, 0), pt(2.45, 0.43, 0), pt(2.8, 0.34, 0), pt(3.35, 0.32, 0)],
    off: pt(4.0, 0, 0),
    back: [pt(4.0, 0, 0), pt(4.0, 0, 1.6), pt(-3.35, 0, 1.6), pt(-3.35, 0, 0)],
    use: pt(-3.3, 0, 0),
  }; // prettier-ignore

  /** The two-deck tower of the Hijaz garden: up the rope net, over the bridge, down the slide towards +z. */
  const TOWER = {
    model: "play_tower",
    boxes: [[-2.6, -1, 2.5, 1], [1.2, 1, 2, 3.6], [-2.4, 1, -0.8, 1.6]],
    up: [pt(-1.6, 0, 2.5), pt(-1.6, 0.05, 2.0), pt(-1.6, 1.3, 0.62)],
    climb: "climb",
    over: [pt(-1.6, 1.3, 0.62), pt(-1.4, 1.3, 0.1), pt(-0.8, 1.29, 0), pt(0.8, 1.29, 0), pt(1.6, 1.3, 0.1), pt(1.6, 1.32, 0.55)],
    down: [pt(1.6, 1.33, 0.62), pt(1.6, 1.34, 0.8), pt(1.6, 1.27, 1.2), pt(1.6, 0.37, 2.6), pt(1.6, 0.24, 3.1), pt(1.6, 0.24, 3.45)],
    off: pt(1.6, 0, 4.2),
    back: [pt(1.6, 0, 4.2), pt(-1.6, 0, 4.2), pt(-1.6, 0, 2.5)],
    use: pt(-1.6, 0, 2.5),
  }; // prettier-ignore

  /** Climbing the dome: from the ground up the near side to its top ring, along +z towards the middle. */
  const DOME = {
    model: "play_dome",
    boxes: [[-1.35, -1.35, 1.35, 1.35]],
    up: Array.from({ length: 8 }, (_, i) => {
      const e = (0.1 + (i / 7) * 0.92) * (PI / 2) * 0.8;
      return pt(0, 1.6 * Math.sin(e) - 0.12, 1.74 * Math.cos(e));
    }),
    use: pt(0, 0, 2.1),
  };

  /**
   * The kinds of moving equipment. seats: [x, y, z, heading] of each seat's top about the pivot, at rest;
   * axis: which way it leans ("x" a swing, "z" a plank or a rider, "y" a merry-go-round); step: where one gets on.
   */
  const MOVING = {
    swing: { parts: ["play_seat"], pivot: [0, 2.42, 0], axis: "x", seats: [[0, -1.79, 0, 0]] },
    seesaw: {
      parts: ["play_plank"],
      pivot: [0, 0.6, 0],
      axis: "z",
      seats: [[-1.52, 0.13, 0, PI / 2], [1.52, 0.13, 0, -PI / 2]],
    },
    wheel: {
      parts: ["play_wheel"],
      pivot: [0, 0, 0],
      axis: "y",
      seats: [0, 1, 2, 3].map((i) => [Math.sin((i * PI) / 2) * 0.76, 0.56, Math.cos((i * PI) / 2) * 0.76, (i * PI) / 2]),
    },
    duck: { parts: ["rider_duck"], pivot: [0, 0.02, 0], axis: "z", seats: [[-0.1, 0.54, 0, PI / 2]] },
    boat: { parts: ["rider_boat"], pivot: [0, 0.02, 0], axis: "z", seats: [[-0.1, 0.54, 0, PI / 2]] },
    compass: { parts: ["b483_compass"], pivot: [0, 1.6, 0], axis: "z", seats: [] },
  }; // prettier-ignore

  /** The playgrounds (block-play.js adds the one of block 483): { y: the floor's height, items: [{ id, kind, x, z, rot }] }. */
  const PLACES = {
    kampung: {
      y: 0.17,
      poi: "playground",
      items: [
        { id: "slide", x: 16.9, z: 16.2, rot: 0 },
        { id: "swing", x: 24.6, z: 24.6, rot: 0 },
        { id: "seesaw", x: 15.6, z: 25.6, rot: 0 },
        { id: "wheel", x: 25.4, z: 17.6, rot: 0 },
        { id: "dome", x: 14.7, z: 20.9, rot: PI / 2 },
        { id: "duck", x: 20.3, z: 26.3, rot: 0.5 },
        { id: "boat", x: 20.1, z: 22.7, rot: -0.4, side: -1 },
      ],
    },
    hijaz: {
      y: 0.18,
      poi: "hijaz_garden",
      items: [
        { id: "slide", tower: 1, x: -105, z: 226, rot: 0 },
        { id: "swing", x: -105, z: 239, rot: 0 },
        { id: "wheel", x: -101.6, z: 233.6, rot: 0 },
        { id: "duck", x: -110.4, z: 231.2, rot: 0.6 },
        { id: "boat", x: -108.6, z: 232.6, rot: 2.4 },
      ],
    },
    taif: {
      y: 0.12,
      poi: "taif_garden",
      items: [
        { id: "slide", tower: 1, x: 1204, z: 24, rot: 0 },
        { id: "swing", x: 1204, z: 37, rot: 0 },
        { id: "wheel", x: 1212, z: 34, rot: 0 },
        { id: "duck", x: 1216, z: 24, rot: 0.6 },
        { id: "boat", x: 1217.5, z: 28, rot: 2.4 },
      ],
    },
  };

  const slide = (it) => (it.tower ? TOWER : ELEPHANT);

  /** What one can climb on an item: [{ id, kind: "slide" | "climb", climb, up, over, down, off, back, use }]. */
  function ridesOf(it) {
    if (it.rides) return it.rides;
    if (it.id === "slide") return [Object.assign({ id: "slide", kind: "slide" }, slide(it))];
    return it.id === "dome" ? [Object.assign({ id: "dome", kind: "climb" }, DOME)] : [];
  }

  /** A point of an item's own axes in the world. */
  function toWorld(it, p, y) {
    const c = Math.cos(it.rot);
    const s = Math.sin(it.rot);
    return pt(it.x + p.x * c + p.z * s, y + p.y, it.z - p.x * s + p.z * c);
  }

  /** Solid boxes [x0, z0, x1, z1] of an item (turned by quarter turns at most). */
  function solids(ctx, it, boxes) {
    boxes.forEach(([x0, z0, x1, z1]) => {
      const a = toWorld(it, pt(x0, 0, z0), 0);
      const b = toWorld(it, pt(x1, 0, z1), 0);
      P.collide(
        ctx.colliders,
        Math.min(a.x, b.x),
        Math.max(a.x, b.x),
        Math.min(a.z, b.z),
        Math.max(a.z, b.z),
        "playground",
      );
    });
  }

  /** The bones of one item: the swing frame carries two seats, everything else one moving part. */
  function moversOf(it, y) {
    const kind = MOVING[it.id];
    if (!kind) return [];
    const xs = it.id === "swing" ? [-0.86, 0.86] : [0];
    return xs.map((dx, i) => {
      const [px, py, pz] = kind.pivot;
      const at = toWorld(it, pt(px + dx, py, pz), y);
      return { id: it.id, n: i, kind, at, rot: it.rot, angle: 0 };
    });
  }

  /** What stands still of each kind of item: [model, boxes]. */
  const STILL = {
    swing: ["play_frame", [[-2.05, -1, 2.05, 1]]],
    seesaw: ["play_pivot", [[-1.95, -0.3, 1.95, 0.3]]],
    wheel: [null, [[-1, -1, 1, 1]]],
    compass: [null, []],
    duck: [null, [[-0.5, -0.3, 0.55, 0.3]]],
    boat: [null, [[-0.5, -0.3, 0.55, 0.3]]],
  };

  /** Place a playground: static models and colliders into the batch; returns the live playground. */
  function build(B, ctx, name) {
    const spec = PLACES[name];
    const play = { name, y: spec.y, poi: spec.poi, items: spec.items, movers: [] };
    spec.items.forEach((it) => {
      const big = it.id === "slide" ? slide(it) : it.id === "dome" ? DOME : it.model ? it : null;
      const [model, boxes] = big ? [big.model, big.boxes] : STILL[it.id];
      if (model) P.Env.put(B, model, it.x, spec.y, it.z, it.rot);
      if (big || it.rot === 0) solids(ctx, it, boxes);
      else solids(ctx, Object.assign({}, it, { rot: 0 }), [[-0.45, -0.45, 0.45, 0.45]]);
      play.movers.push(...moversOf(it, spec.y));
    });
    return Object.assign(play, routes(play));
  }

  /** The ways up and down the slide and the dome, in the world, and where each ride is used from. */
  function routes(play) {
    const out = { rides: {}, use: {} };
    play.items.forEach((it) => {
      const w = (p) => toWorld(it, p, play.y);
      const rides = ridesOf(it);
      rides.forEach((q) => {
        const r = {
          id: q.id,
          kind: q.kind,
          climb: q.climb,
          rot: it.rot,
          x: it.x,
          z: it.z,
          say: q.say,
          ...{
            upTime: q.upTime,
            downTime: q.downTime,
            prop: q.prop,
            splash: q.splash,
            line: q.line,
          },
          look: q.look,
        };
        ["up", "over", "down", "back", "kid"].forEach((k) => (r[k] = q[k] ? q[k].map(w) : null));
        if (q.off) r.off = w(q.off);
        out.rides[q.id] = r;
        out.use[q.id] = w(q.use);
      });
      if (rides.length) return;
      const near = { swing: pt(0, 0, 1.35), seesaw: pt(0, 0, 0.75), wheel: pt(0, 0, 1.45) }[it.id];
      out.use[it.id] = w(it.use || near || pt(0, 0, 1.1 * (it.side || 1)));
    });
    return out;
  }

  /** The moving parts as one skinned mesh, a bone for each. */
  function movers(group, mat, play) {
    play.props = {};
    const paint = { vertexColors: true, roughness: 0.5, metalness: 0.08 };
    const skin = mat || new THREE.MeshStandardMaterial(paint);
    held(group, skin, play);
    if (!play.movers.length) return play;
    const late = play.movers.map((m) => P.Env.setOf(m.kind.parts[0])).find((s) => s !== "play");
    P.Stream.whenSet(late || "play", group, () => moving(group, skin, play));
    return play;
  }

  /** The mesh of the moving parts, bone by bone. */
  function moving(group, mat, play) {
    const bones = play.movers.map((m) => {
      const b = new THREE.Bone();
      b.position.set(m.at.x, m.at.y, m.at.z);
      b.rotation.order = "YXZ";
      b.rotation.y = m.rot;
      m.bone = b;
      return b;
    });
    const mesh = new THREE.SkinnedMesh(rigid(play.movers), mat);
    bones.forEach((b) => mesh.add(b));
    mesh.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4()); // prettier-ignore
    const { skeleton } = mesh;
    const update = skeleton.update;
    play.moved = true;
    skeleton.update = function () {
      if (play.moved) update.call(skeleton); // standing swings need not be sent to the graphics card again
      play.moved = false;
    };
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = "playMovers";
    const c = play.items.reduce((s, it) => ({ x: s.x + it.x, z: s.z + it.z }), { x: 0, z: 0 });
    const n = play.items.length;
    mesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x / n, 1.2, c.z / n), 14);
    group.add(mesh);
    play.mesh = mesh;
  }

  /** What a rider takes along (a swim ring, a mat): play.props[ride id], a hidden mesh, shown by play-ride.js. */
  function held(group, mat, play) {
    const some = Object.values(play.rides).filter((r) => r.prop);
    const one = (r) => {
      const m = new THREE.Mesh(P.Env.geometry(r.prop), mat);
      m.name = "playProp:" + r.id;
      m.visible = false;
      m.castShadow = true;
      group.add(m);
      play.props[r.id] = m;
    };
    some.forEach((r) => P.Stream.whenSet(P.Env.setOf(r.prop), group, () => one(r)));
  }

  /** The parts' geometry joined, every vertex tied to its own bone. */
  function rigid(list) {
    const parts = list.flatMap((m, i) => m.kind.parts.map((k) => ({ g: P.Env.geometry(k), i })));
    const total = parts.reduce((s, q) => s + q.g.attributes.position.count, 0);
    const g = new THREE.BufferGeometry();
    const make = (key, size) => {
      const a = new Float32Array(total * size);
      let at = 0;
      parts.forEach((q) => {
        a.set(q.g.attributes[key].array, at);
        at += q.g.attributes[key].array.length;
      });
      g.setAttribute(key, new THREE.BufferAttribute(a, size));
    };
    make("position", 3);
    make("normal", 3);
    make("color", 3);
    const index = new Uint16Array(total * 4);
    const weight = new Float32Array(total * 4);
    let v = 0;
    parts.forEach((q) => {
      for (let k = 0; k < q.g.attributes.position.count; k += 1, v += 1) {
        index[v * 4] = q.i;
        weight[v * 4] = 1;
      }
    });
    g.setAttribute("skinIndex", new THREE.BufferAttribute(index, 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(weight, 4));
    return g;
  }

  /** Lean or turn moving part `i` by `angle` (a swing: forward is +; a plank: its far end up is +). */
  function set(play, i, angle) {
    const m = play.movers[i];
    if (m.angle !== angle) play.moved = true;
    m.angle = angle;
    if (!m.bone) return;
    if (m.kind.axis === "y") m.bone.rotation.y = m.rot + angle;
    else m.bone.rotation[m.kind.axis] = m.kind.axis === "x" ? -angle : angle;
  }

  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  /** Seat `s` of moving part `i` now: { x, y, z, heading, tilt } (tilt: forward lean of whoever sits there). */
  function seat(play, i, s) {
    const m = play.movers[i];
    const [sx, sy, sz, face] = m.kind.seats[s];
    const a = m.angle;
    const { axis } = m.kind;
    e.set(axis === "x" ? -a : 0, m.rot + (axis === "y" ? a : 0), axis === "z" ? a : 0, "YXZ");
    v.set(sx, sy, sz).applyEuler(e);
    const lean = axis === "x" ? -a : axis === "z" ? -a * Math.sign(Math.sin(face) || 1) : 0;
    return {
      x: m.at.x + v.x,
      y: m.at.y + v.y,
      z: m.at.z + v.z,
      heading: m.rot + face + (axis === "y" ? a : 0),
      tilt: lean,
    };
  }

  /** Where a playground's rides are used from, without building it (the walk graph and the prompts). */
  const ways = (name) => Object.assign({ poi: PLACES[name].poi }, routes(PLACES[name]));

  P.Playground = { build, ways, movers, set, seat, PLACES };
})((window.KQ = window.KQ || {}));
