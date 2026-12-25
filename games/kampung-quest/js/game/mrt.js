/* ============================================================================
 * FILE: mrt.js
 * PURPOSE: The MRT ride (G.Mrt.ride) as one scripted scene on G.HomeSeq: tap the fare gate, walk through, ride the
 *          escalator up to the platform, the train slides in and its doors open, walk into the furnished carriage and
 *          hold a pole, the doors close and the carriage really runs along the viaduct to the other station (the
 *          camera is inside, the windows show the town go by), the doors open and the hero walks out, rides the DOWN
 *          escalator (carried, as in free play: escalator-ride.js) and through the gates. A hero who walked up to
 *          the platform on her own can tap the gate spot above the concourse and board from the deck. "Skip ride"
 *          finishes the scene at once. The hero is held for the
 *          whole scene; nothing here costs coins or can fail.
 * BUSINESS CONTEXT: PLAY-018 S2 (MRT between the kampung-side station and the town-centre station).
 * DEPENDENCIES: home-seq.js, player.js, camera.js, audio.js, the world's `train` and LAYOUT.centre.mrt.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  const Q = () => G.HomeSeq;
  const PI = Math.PI;
  /** Seconds of a ride: the longer the way the longer, at about 13 m/s; the hero's pace on foot and on the escalator (m/s). */
  const RIDE = { min: 10, max: 26, pace: 13 };
  const WALK = 1.9;
  /** Hall floor height, and the platform strip (z) the hero walks along between the escalator opening and the screen doors. */
  const GROUND = 0.12;
  /** Where the hero stands in the carriage, beside the poles (x from the train's centre, z from the track) and the platform door spot. */
  const IN = { x: 1.2, z: 0.3 };
  const STAND_Z = -48.4;
  let riding = false;
  let info = { phase: "idle", aboard: false, from: null, to: null, skipped: false };

  const M = () => KQ.WorldParts.LAYOUT.centre.mrt;
  const train = () => S().world.train;
  const floorY = () =>
    M().deckY + KQ.WorldParts.CentreTrain.RAIL + KQ.WorldParts.CentreTrainCar.FLOOR;
  const platY = () => KQ.WorldParts.CentreMrt.platY(M());
  const psdZ = () => KQ.WorldParts.CentreMrt.psdZ(M());
  const lane = (st, which) => G.EscalatorRide.laneOf(st.id, which);

  /**
   * The two ends of a ride for a tapped id: "mrt_gate_town" rides to the next station (toward the kampung, or from
   * its first station to the second), "mrt_to_kampung_bay" names both.
   */
  function ends(id) {
    const list = M().stations;
    const [, kind, a, b] = String(id).split("_");
    const i = list.findIndex((s) => s.id === "mrt_" + a);
    const to = kind === "to" ? list.find((s) => s.id === "mrt_" + b) : list[i > 0 ? i - 1 : 1];
    return i >= 0 && to && to !== list[i] ? { from: list[i], to } : null;
  }

  /** A walk along 3D points {x, y, z} at `speed` m/s (the hero is held; y follows the points). */
  function path(pts, speed, pose) {
    const lens = [];
    let total = 0;
    for (let i = 1; i < pts.length; i += 1) {
      total += Math.hypot(
        pts[i].x - pts[i - 1].x,
        pts[i].z - pts[i - 1].z,
        (pts[i].y - pts[i - 1].y) * 0.5,
      );
      lens.push(total);
    }
    return {
      get dur() {
        return Math.max(0.05, total / speed);
      },
      start() {
        G.Player.lock(S().player, null, pose || "walk");
      },
      tick(k) {
        const d = k * total;
        let i = lens.findIndex((l) => l >= d);
        i = i < 0 ? lens.length - 1 : i;
        const a = pts[i];
        const b = pts[i + 1];
        const t =
          lens[i] > (lens[i - 1] || 0)
            ? (d - (lens[i - 1] || 0)) / (lens[i] - (lens[i - 1] || 0))
            : 1;
        const P = S().player;
        P.pos.set(U.lerp(a.x, b.x, t), U.lerp(a.y, b.y, t), U.lerp(a.z, b.z, t));
        if (Math.hypot(b.x - a.x, b.z - a.z) > 0.05) P.heading = Math.atan2(b.x - a.x, b.z - a.z);
        P.base = P.pos.y;
        G.Player.sync(P);
      },
      end() {
        G.Player.lock(S().player, null, "idle");
      },
    };
  }
  const nameOf = (st) => KQ.WorldParts.CentreMrt.title(st);
  const pt = (x, y, z) => ({ x, y, z });
  const here = () => pt(S().player.pos.x, S().player.pos.y, S().player.pos.z);

  /** Turn the hero on the spot (keeping y). */
  const face = (h) => Q().turn(h, 0.3);

  /** The platform side: the train slides in (unless it is already dwelling there) and opens its doors. */
  function trainIn(st, otherX) {
    const T = () => train();
    const cx = st.gate.x;
    return [
      {
        get dur() {
          return this.skipIn ? 0.02 : 3.5;
        },
        start() {
          this.skipIn = T().state().at === st.id; // asked before it is held: a held train is "at" no station
          T().hold(true, st.id);
          if (!this.skipIn) {
            T().setDoors(0);
            T().setX(cx + (otherX > cx ? 1 : -1) * 40);
          }
          this.x0 = T().state().x;
        },
        tick(k) {
          if (this.skipIn) return;
          const e = k * k * (3 - 2 * k);
          T().setX(U.lerp(this.x0, cx, e));
        },
        end() {
          T().setX(cx);
        },
      },
      {
        dur: 1.1,
        start() {
          this.k0 = T().state().doors; // open already when it was waiting here
        },
        tick(k) {
          T().setDoors(Math.max(this.k0, k));
        },
        end: () => T().setDoors(1),
      },
    ];
  }

  /**
   * Point the scene's camera (and let it see the floor the hero is on: the hall's walls must not stop it up on the
   * platform): the way it looks (yaw: PI = at the track, PI / 2 = east), its tilt and distance; `more` =
   * other fields of the shot (`cut`: jump there; `open`: nothing pulls the camera in).
   */
  function look(yaw, pitch, dist, more) {
    return {
      dur: 0.01,
      start() {
        G.EscalatorRide.updateLevel(S().player);
        const at = { target: S().player.pos, yaw, pitch, dist, lift: 0.9, rate: 4, near: 2.6 };
        G.Camera.shot(Object.assign(at, more));
      },
    };
  }

  /** The inside shot: a camera in the carriage looking down its length. */
  function insideShot() {
    G.Camera.shot({
      target: S().player.pos,
      yaw: -PI / 2 + 0.1,
      pitch: 0.12,
      dist: 3.1,
      lift: 1.0,
      rate: 8,
      follow: true, // the train is faster than the camera's own easing
      hold: 15, // a long look out of the window
      open: true, // what the train passes is no wall behind the hero
    });
  }

  /** The outside shot: a camera on the platform that sees the hero step out through the doors. */
  function outsideShot() {
    const at = { yaw: PI - 0.35, pitch: 0.1, dist: 3.4, lift: 0.8 };
    return {
      dur: 0.01,
      start: () =>
        G.Camera.shot(Object.assign({ target: S().player.pos, cut: true, open: true }, at)),
    };
  }

  /** The ride card (text only): the skip button. */
  function ui(on, line) {
    G.RideUI.skip(on, line, () => {
      info.skipped = true;
      Q().skip();
    });
  }

  /** The way from the stand, through the gate aisle, round to the up lane's lower landing (the hero ends facing east). */
  function toLane(e) {
    const f = e.from.gate.x;
    const up = lane(e.from, "up");
    return [
      look(PI + 0.3, 0.16, 4.2),
      { dur: 0.5, start: () => G.Audio.play("ding") },
      path(
        [
          here(),
          pt(f, GROUND, -43.8),
          pt(f - 1.0, GROUND, -44.4),
          pt(f - 2.9, GROUND, -44.9),
          pt(f - 2.9, GROUND, up.z),
          pt(f - 1.5, GROUND + 0.02, up.z),
        ],
        WALK,
      ),
      look(PI / 2 + 0.12, 0.02, 3.4, { open: true }), // the hall's ceiling is no wall: he rides up through it
      G.EscalatorRide.rideStep(up),
    ];
  }

  /** From the top of the up lane (or from where she stands on the deck) to waiting at the middle car's door. */
  function onDeck(from, e) {
    const f = e.from.gate.x;
    const deckY = platY();
    const hx = S().player.pos.x;
    const north = (x) => pt(x, deckY, STAND_Z);
    const via = from ? [from, pt(f + 12.3, deckY, from.z), north(f + 12.3)] : [here()];
    if (!from && hx - f < 2.5) via.push(north(hx));
    else if (!from) via.push(pt(f + 12.3, deckY, S().player.pos.z), north(f + 12.3));
    return [look(-PI / 2 - 0.08, 0.1, 3.6), path(via.concat([north(f + 3.4)]), WALK), face(PI)];
  }

  /** The steps from the gate stand (or the deck) to standing in the carriage with the doors closed. */
  function toTrain(e, fromDeck) {
    const f = e.from.gate.x;
    const deckY = platY();
    const inY = floorY();
    const trackZ = M().trackZ;
    const up = lane(e.from, "up");
    const head = fromDeck
      ? onDeck(null, e)
      : toLane(e).concat(onDeck(pt(f + up.g.xt, deckY, up.z), e));
    return head.concat(trainIn(e.from, e.to.gate.x)).concat([
      path(
        [
          pt(f + 3.4, deckY, STAND_Z),
          pt(f + 3.4, deckY, psdZ()),
          pt(f + 3.4, deckY, trackZ + 1.55),
          pt(f + 3.4, inY, trackZ + 0.7),
          pt(f + 2.2, inY, trackZ + 0.6), // round the pole
          pt(f + IN.x, inY, trackZ + IN.z),
        ],
        WALK,
      ),
      { dur: 0.01, start: () => ((info.aboard = true), insideShot()) },
      face(-PI / 2),
    ]);
  }

  /** The carriage runs from gate x `f` to gate x `t`; the hero stands in it. */
  function runStep(e, f, t) {
    return {
      get dur() {
        return info.skipped ? 0.02 : U.clamp(Math.abs(t - f) / RIDE.pace, RIDE.min, RIDE.max);
      },
      start() {
        info.phase = "riding";
        info.aboard = true;
        insideShot();
        G.Audio.play("ding");
        const heading = t > f ? PI / 2 : -PI / 2;
        const at = () => ({ x: train().state().x, y: floorY(), z: M().trackZ, heading });
        G.Scenic.offer({ at, length: 34, lift: 3.5 }); // over the hedges and the station roofs
      },
      tick(k) {
        const x = f + (t - f) * (k * k * (3 - 2 * k));
        train().setX(x);
        const P = S().player;
        P.pos.set(x + IN.x, floorY(), M().trackZ + IN.z);
        P.base = P.pos.y;
        G.Player.sync(P);
      },
      end() {
        train().setX(t);
        G.Scenic.end();
      },
    };
  }

  /** The ride itself: doors close, the carriage runs, the hero rides with it. */
  function rideSteps(e) {
    const T = () => train();
    return [
      {
        dur: 1.1,
        start() {
          info.phase = "closing";
          T().hold(true, e.to.id);
          G.Voice.hint("Doors are closing. Next station, " + nameOf(e.to) + ".");
        },
        tick: (k) => T().setDoors(1 - k),
        end: () => T().setDoors(0),
      },
      runStep(e, e.from.gate.x, e.to.gate.x),
      {
        dur: 1.1,
        start() {
          info.phase = "arrived";
          G.Voice.hint(nameOf(e.to) + ". Please mind the platform gap.");
        },
        tick: (k) => T().setDoors(k),
        end: () => T().setDoors(1),
      },
    ];
  }

  /** Down from the top of the DOWN lane (carried), then through the gate aisle to the stand. */
  function downAndOut(e) {
    const t = e.to.gate.x;
    const down = lane(e.to, "down");
    return [
      look(-PI / 2 - 0.12, 0.62, 3.6, { cut: true, open: true }), // steeper than the treads that rise behind her
      G.EscalatorRide.rideStep(down),
      look(0.35, 0.14, 4, { cut: true }),
      path(
        [
          pt(t - 1.5, GROUND + 0.02, down.z),
          pt(t - 2.9, GROUND, down.z),
          pt(t - 2.9, GROUND, -44.4),
          pt(t, GROUND, -43.8),
          pt(t, GROUND, e.to.gate.stand.z),
        ],
        WALK,
      ),
      face(0),
    ];
  }

  /** Out of the carriage, along the platform, onto the DOWN lane, through the gates to the stand. */
  function fromTrain(e) {
    const t = e.to.gate.x;
    const deckY = platY();
    const inY = floorY();
    const trackZ = M().trackZ;
    const down = lane(e.to, "down");
    const door = [
      pt(t + IN.x, inY, trackZ + IN.z),
      pt(t + 2.2, inY, trackZ + 0.6),
      pt(t + 3.4, inY, trackZ + 0.7),
      pt(t + 3.4, deckY, trackZ + 1.55),
      pt(t + 3.4, deckY, psdZ()),
      pt(t + 3.4, deckY, STAND_Z),
    ];
    const top = [
      pt(t + 12.0, deckY, STAND_Z),
      pt(t + 12.0, deckY, down.z),
      pt(t + down.g.xt, deckY, down.z),
    ];
    const off = { dur: 0.01, start: () => (info.aboard = false) };
    const deck = look(PI / 2 + 0.08, 0.1, 3.6);
    const out = [outsideShot(), path(door, WALK), off, deck];
    return out.concat(path([door[5]].concat(top), WALK), downAndOut(e));
  }

  /** Hand the hero back on the ground at the gate stand, and the train back to its shuttle. */
  function finish(e, done) {
    const P = S().player;
    const st = e.to;
    train().release(st.id);
    G.Player.place(P, st.gate.x, st.gate.stand.z, 0, S().world.heightAt);
    G.Player.release(P);
    G.Camera.clearShot();
    G.Camera.snapBehind(0);
    ui(false);
    riding = false;
    info = { phase: "idle", aboard: false, from: null, to: st.id, skipped: false };
    G.UI.toast("Welcome to " + st.name + "!", "hint", 2600);
    G.MissionFlow.notify({ type: "take", target: st.id });
    if (done) done();
  }

  /** Ride from the station whose gate was tapped to the other one. `done` runs when the hero is free. */
  function ride(gateId, done) {
    const e = ends(gateId);
    if (!e || riding) return false;
    if (G.Vehicles.mounted() || G.Mounts.riding() || S().player.locked) {
      G.UI.toast("Finish this first, then take the train.", "hint", 3000);
      return false;
    }
    riding = true;
    info = { phase: "gate", aboard: false, from: e.from.id, to: e.to.id, skipped: false };
    G.Player.lock(S().player, null, "idle");
    const fromDeck = S().player.pos.y > 2.8; // she walked up the escalator herself and taps from the deck
    ui(true, "Skip ride to " + e.to.name); // from the gate on: nobody has to wait for the escalator
    Q().play(toTrain(e, fromDeck).concat(rideSteps(e), fromTrain(e)), () => finish(e, done), "mrt");
    return true;
  }

  /** The state for the hooks and tests: the train, the scene phase and whether the hero is in the carriage. */
  function debug() {
    const t = train() ? train().state() : null;
    const P = S().player.pos;
    const inside =
      t && Math.abs(P.x - t.x - IN.x) < 3 && Math.abs(P.z - M().trackZ) < 1.5 && P.y > 5;
    return Object.assign(
      {
        train: t,
        riding,
        inside: Boolean(info.aboard && inside),
        hero: { x: P.x, y: P.y, z: P.z },
      },
      info,
    );
  }

  G.Mrt = {
    path,
    aboard: () => riding && info.aboard,
    ride,
    train: () => (train() ? train().state() : null),
    busy: () => riding,
    debug,
  };
})((window.KQ = window.KQ || {}));
