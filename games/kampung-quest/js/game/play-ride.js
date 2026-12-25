/* ============================================================================
 * FILE: play-ride.js
 * PURPOSE: Using a playground (G.PlayRide): the hero climbs a slide and whooshes down, swings, rocks on the see-saw,
 *          turns on the merry-go-round, climbs the dome or the net, bounces on a spring rider and spins the compass. Getting on and off is a short
 *          scripted scene (G.HomeSeq); on a swing, see-saw, wheel or rider the big Action button gives a push ("Higher")
 *          and the second tile gets off. It costs nothing, it takes no time limit and nothing can go wrong.
 *          It also keeps every moving part going while the crowd's children sit on it (crowd-play.js).
 * BUSINESS CONTEXT: PLAY-033 ("let the user interact with playground slides and so on").
 * DEPENDENCIES: KQ.Sim.PlayRide (the motion), the world's `plays` (world/playground.js), home-seq.js, player.js,
 *   camera.js, audio.js, action-words.js / centre-actions.js (the buttons).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  const Q = () => G.HomeSeq;
  const M = () => KQ.Sim.PlayRide;
  const PG = () => KQ.WorldParts.Playground;
  const PI = Math.PI;
  /** Per seat ride: the pose, what a push is called, the line on getting on, and the camera (side, distance). */
  const RIDES = {
    swing: { pose: "swing", push: "Higher", say: "Up, up and away! Tap Higher to swing higher.", yaw: 1.25, dist: 6.6 }, // prettier-ignore
    seesaw: { pose: "seesaw", push: "Bounce", say: "Up and down we go!", yaw: 1.35, dist: 6 },
    wheel: { pose: "spin_sit", push: "Faster", say: "Round and round! Tap Faster to spin faster.", yaw: null, dist: 6.2 }, // prettier-ignore
    duck: { pose: "spring", push: "Bounce", say: "Giddy up, little duck!", yaw: 0.9, dist: 4.6 },
    boat: { pose: "spring", push: "Bounce", say: "Row, row, little boat!", yaw: 0.9, dist: 4.6 },
  };
  /** How long a child counts as sitting on something after it was last drawn there (seconds). */
  const RECENT = 0.6;
  /** Playgrounds farther from the hero than this stand still (metres). */
  const ACTIVE = 70;
  let run = { id: null, phase: "idle", mover: -1, seat: 0, count: 0 };
  /** The motion states of each playground's parts. */
  const motions = new WeakMap();
  let clock = 0;

  const plays = () => (S().world && S().world.plays) || [];
  const away = (p) => {
    const it = p.items[0];
    return Math.hypot(it.x - S().player.pos.x, it.z - S().player.pos.z);
  };
  /** The playground in use, else the one nearest the hero. */
  function play() {
    if (run.play) return run.play;
    return plays().reduce((best, p) => (!best || away(p) < away(best) ? p : best), null);
  }
  const smooth = (k) => k * k * (3 - 2 * k);

  /** The motion state of every moving part of a playground. */
  function parts(p) {
    const own = p || play();
    if (!motions.has(own))
      motions.set(
        own,
        own.movers.map((m, i) => ({
          st: M().create(m.id === "duck" || m.id === "boat" ? "rider" : m.id, i * 1.7),
          on: false,
          kids: m.kind.seats.map(() => -9),
        })),
      );
    return motions.get(own);
  }

  /** A child of the crowd sits on seat `s` of part `i` of playground `p` this frame. */
  function kidOn(p, i, s) {
    parts(p)[i].kids[s] = clock;
  }
  /** Is seat `s` of part `i` of playground `p` the hero's (also while getting on or off)? */
  const heroOn = (p, i, s) => run.play === p && run.mover === i && run.seat === s;

  /** Keep every part of a playground moving that somebody sits on, and let the others come to rest. */
  function animate(p, dt) {
    parts(p).forEach((q, i) => {
      if (!p.movers[i].kind.seats.length) return; // the compass turns only by hand (spinScene)
      const hero = run.play === p && run.mover === i;
      const on = hero || q.kids.some((t) => clock - t < RECENT);
      if (on !== q.on) M().occupy(q.st, on);
      q.on = on;
      // children keep a merry-go-round turning; the hero's own push does the rest
      if (on && q.st.kind === "wheel" && q.st.spin < 0.55) M().push(q.st);
      if (on || q.st.amp > 0 || q.st.spin > 0) PG().set(p, i, M().step(q.st, dt));
    });
  }

  // ------------------------------------------------------------------ the hero on a seat
  /** Put a body with this much drop from hips to seat on a seat: { x, y, z, heading, tilt }. */
  function bodyAt(q, drop) {
    return {
      x: q.x - Math.sin(q.tilt) * Math.sin(q.heading) * drop,
      y: q.y - Math.cos(q.tilt) * drop,
      z: q.z - Math.sin(q.tilt) * Math.cos(q.heading) * drop,
      heading: q.heading,
      tilt: q.tilt,
    };
  }

  /** Lean the hero's figure forward (+) or back; 0 puts it upright again. */
  function lean(tilt) {
    const g = S().player.group;
    g.rotation.order = "YXZ";
    g.rotation.x = tilt;
  }

  /** Where the hero's body is on the seat right now. */
  function seated() {
    const q = PG().seat(play(), run.mover, run.seat);
    return bodyAt(q, KQ.Figures.seatDrop(S().player.rig));
  }

  /** Move the held hero to a body pose. */
  function put(b) {
    const P = S().player;
    P.pos.set(b.x, b.y, b.z);
    P.base = b.y;
    P.heading = b.heading;
    lean(b.tilt || 0);
    G.Player.sync(P);
  }

  /** A blend from the pose `a` to the (moving) pose `b()`, over `dur` seconds, with a little hop. */
  function glide(b, dur, pose, hop) {
    let a = null;
    return {
      dur,
      start() {
        const P = S().player;
        a = { x: P.pos.x, y: P.pos.y, z: P.pos.z, heading: P.heading, tilt: P.group.rotation.x };
        G.Player.lock(P, null, pose);
      },
      tick(k) {
        const e = smooth(k);
        const t = b();
        const mix = (u, w) => u + (w - u) * e;
        put({
          x: mix(a.x, t.x),
          y: mix(a.y, t.y) + (hop || 0) * Math.sin(e * PI),
          z: mix(a.z, t.z),
          heading: Q().lerpAngle(a.heading, t.heading, e),
          tilt: mix(a.tilt, t.tilt || 0),
        });
      },
    };
  }

  /** Along a line of points in `dur` seconds: o = { pose, heading (fixed), tilt(at), ease(k), start, each(at, k) }. */
  function way(pts, dur, o) {
    return {
      dur,
      start() {
        G.Player.lock(S().player, null, o.pose);
        if (o.start) o.start();
      },
      tick(k) {
        const at = M().along(pts, o.ease ? o.ease(k) : k);
        const heading = o.heading === undefined ? at.heading : o.heading;
        put({ x: at.x, y: at.y, z: at.z, heading, tilt: o.tilt ? o.tilt(at) : 0 });
        if (o.each) o.each(at, k);
      },
    };
  }

  /** Seconds to walk a line of points at 1.9 m/s. */
  function walkTime(pts, speed) {
    let d = 0;
    for (let i = 1; i < pts.length; i += 1)
      d += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y, pts[i].z - pts[i - 1].z);
    return Math.max(0.1, d / (speed || 1.9));
  }

  /** The hero's own spot as a point. */
  const here = () => ({ x: S().player.pos.x, y: S().player.pos.y, z: S().player.pos.z });
  const ground = (p) => ({ x: p.x, y: S().world.heightAt(p.x, p.z), z: p.z });

  /** Film the hero along the points `pts` from about `yaw`: the camera takes the nearest side with a free sight. */
  const film = (pts, yaw, dist, lift) => G.CamScene.along(pts, yaw, dist, lift);

  // ------------------------------------------------------------------ the slide and the dome
  /** What the rider takes along sits under him (a ring, a mat); shown from the first step down. */
  function prop(r, on, at) {
    const m = run.play && run.play.props && run.play.props[r.id];
    if (!m) return;
    m.visible = on;
    if (on) m.position.set(at.x, at.y - 0.1, at.z);
    if (on) m.rotation.set(at.slope || 0, at.heading || 0, 0, "YXZ");
    KQ.WorldParts.Env.moved(m);
  }

  /** A long climb can be skipped: the button ends the whole scene, and the hero stands at its end. */
  function skippable(r) {
    if (r.upTime) G.RideUI.skip(true, "Skip to the end", () => Q().skip(), "Skip");
  }

  /** Down a water slide on a ring or a mat: round its bends, and a splash at the end. */
  function whoosh(r) {
    return [
      way(r.down, r.downTime, {
        pose: "slide",
        ease: M().slideWay,
        tilt: (at) => at.slope * 0.6,
        each: (at) => prop(r, true, at),
        start() {
          film(r.down, r.rot + PI * 0.8, 7.6, 1.1);
          G.Audio.play("whee");
          G.Expr.flash("laugh", r.downTime);
          G.UI.toast(r.line, "good", 2600);
        },
      }),
      {
        dur: 0.8,
        start() {
          G.Audio.play("splash");
          G.UI.toast("Splash!", "good", 1800);
        },
      },
      glide(() => Object.assign({ heading: S().player.heading, tilt: 0 }, ground(r.off)), 0.8, "idle", 0.5), // prettier-ignore
      {
        dur: 0.9,
        start() {
          prop(r, false);
          G.Player.lock(S().player, null, "hop");
        },
      },
    ];
  }

  /** Up the steps (or the net), sit down, whoosh, walk off. */
  function slideScene(r) {
    const P = S().player;
    const first = [here(), ground(r.up[0])];
    const top = r.down[0];
    const side = r.rot + (r.climb === "climb" ? PI + 0.9 : PI * 0.92);
    const steps = [
      way(first, walkTime(first), { pose: "walk", start: () => film(r.up, side, 5.4, 1) }),
      way(r.up, r.upTime || walkTime(r.up, 1.25), {
        pose: r.climb,
        start() {
          skippable(r);
          G.Audio.play("step");
        },
      }),
    ];
    if (r.over) steps.push(way(r.over, walkTime(r.over), { pose: "walk" }));
    const face = M().along(r.down, 0.5).heading;
    const sit = () => ({ x: top.x, y: top.y, z: top.z, heading: face, tilt: 0 });
    steps.push(glide(sit, 0.7, "sit_legs"));
    if (r.prop) return steps.concat(whoosh(r));
    // down: from the side of the chute's foot, so he comes towards the picture and never into it
    return steps.concat([
      way(r.down, 1.7, {
        pose: "slide",
        ease: M().slideWay,
        heading: face,
        tilt: (at) => at.slope * 0.85,
        start() {
          film(r.down, face + PI * 0.72, 5, 0.9);
          G.Audio.play("whee");
          G.Expr.flash("laugh", 2.2);
        },
      }),
      glide(() => Object.assign({ heading: face, tilt: 0 }, ground(r.off)), 0.6, "idle", 0.12),
      { dur: 0.9, start: () => G.Player.lock(P, null, "hop") },
    ]);
  }

  /** Up the dome (or the rope net), a wave from the top, down again backwards. */
  function domeScene(r) {
    const { up } = r;
    const first = [here(), ground(up[0])];
    const face = M().along(up, 0.4).heading;
    const back = up
      .slice()
      .reverse()
      .concat([ground(play().use[r.id])]);
    if (r.look) return towerScene(r, first, back);
    const o = { pose: "climb", heading: face };
    return [
      way(first, walkTime(first), { pose: "walk", start: () => film(up, face + 0.7, 5.6, 1) }),
      way(up, 2.6, Object.assign({ start: () => G.Audio.play("jump") }, o)),
      {
        dur: 1.6,
        start() {
          G.Player.lock(S().player, null, "wave");
          G.Expr.flash("laugh", 1.8);
          G.UI.toast(r.say || "You can see the whole playground from here!", "good", 2400);
        },
      },
      way(back, 2.4, o),
    ];
  }

  /** Birds that live in the mangroves of Pasir Ris; one is spotted from the top each time. */
  const BIRDS = [
    "Look, a grey heron! It stands very still to catch fish.",
    "A collared kingfisher! See its bright blue wings.",
    "There, an egret, white as a cloud.",
    "A little sunbird! It drinks from the flowers.",
  ];

  /** Up the stairs of the bird tower, a slow look over the mangroves, and down again. */
  function towerScene(r, first, back) {
    const top = r.up[r.up.length - 1];
    return [
      way(first, walkTime(first), { pose: "walk", start: () => film(r.up, r.rot + 0.7, 8, 1) }),
      way(r.up, r.upTime, { pose: "walk", start: () => skippable(r) }),
      {
        dur: 5,
        start() {
          G.Player.lock(S().player, null, "wave");
          G.Audio.play("good");
          G.UI.toast(BIRDS[Math.floor(Math.random() * BIRDS.length)], "good", 4600);
        },
        tick(k) {
          const at = { x: top.x, y: top.y + 0.6, z: top.z };
          G.Camera.shot({ target: at, yaw: -0.6 + k * 2.2, pitch: 0.12, dist: 5, lift: 0.8, rate: 3, open: true, near: G.CamScene.NEAR });
        },
      },
      way(back, r.upTime * 0.7, { pose: "walk", start: () => film(back, r.rot + 0.7, 8, 1) }),
    ]; // prettier-ignore
  }

  /** Where the compass's yellow arm may stop: the quarter turns from "up", as on a map. */
  const POINTS = [
    "North! That way are the beach and the sea.",
    "East! That way is the mosque.",
    "South! That way is the bus stop.",
    "West! That way are Downtown East and the MRT.",
  ];

  /** Turn the compass on its board: three rounds and a bit, slower and slower. */
  function spinScene() {
    const p = play();
    const i = p.movers.findIndex((m) => m.id === "compass");
    const first = [here(), ground(p.use.compass)];
    const from = p.movers[i].angle % (2 * PI);
    const quarter = Math.floor(Math.random() * 4);
    const to = 6 * PI + (quarter * PI) / 2;
    const face = Math.atan2(p.movers[i].at.x - first[1].x, p.movers[i].at.z - first[1].z);
    return [
      way(first, walkTime(first), {
        pose: "walk",
        start: () => film(first, face + 0.55, 4.2, 1.1),
      }),
      {
        dur: 2.6,
        start() {
          put(Object.assign({ heading: face, tilt: 0 }, first[1]));
          G.Player.lock(S().player, null, "climb");
          G.Audio.play("whee");
        },
        tick: (k) => PG().set(p, i, from + (to - from) * (1 - (1 - k) ** 3)),
      },
      {
        dur: 1.1,
        start() {
          G.Player.lock(S().player, null, "hop");
          G.Audio.play("good");
          G.UI.toast(POINTS[quarter], "good", 3200);
        },
      },
    ];
  }

  // ------------------------------------------------------------------ getting on and off a seat
  /** The free seat of this kind nearest the hero (a seat with a child on it only when none is free). */
  function pickSeat(id) {
    const P = S().player.pos;
    let best = null;
    play().movers.forEach((m, i) => {
      if (m.id !== id) return;
      m.kind.seats.forEach((_, s) => {
        const q = PG().seat(play(), i, s);
        const taken = clock - parts()[i].kids[s] < RECENT ? 50 : 0;
        const d = Math.hypot(q.x - P.x, q.z - P.z) + taken;
        if (!best || d < best.d) best = { i, s, d };
      });
    });
    return best;
  }

  /** Sit down on it: walk up, hop on, and off it goes. */
  function getOn(id) {
    const seat = pickSeat(id);
    const r = RIDES[id];
    Object.assign(run, { mover: seat.i, seat: seat.s });
    const pts = [here(), ground(play().use[id])];
    const steps = walkTime(pts) > 0.3 ? [way(pts, walkTime(pts), { pose: "walk" })] : [];
    steps.push(glide(seated, 0.6, r.pose, 0.18));
    Q().play(steps, () => ride(id), "play");
  }

  /** On the seat: the buttons appear and the equipment does the rest. */
  function ride(id) {
    run.phase = "on";
    const r = RIDES[id];
    const at = here();
    film([at, at], S().player.heading + (r.yaw === null ? 0.6 : r.yaw), r.dist);
    G.Audio.play("sit");
    G.Expr.flash("laugh", 2);
    G.UI.toast(RIDES[id].say, "good", 2800);
  }

  /** A push from the hero: higher, faster. */
  function pushOn() {
    if (run.phase !== "on") return;
    const lively = M().push(parts()[run.mover].st);
    run.count += 1;
    G.Audio.play(lively > 0.98 ? "whee" : "jump");
    G.Expr.flash("laugh", 1.4);
    if (lively > 0.98 && !run.top) {
      run.top = true;
      G.UI.toast("Wheee! That is as " + (run.id === "swing" ? "high" : "fast") + " as it goes!", "good", 2400); // prettier-ignore
    }
  }

  /** Off the seat, back on the ground beside it. */
  function getOff() {
    if (run.phase !== "on") return;
    run.phase = "out";
    const spot = Object.assign({ tilt: 0 }, ground(play().use[run.id]));
    const { x, z } = play().items.find((it) => it.id === run.id);
    spot.heading = Math.atan2(spot.x - x, spot.z - z);
    Q().play([glide(() => spot, 0.6, "idle", 0.16)], finish, "play");
  }

  /** Hand the hero back. */
  function finish() {
    const P = S().player;
    lean(0);
    const id = run.id;
    G.Player.place(P, P.pos.x, P.pos.z, P.heading, S().world.heightAt);
    G.Player.release(P);
    G.Camera.clearShot();
    G.RideUI.skip(false);
    Object.values((run.play && run.play.props) || {}).forEach((m) => (m.visible = false));
    run = { id: null, phase: "idle", mover: -1, seat: 0, count: 0 };
    G.MissionFlow.notify({ type: "take", target: "play_" + id });
  }

  /** May the hero play now? Says why not. */
  function ready() {
    if (run.id || !play() || S().player.locked) return false;
    if (!G.Vehicles.mounted() && !G.Mounts.riding()) return true;
    G.UI.toast("Get off first, then come and play.", "hint", 2600);
    return false;
  }

  /** A press on one of the playground's buttons. */
  function press(id) {
    const what = id.replace("play_", "");
    if (what === "push") return pushOn();
    if (what === "off") return getOff();
    if (!ready()) return undefined;
    run = { id: what, phase: "in", mover: -1, seat: 0, count: 0, play: play() };
    G.Player.lock(S().player, null, "idle");
    const r = play().rides[what];
    if (r) Q().play(r.kind === "slide" ? slideScene(r) : domeScene(r), finish, "play");
    else if (what === "compass") Q().play(spinScene(), finish, "play");
    else getOn(what);
    return undefined;
  }

  /** The two buttons while on a seat: push, and get off. */
  function targets() {
    const P = S().player.pos;
    const one = (id, label, aria) => ({
      kind: "obj",
      id,
      label,
      aria,
      x: P.x,
      z: P.z,
      dist: 0,
      enabled: true,
      h: 2.2,
      key: G.CentreActions.key(id),
    });
    return [
      one("play_push", RIDES[run.id].push, RIDES[run.id].push),
      one("play_off", "Get off", "Get off the " + (run.id === "wheel" ? "merry-go-round" : run.id)),
    ];
  }

  /** Once a frame: move the equipment, and the hero with it. */
  function update(dt) {
    if (!plays().length) return;
    clock += dt;
    plays().forEach((p) => (p === run.play || away(p) < ACTIVE) && animate(p, dt));
    if (run.phase !== "on") return;
    put(seated());
    const at = phase();
    if (at !== null) S().player.anim.setPhase(at);
  }

  /** The hero's animation phase on a seat follows the equipment (0..1), or null when not riding. */
  function phase() {
    if (run.phase !== "on") return null;
    const { st } = parts()[run.mover];
    return st.kind === "wheel" ? null : st.phase / (2 * PI);
  }

  /** The state for the hooks and tests. */
  function debug() {
    const q = run.mover >= 0 ? parts()[run.mover] : null;
    return {
      id: run.id,
      phase: run.phase,
      pushes: run.count,
      lively: q ? M().liveliness(q.st) : 0,
      angle: q ? q.st.angle : 0,
    };
  }

  G.PlayRide = {
    press,
    targets,
    update,
    kidOn,
    heroOn,
    bodyAt,
    phase,
    state: (p, i) => parts(p)[i].st,
    clock: () => clock,
    riding: () => run.phase === "on",
    busy: () => run.id !== null,
    /** Is the hero on this climb or slide (a route of the playground) now? */
    using: (r) => run.id === r.id && run.play !== undefined && run.play.rides[r.id] === r,
    debug,
  };
})((window.KQ = window.KQ || {}));
