/* ============================================================================
 * FILE: prayer-mat.js
 * PURPOSE: The prayer mat (sejadah) at a prayer. When the hero starts to pray, the mat can be laid:
 *          it unrolls in front of the hero, turned to the qibla, the hero steps onto it and prays on it
 *          (stand, bow, sujud with the forehead near its top end, sit), and it is rolled up afterwards.
 *          The choice ("Lay mat" / "Skip mat") is remembered, so next time it is automatic. The
 *          customisation sheet (prayer-mat-sheet.js) restyles the same mat live.
 * BUSINESS CONTEXT: owner request "when solat, open an option to lay a mat, which can be customised".
 *   Free, no wrong choice, no scolding. In a carpeted hall (the mosque hall, the Haram) it starts off
 *   but is allowed. The mat is ONE mesh (one draw call) built by figures/prayer-mat-mesh.js.
 * DEPENDENCIES: KQ.Sim.PrayerMat (rules), KQ.Figures.PrayerMatMesh, player.js, prayer-flow.js (calls
 *   begin / end / update and reads `laid`), loop.js (save), ui-core.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  const M = () => KQ.Sim.PrayerMat;
  const UNROLL_S = 0.45;
  const STEP_S = 0.7;
  const MIN_SCALE = 0.02;
  /** The kampung mosque's carpeted hall: this close to its centre (m) the floor is already carpet. */
  const HALL_CARPET_M = 9;

  /** The hall's carpet lies this far above the floor the hero stands on (m); a mat laid there lies on the carpet. */
  const CARPET = 0.012;

  const K = {
    mesh: null,
    laid: false,
    anim: null,
    spot: null,
    baseY: 0,
    lift: 0,
    raised: 0, // metres the hero stands above the floor
    preview: false,
  };

  /** The saved spec (cleaned). */
  const spec = () => (S().sim.mat = M().sanitize(S().sim.mat));

  /** Is the floor here a mosque carpet (the hall, or anywhere in the Haram)? */
  function carpeted(spot) {
    if (KQ.region === "haramain") return G.PrayerFlow.inCompound();
    const hall = S().world.pois && S().world.pois.mosque_hall;
    return Boolean(hall) && KQ.Game.U.dist(spot.x, spot.z, hall.pos.x, hall.pos.z) <= HALL_CARPET_M;
  }

  /** The mesh, built on first use and kept for later prayers (restyled to the saved spec). */
  function ensureMesh() {
    const Mesh = KQ.Figures.PrayerMatMesh;
    if (!K.mesh) K.mesh = Mesh.build(spec());
    else Mesh.restyle(K.mesh, spec());
    return K.mesh;
  }

  /** Put the mat (at unrolled fraction `t`, 0..1) at its place: its foot end stays fixed while it unrolls. */
  function place(t) {
    const m = K.mesh;
    const s = Math.max(MIN_SCALE, t);
    const L = M().SIZE.length;
    const fwd = [Math.sin(K.spot.heading), Math.cos(K.spot.heading)];
    const mid = M().matAt(K.spot.x, K.spot.z, K.spot.heading);
    const k = (L * (1 - s)) / 2; // slide the centre back toward the foot end
    m.position.set(mid.x - fwd[0] * k, K.baseY, mid.z - fwd[1] * k);
    m.rotation.y = K.spot.heading;
    m.scale.set(1, 1, s);
    m.visible = true;
  }

  /** Start the unroll (and the hero's step onto the mat) at a prayer spot. `y` is the floor height. */
  function lay(spot, y, instant, preview) {
    if (isLaid()) return;
    if (K.laid) finishRoll(); // laid again while it was still rolling up
    K.spot = { x: spot.x, z: spot.z, heading: spot.heading };
    K.lift = KQ.region !== "haramain" && carpeted(spot) ? CARPET : 0;
    K.baseY = y + K.lift;
    ensureMesh();
    if (!K.mesh.parent) S().scene.add(K.mesh);
    K.laid = true;
    K.preview = Boolean(preview);
    place(instant ? 1 : MIN_SCALE);
    if (instant) {
      if (!K.preview) raiseHero(1);
      return;
    }
    K.anim = { kind: "lay", t: 0 };
    stepOnStart();
    G.Audio.play("tap");
  }

  /** Stand the hero on the mat (a padded mat is 3 cm): `k` 0 = on the floor, 1 = on top of it, between = stepping up. */
  function raiseHero(k) {
    const P = S().player;
    const up = (M().SIZE.thick + K.lift) * k;
    const dy = up - K.raised;
    if (!dy) return;
    K.raised = up;
    P.pos.y += dy;
    P.base = (P.base || 0) + dy;
    G.Player.sync(P);
  }

  /** The hero starts a few steps behind the mat and walks onto it while it unrolls. */
  function stepOnStart() {
    const P = S().player;
    const from = M().stepOnFrom(K.spot.x, K.spot.z, K.spot.heading);
    K.anim.from = from;
    K.anim.pose = P.forcedPose;
    P.pos.x = from.x;
    P.pos.z = from.z;
    P.forcedPose = "walk";
    G.Player.sync(P);
  }

  /** Smooth 0..1 ease. */
  const ease = (x) => x * x * (3 - 2 * x);

  /** One frame of the walk onto the mat; the hero takes the pose of the step they are on at the end. */
  function stepOnFrame(a) {
    const P = S().player;
    const k = ease(Math.min(1, Math.max(0, (a.t - UNROLL_S * 0.5) / STEP_S)));
    P.pos.x = a.from.x + (K.spot.x - a.from.x) * k;
    P.pos.z = a.from.z + (K.spot.z - a.from.z) * k;
    raiseHero(Math.min(1, k * 4)); // the first step is onto its edge
    if (k >= 1) arrive(a);
    else G.Player.sync(P);
  }

  /** The walk onto the mat is over (or cut short): the hero stands on the spot in the pose of their step. */
  function arrive(a) {
    const P = S().player;
    P.pos.x = K.spot.x;
    P.pos.z = K.spot.z;
    if (P.forcedPose === "walk") P.forcedPose = a.pose || null;
    a.walked = true;
    G.Player.sync(P);
  }

  /** Per frame: the unroll and the walk onto the mat, or the roll-up. */
  function update(dt) {
    const a = K.anim;
    if (!a || !K.mesh) return;
    a.t += dt;
    if (a.kind === "lay") {
      place(ease(Math.min(1, a.t / UNROLL_S)));
      if (!a.walked) stepOnFrame(a);
      if (a.walked && a.t >= UNROLL_S) K.anim = null;
    } else {
      place(1 - ease(Math.min(1, a.t / UNROLL_S)));
      if (a.t >= UNROLL_S) finishRoll();
    }
  }

  /** The roll-up is done: take the mat out of the scene (it is kept for the next prayer). */
  function finishRoll() {
    K.anim = null;
    K.laid = false;
    K.preview = false;
    if (K.mesh && K.mesh.parent) K.mesh.parent.remove(K.mesh);
  }

  /** Roll the mat up (animated; instantly when `instant`). The hero's feet come back down. */
  function rollUp(instant) {
    if (!K.laid) return;
    if (!K.preview) raiseHero(0);
    const laying = K.anim && K.anim.kind === "lay" ? K.anim : null;
    if (laying && !laying.walked) arrive(laying);
    if (instant || !K.mesh) return finishRoll();
    K.anim = { kind: "roll", t: laying ? Math.max(0, UNROLL_S - laying.t) : 0 }; // from the length it has now
  }

  /**
   * A prayer opens at `spot` (x, z, y, heading) with the stepper already up: lay the mat when the
   * child chose it before ("automatic"), else leave the offer on the card.
   */
  function begin(spot, y) {
    K.raised = 0; // the new lock put the hero on the floor again
    if (K.laid) finishRoll();
    if (M().wantsAuto(spec(), carpeted(spot))) lay(spot, y);
  }

  /** The prayer is over (or abandoned): roll the mat up. */
  function end() {
    rollUp(false);
  }

  /** Is the mat down (or unrolling) for the prayer? */
  const isLaid = () => K.laid && !(K.anim && K.anim.kind === "roll");

  /** The card's Lay mat / Skip mat button: lay or roll it and remember the choice for next time. */
  function toggle(spot, y) {
    const here = carpeted(spot);
    if (isLaid()) {
      rollUp(false);
      S().sim.mat = M().remember(spec(), here, false);
      G.UI.toast("No mat this time. You can lay it again any time.", "hint", 2600);
    } else {
      lay(spot, y);
      S().sim.mat = M().remember(spec(), here, true);
      G.UI.toast("Your mat is ready. Next time it is laid for you.", "good", 2600);
    }
    G.Loop.save();
    return isLaid();
  }

  /** The mat restyled live (the customisation sheet); a laid mat changes under the hero at once. */
  function restyle(next) {
    if (K.mesh) KQ.Figures.PrayerMatMesh.restyle(K.mesh, M().sanitize(next));
  }

  /** What a test can see: is it laid, where, how far it is turned from the qibla, is the hero on it. */
  function debug() {
    const P = S() && S().player;
    const out = {
      laid: K.laid,
      rolling: Boolean(K.anim && K.anim.kind === "roll"),
      unrolling: Boolean(K.anim && K.anim.kind === "lay"),
      spec: S() && S().sim ? Object.assign({}, S().sim.mat) : null,
      inScene: Boolean(K.mesh && K.mesh.parent),
      materials: K.mesh ? [].concat(K.mesh.material).length : 0,
    };
    if (!K.mesh || !K.laid || !P) return out;
    const m = K.mesh;
    const L = M().SIZE;
    const dx = P.pos.x - m.position.x;
    const dz = P.pos.z - m.position.z;
    const c = Math.cos(m.rotation.y);
    const s = Math.sin(m.rotation.y);
    out.heading = m.rotation.y;
    out.pos = { x: m.position.x, y: m.position.y, z: m.position.z };
    out.scale = m.scale.z;
    out.local = { x: dx * c - dz * s, z: dx * s + dz * c }; // the hero in the mat's own axes
    out.heroOn = Math.abs(out.local.x) <= L.width / 2 && Math.abs(out.local.z) <= L.length / 2;
    out.qiblaErrDeg = M().angleBetween(m.rotation.y, P.heading);
    return out;
  }

  G.PrayerMat = {
    begin,
    end,
    update,
    lay,
    rollUp,
    toggle,
    restyle,
    isLaid,
    carpeted,
    spec,
    debug,
    state: K,
    ensureMesh,
    place,
  };
})((window.KQ = window.KQ || {}));
