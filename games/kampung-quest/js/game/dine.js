/* ============================================================================
 * FILE: dine.js
 * PURPOSE: A real meal for a figure: the dish on the table (or held in the left hand when standing), a spoon
 *          or a pinch of food or a glass in the right hand, and a bite cycle that brings the right hand from
 *          the plate to the mouth and back, solved from the rig's own arm and head so Lego, chibi and
 *          grown-up bodies all reach. Used by the hero's eating card (a bite per tap) and by neighbours who
 *          sit with food at the hawker (a slow loop with pauses).
 * BUSINESS CONTEXT: "Improve the interactions of sitting, eating ..." (features/kampung-quest-homes/
 *   notes-interactions.md). Right hand for eating and drinking (Islamic etiquette). Props are pooled meshes
 *   (figures/props.js, one draw call each, freed when the meal ends).
 * DEPENDENCIES: KQ.Figures.Reach / Props, rig.post (the animator's after-pose hook), audio (optional).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const F = () => KQ.Figures;
  /** Bite cycle speed (cycles per second) for the hero's tap-a-bite and for a neighbour's slow meal. */
  const RATE_HERO = 0.55;
  const RATE_NPC = 0.26;
  /** At most this many neighbours eat with props at once (each costs two draw calls). */
  const MAX_NPC = 4;
  const live = new Set();
  const A = {
    plate: new THREE.Vector3(),
    mouth: new THREE.Vector3(),
    hand: new THREE.Vector3(),
    left: new THREE.Vector3(),
    q: new THREE.Quaternion(),
  };

  const smooth = (x) => x * x * (3 - 2 * x);

  /** How far along the plate -> mouth path the hand is at cycle phase c (0 = at the plate, 1 = at the mouth). */
  function pathAt(c) {
    if (c < 0.15) return 0; // a scoop at the plate
    if (c < 0.5) return smooth((c - 0.15) / 0.35); // up to the mouth
    if (c < 0.7) return 1; // a bite, a chew
    if (c < 0.95) return 1 - smooth((c - 0.7) / 0.25); // back to the plate
    return 0;
  }

  /** The tool for a style: a spoon, a pinch of food, a glass; the glass also starts on the table. */
  function toolFor(how) {
    if (how === "spoon") return F().Props.acquire("spoon");
    if (how === "drink") return F().Props.acquire("cup");
    return F().Props.acquire("morsel");
  }

  /** Where the dish sits for a seat: on its table, near the table's edge, within an arm's reach of the seat. */
  function plateSpot(seat, out) {
    if (!seat || !seat.table) return null;
    const dx = seat.table.x - seat.x;
    const dz = seat.table.z - seat.z;
    const len = Math.hypot(dx, dz) || 1;
    return out.set(seat.x + (dx / len) * 0.36, seat.table.top, seat.z + (dz / len) * 0.36);
  }

  /**
   * Start a meal on a rig.
   * @param {object} rig the figure's rig (group.userData.rig)
   * @param {object} o { item: menu id, seat?: a table seat from G.Seats (else the dish is held), auto?: loop
   *   with pauses (a neighbour), onBite?: fn, extras?: prop kinds set beside the plate }
   * @returns {object|null} the meal handle (pass to `end`), or null when props are not available
   */
  function begin(rig, o) {
    if (!rig || !rig.group || !F().Props || !F().Reach) return null;
    const info = F().Props.kindFor(o.item);
    const d = {
      rig,
      how: info.how,
      kind: info.kind,
      seat: o.seat || null,
      auto: Boolean(o.auto),
      onBite: o.onBite || null,
      dish: F().Props.acquire(info.kind),
      tool: toolFor(info.how),
      held: !(o.seat && o.seat.table),
      extras: [],
      c: 1,
      w: 0,
      on: true,
      queued: 0,
      pause: 0.6,
      bites: 0,
      ate: false,
    };
    mount(d);
    if (!d.held && o.extras) addExtras(d, o.extras);
    rig.post = (dt) => step(d, dt);
    live.add(d);
    return d;
  }

  /** Put the dish on the table (or in the left hand) and the tool in the right hand. */
  function mount(d) {
    const rig = d.rig;
    const world = rig.group.parent;
    if (d.held) rig.holdL.add(d.dish);
    else if (world) world.add(d.dish);
    if (!d.held) placeDish(d);
    rig.holdR.add(d.tool);
    d.tool.visible = d.how !== "hand";
    if (d.how === "drink") d.tool.rotation.set(0, 0, 0);
    if (d.how === "spoon") d.tool.rotation.set(0.0, 0, 0);
  }

  /** Side pieces on the table beside the dish (a glass, dates, a coffee cup), to the right of the plate. */
  function addExtras(d, kinds) {
    const world = d.rig.group.parent;
    if (!world || !plateSpot(d.seat, A.plate)) return;
    const dx = d.seat.table.x - d.seat.x;
    const dz = d.seat.table.z - d.seat.z;
    const len = Math.hypot(dx, dz) || 1;
    const fx = dx / len;
    const fz = dz / len;
    kinds.forEach(function (kind, i) {
      const m = F().Props.acquire(kind);
      const side = 0.24 + 0.13 * i;
      m.position.set(
        A.plate.x - fz * side + fx * 0.04,
        A.plate.y,
        A.plate.z + fx * side + fz * 0.04,
      );
      world.add(m);
      d.extras.push(m);
    });
  }

  /** Rest a table dish on the table top (world position; its origin is the middle of its base). */
  function placeDish(d) {
    if (!plateSpot(d.seat, A.plate)) return;
    d.dish.position.set(A.plate.x, A.plate.y, A.plate.z);
  }

  /** The world point of the dish now (on the table, or just above the left hand). */
  function dishPoint(d, out) {
    if (!d.held) return plateSpot(d.seat, out);
    d.rig.holdL.getWorldPosition(out);
    return out.set(out.x, out.y + 0.04, out.z);
  }

  /** The left hand's job while eating: hold the dish out when standing, rest on the table / lap when seated. */
  function leftHand(d, w) {
    const rig = d.rig;
    const dims = rig.dims;
    if (d.held) {
      rig.torso.updateWorldMatrix(true, false);
      A.left.set(0.06, dims.torsoH * 0.38, dims.torsoD * 0.5 + 0.13);
      rig.torso.localToWorld(A.left);
      F().Reach.hand(rig, "L", A.left, w);
      return;
    }
    if (d.how === "hand" || d.how === "spoon") {
      // steady the dish at its edge
      dishPoint(d, A.left);
      const side = Math.sin(rig.group.rotation.y + Math.PI / 2);
      const side2 = Math.cos(rig.group.rotation.y + Math.PI / 2);
      A.left.set(A.left.x + side * 0.13, A.left.y + 0.02, A.left.z + side2 * 0.13);
      F().Reach.hand(rig, "L", A.left, w * 0.9);
    }
  }

  /** Keep a held dish flat (world-upright) whatever the left wrist does. */
  function levelDish(d) {
    if (!d.held) return;
    d.rig.holdL.getWorldQuaternion(A.q).invert();
    d.dish.quaternion.copy(A.q);
    d.dish.position.set(0, 0, 0);
  }

  /** The right hand's target for cycle phase c: the dish, then the mouth (with a small arc between). */
  function handTarget(d, c) {
    const f = pathAt(c);
    dishPoint(d, A.plate);
    F().Reach.mouth(d.rig, A.mouth);
    const mouthHold = d.how === "drink" ? 0.0 : 0.045;
    A.mouth.y -= mouthHold;
    A.hand.lerpVectors(A.plate, A.mouth, f);
    A.hand.y += Math.sin(f * Math.PI) * 0.05;
    A.hand.y += d.how === "drink" ? 0.03 : 0.045 * (1 - f); // the spoon's bowl dips just into the dish
    return f;
  }

  /** The body's part of a bite: lean to the dish, straighten and nod at the mouth, a chew. */
  function bodyLean(d, f, c, w) {
    const rig = d.rig;
    const lean = d.held ? 0.1 : 0.3;
    rig.torso.rotation.x += lean * (1 - f) * w;
    const chew = c > 0.5 && c < 0.7 ? Math.sin((c - 0.5) * 60) * 0.03 : 0;
    rig.head.rotation.x += (0.2 * (1 - f) + chew) * w;
    if (d.how === "drink") rig.head.rotation.x -= 0.18 * f * w;
  }

  /** A drink tilts toward the mouth as it arrives; a spoon / pinch goes level. */
  function toolPose(d, f) {
    if (d.how === "drink") {
      d.rig.holdR.getWorldQuaternion(A.q).invert();
      d.tool.quaternion.copy(A.q);
      d.tool.rotateX(-0.9 * f);
      d.tool.position.set(0, -0.015, 0.03);
    } else if (d.how === "spoon") d.tool.rotation.set(-0.5 * f, 0, 0);
    d.tool.visible = d.how !== "hand" || (d.c > 0.15 && d.c < 0.85);
  }

  /** Advance the loop: wait for a tap (hero) or the next pause (a neighbour), then run one cycle. */
  function advance(d, dt) {
    if (d.c < 1) {
      const was = d.c;
      d.c = Math.min(1, d.c + dt * (d.auto ? RATE_NPC : RATE_HERO));
      if (was < 0.5 && d.c >= 0.5) bite(d);
      return;
    }
    if (d.auto) {
      d.pause -= dt;
      if (d.pause <= 0) {
        d.c = 0;
        d.pause = 0.8 + Math.random() * 2.4;
      }
    } else if (d.queued > 0) {
      d.queued -= 1;
      d.c = 0;
    }
  }

  /** The mouthful: a soft sound (only for the hero, so a row of neighbours does not rattle) and the callback. */
  function bite(d) {
    d.bites += 1;
    if (d.onBite) d.onBite(d);
  }

  /** One frame, after the animator has posed the rig. */
  function step(d, dt) {
    d.w = U.clamp(d.w + (d.on ? dt * 3 : -dt * 3), 0, 1);
    if (!d.on && d.w <= 0) return finish(d);
    advance(d, dt);
    const w = smooth(d.w);
    if (!d.held) placeDish(d);
    const f = handTarget(d, d.c);
    bodyLean(d, f, d.c, w);
    d.rig.group.updateMatrixWorld(true);
    leftHand(d, w);
    levelDish(d);
    toolPose(d, f);
    d.rig.torso.updateWorldMatrix(true, true);
    F().Reach.hand(d.rig, "R", A.hand, w);
  }

  /** Hero: take one more bite now (or right after the one in progress). */
  function takeBite(d) {
    if (!d || !d.on) return;
    if (d.c >= 1) d.c = 0;
    else d.queued = Math.min(1, d.queued + 1);
  }

  /** Stop eating: the arm eases back to the pose, then the props go back to the pool. */
  function end(d, now) {
    if (!d) return;
    d.on = false;
    if (now) finish(d);
  }

  /** Free the props and the hook. */
  function finish(d) {
    if (!live.has(d)) return;
    live.delete(d);
    if (d.rig.post) d.rig.post = null;
    F().Props.release(d.dish);
    F().Props.release(d.tool);
    d.extras.forEach((m) => F().Props.release(m));
    d.extras.length = 0;
    d.dead = true;
  }

  /** How many neighbours may start a meal with props right now. */
  function room() {
    let n = 0;
    live.forEach((d) => (n += d.auto ? 1 : 0));
    return n < MAX_NPC;
  }

  G.Dine = { begin, takeBite, end, room, active: () => live.size, plateSpot };
})((window.KQ = window.KQ || {}));
