/* ============================================================================
 * FILE: mrt.js
 * PURPOSE: The MRT ride (G.Mrt.ride) as one scripted scene on G.HomeSeq: tap the fare gate, walk through, ride the
 *          escalator up to the platform, the train slides in and its doors open, walk into the furnished carriage and
 *          hold a pole, the doors close and the carriage really runs along the viaduct to the other station (the
 *          camera is inside, the windows show the town go by), the doors open and the hero walks out, down the
 *          escalator and through the gates. A "Skip ride" button finishes the scene at once. The hero is held for the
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
  /** Seconds of the ride between the stations, the hero's pace on foot and on the escalator (m/s). */
  const RIDE = 10;
  const WALK = 1.9;
  const ESC = 2.4;
  /** Where the hero stands in the carriage (x from the train's centre, z from the track) and the platform door spot. */
  const IN = { x: 1.2, z: 0 };
  const STAND_Z = -47.6;
  let riding = false;
  let skipBtn = null;
  let info = { phase: "idle", aboard: false, from: null, to: null, skipped: false };

  const M = () => KQ.WorldParts.LAYOUT.centre.mrt;
  const train = () => S().world.train;
  const floorY = () =>
    M().deckY + KQ.WorldParts.CentreTrain.RAIL + KQ.WorldParts.CentreTrainCar.FLOOR;
  const platY = () => M().deckY + KQ.WorldParts.CentreTrainCar.FLOOR;

  /** The two stations of the line: [{ id, name, gate, hall, ... }] and the pair for a tapped gate id. */
  function ends(gateId) {
    const from = M().stations.find((s) => "mrt_gate_" + s.id.replace("mrt_", "") === gateId);
    const to = M().stations.find((s) => s !== from);
    return from && to ? { from, to } : null;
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
          T().hold(true);
          const s = T().state();
          this.skipIn = s.at === st.id && Math.abs(s.x - cx) < 0.5;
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
      { dur: 1.1, tick: (k) => T().setDoors(k), end: () => T().setDoors(1) },
    ];
  }

  /** The inside shot: a camera in the carriage looking down its length. */
  function insideShot() {
    G.Camera.shot({
      target: S().player.pos,
      yaw: -PI / 2,
      pitch: 0.1,
      dist: 1.9,
      lift: 1.3,
      rate: 8,
    });
  }

  /** The ride card (text only): next stop and the skip button. */
  function ui(on, line) {
    if (!skipBtn) {
      skipBtn = U.el("button", { cls: "kq-skip-ride", type: "button", text: "Skip ride" });
      skipBtn.style.cssText =
        "position:absolute;right:14px;bottom:96px;min-width:120px;min-height:48px;padding:8px 18px;border-radius:24px;border:0;" +
        "background:#fff;color:#1f3a6a;font:700 16px system-ui,sans-serif;z-index:70;display:none;box-shadow:0 2px 8px #0005;";
      skipBtn.addEventListener("click", () => {
        info.skipped = true;
        Q().skip();
      });
      S().root.appendChild(skipBtn);
    }
    skipBtn.style.display = on ? "block" : "none";
    if (on) skipBtn.setAttribute("aria-label", line);
  }

  /** The steps from the gate stand to standing in the carriage with the doors closed. */
  function toTrain(e) {
    const f = e.from.gate.x;
    const py = platY();
    const fy = floorY();
    const tz = M().trackZ;
    return [
      { dur: 0.5, start: () => G.Audio.play("ding") },
      path([here(), pt(f, 0, -43.6), pt(f, 0, -46.0), pt(f + 1.5, 0.3, -46.6)], WALK),
      path([pt(f + 1.5, 0.3, -46.6), pt(f + 11.5, py, -46.6)], ESC),
      path([pt(f + 11.5, py, -46.6), pt(f + 3.4, py, STAND_Z)], WALK),
      face(PI),
    ]
      .concat(trainIn(e.from, e.to.gate.x))
      .concat([
        path(
          [
            pt(f + 3.4, py, STAND_Z),
            pt(f + 3.4, py, tz + 1.55),
            pt(f + 3.4, fy, tz + 0.7),
            pt(f + IN.x, fy, tz + IN.z),
          ],
          WALK,
        ),
        face(-PI / 2),
      ]);
  }

  /** The carriage runs from gate x `f` to gate x `t`; the hero stands in it. */
  function runStep(e, f, t) {
    return {
      get dur() {
        return info.skipped ? 0.02 : RIDE;
      },
      start() {
        info.phase = "riding";
        info.aboard = true;
        insideShot();
        ui(true, "Skip ride to " + e.to.name);
        G.Audio.play("ding");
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
        ui(false);
        train().setX(t);
      },
    };
  }

  /** The ride itself: doors close, the carriage runs, the hero rides with it. */
  function rideSteps(e) {
    const T = () => train();
    return [
      {
        dur: 1.1,
        start: () => (info.phase = "closing"),
        tick: (k) => T().setDoors(1 - k),
        end: () => T().setDoors(0),
      },
      runStep(e, e.from.gate.x, e.to.gate.x),
      {
        dur: 1.1,
        start: () => (info.phase = "arrived"),
        tick: (k) => T().setDoors(k),
        end: () => T().setDoors(1),
      },
    ];
  }

  /** Out of the carriage, along the platform, down the escalator and through the gates to the stand. */
  function fromTrain(e) {
    const t = e.to.gate.x;
    const py = platY();
    const fy = floorY();
    const tz = M().trackZ;
    return [
      path(
        [
          pt(t + IN.x, fy, tz + IN.z),
          pt(t + 3.4, fy, tz + 0.7),
          pt(t + 3.4, py, tz + 1.6),
          pt(t + 3.4, py, STAND_Z),
        ],
        WALK,
      ),
      path([pt(t + 3.4, py, STAND_Z), pt(t + 11.5, py, -45.0)], WALK),
      { dur: 0.01, start: () => ((info.aboard = false), G.Camera.clearShot()) },
      path([pt(t + 11.5, py, -45.0), pt(t + 1.5, 0.3, -45.0)], ESC),
      path([pt(t + 1.5, 0.3, -45.0), pt(t, 0, -43.8), pt(t, 0, e.to.gate.stand.z)], WALK),
      face(0),
    ];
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
    Q().play(toTrain(e).concat(rideSteps(e), fromTrain(e)), () => finish(e, done), "mrt");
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

  G.Mrt = { ride, train: () => (train() ? train().state() : null), busy: () => riding, debug };
})((window.KQ = window.KQ || {}));
