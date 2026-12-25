/* ============================================================================
 * FILE: rail-ride.js
 * PURPOSE: The high-speed train between Makkah and Madinah (G.RailRide): from the hall the hero walks out to the
 *          platform and steps aboard; the train pulls out into the tunnel, crosses the desert and glides into the
 *          other city's station, where the hero steps off. One scripted scene on G.HomeSeq, like the MRT and the
 *          boat: the hero is held for the whole scene, "Skip ride" ends it at once, it costs nothing and nothing
 *          can fail. The bus between the cities (holy-travel.js) stays as it was.
 * BUSINESS CONTEXT: PLAY-033 (the new town in Makkah and its railway).
 * DEPENDENCIES: home-seq.js, mrt.js (path), player.js, camera.js, ride-ui.js, region.js (welcome), the world's `rail`
 *   (holy-rail.js: the train and its berths), KQ.WorldParts.RAIL (the plan).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  const Q = () => G.HomeSeq;
  const PI = Math.PI;
  /** Seconds of pulling out, of the desert and of pulling in; metres the train runs out of a station; walking pace. */
  const OUT = 7.5;
  const DESERT = 11;
  const IN = 7;
  const RUN = 104;
  const WALK = 1.9;
  /** What the hero hears about on the way, and when (0..1 of the desert). */
  const LINES = [
    [0.08, "Whoosh! Look how fast the desert goes by."],
    [0.55, "Long ago, a caravan of camels needed many days for this road."],
  ];
  let riding = false;
  let info = { phase: "idle", from: null, to: null };

  const plan = () => KQ.WorldParts.RAIL;
  const rail = () => S().world.rail;
  const train = () => rail().group;
  const other = (city) => (city === "makkah" ? "madinah" : "makkah");
  const pt = (x, y, z) => ({ x, y, z });
  /** The middle coach's door nearest the hall's middle door. */
  function doorX(r) {
    const mid = rail().berth(r);
    const d = KQ.WorldParts.HolyRail.TRAIN.door;
    return Math.abs(mid - d - r.cx) < Math.abs(mid + d - r.cx) ? mid - d : mid + d;
  }

  /** Move the train (its middle at x, on the line z) with the unseen hero in the middle coach. */
  function run(x, z) {
    const P = S().player;
    train().position.x = x;
    train().position.z = z;
    P.pos.set(x, 1, z);
    P.base = 1;
    G.Player.sync(P);
  }

  /** The camera beside the line z at x (nothing pulls it in: the hero cannot walk there). */
  function shot(x, z, yaw, dist, lift, pitch) {
    const rate = info.cut > 0 ? 200 : 4; // the first frames of a scene are a cut, the rest pans
    info.cut -= 1;
    G.Camera.shot({
      target: pt(x, 0, z),
      yaw,
      pitch,
      dist,
      lift,
      rate,
      follow: true,
      open: true,
      near: G.CamScene.NEAR,
    });
  }

  /** Begin a filmed scene: its name, a cut to its first view, and the screen comes back. */
  function scene(phase) {
    info.phase = phase;
    info.cut = 3;
    Q().fade(false).start();
  }

  /** The view of a station from across the line: the hall behind the train, the tunnel mouth at one side; k pans it. */
  function stationShot(r, k) {
    const turn = 0.75 - 0.45 * k;
    shot(r.portal - 26 - 22 * k, r.track, r.s > 0 ? PI - turn : turn, 15, 1.9, 0.12);
  }

  /** Show or hide the hero (aboard, the windows are dark). */
  function show(on) {
    S().player.group.visible = on;
  }

  /** From the hall through the glass doors to the coach's door. */
  function walkOn(r) {
    const P = S().player.pos;
    const x = doorX(r);
    return [
      { dur: 0.4, start: () => G.Audio.play("ding") },
      G.Mrt.path(
        [
          pt(P.x, P.y, P.z),
          pt(r.cx, 0.12, r.at(21.4)),
          pt(r.cx, 0.12, r.at(26.4)),
          pt(x, 0.12, r.at(27.6)),
          pt(x, 0.12, r.at(29.2)),
        ],
        WALK,
      ),
      Q().fade(true, 0.5),
    ];
  }

  /** The train leaves its berth and runs into the tunnel. */
  function pullOut(r) {
    const mid = rail().berth(r);
    return {
      dur: OUT,
      start() {
        show(false);
        scene("leaving");
        G.RideUI.skip(true, "Skip the train ride", () => Q().skip());
      },
      tick(k) {
        run(mid + RUN * k * k, r.track);
        stationShot(r, 1 - k);
      },
    };
  }

  /** Across the open desert, filmed from beside the line. */
  function desert(going) {
    const d = plan().desert;
    const half = KQ.WorldParts.HolyRail.TRAIN.length / 2;
    const a = d.x0 + half;
    const b = d.x1 - half;
    let said = 0;
    return {
      dur: DESERT,
      start() {
        scene("desert");
      },
      tick(k) {
        run(going === "madinah" ? a + (b - a) * k : b - (b - a) * k, d.z);
        const w = going === "madinah" ? 1 : -1;
        const x = train().position.x + w * (24 - 30 * k);
        shot(x, d.z, PI - w * (0.9 - 0.8 * k), 15, 1.5, 0.05 + 0.08 * k);
        if (said < LINES.length && k > LINES[said][0] && k < 1)
          G.UI.toast(LINES[said++][1], "hint", 4000);
      },
    };
  }

  /** The train glides out of the tunnel to its berth in the other city. */
  function pullIn(r) {
    const mid = rail().berth(r);
    return {
      dur: IN,
      start() {
        S().world.setCity(r.city);
        scene("arriving");
      },
      tick(k) {
        const q = 1 - k;
        run(mid + RUN * q * q, r.track);
        stationShot(r, k);
      },
    };
  }

  /** Off the train, over the platform and into the hall. */
  function walkOff(r) {
    const x = doorX(r);
    const walk = G.Mrt.path(
      [
        pt(x, 0.12, r.at(29)),
        pt(x, 0.12, r.at(27.6)),
        pt(r.cx, 0.12, r.at(26.4)),
        pt(r.cx, 0.12, r.at(16)),
      ],
      WALK,
    );
    return {
      get dur() {
        return walk.dur;
      },
      start() {
        G.RideUI.skip(false);
        G.Camera.clearShot();
        G.Camera.snapBehind(r.out);
        show(true);
        walk.start();
        Q().fade(false).start();
      },
      tick: (k) => walk.tick(k),
      end: () => walk.end(),
    };
  }

  /** Hand the hero back in the middle of the hall, looking out at the city. */
  function finish(r) {
    const P = S().player;
    show(true);
    rail().held = false;
    rail().park(r.city);
    G.Player.place(P, r.cx, r.at(16), r.out, S().world.heightAt);
    G.Player.release(P);
    G.Camera.clearShot();
    G.RideUI.skip(false);
    S().root.classList.remove("kq-fading");
    riding = false;
    info = { phase: "idle", from: null, to: null };
    G.UI.toast(G.Region.welcome(r.city), "good", 6000, "holy-welcome");
    G.MissionFlow.notify({ type: "take", target: r.id });
  }

  /** Take the train from the city the hero is in to the other one. False when the hero is busy with something else. */
  function ride() {
    if (riding || !rail()) return false;
    if (G.Vehicles.mounted() || G.Mounts.riding() || S().player.locked) {
      G.UI.toast("Finish this first, then take the train.", "hint", 3000);
      return false;
    }
    const from = plan()[S().world.city()];
    const to = plan()[other(from.city)];
    riding = true;
    rail().held = true; // the world leaves the train alone while the scene moves it
    info = { phase: "boarding", from: from.city, to: to.city };
    G.Player.lock(S().player, null, "idle");
    const cut = () => Q().fade(true, 0.5);
    Q().play(
      walkOn(from).concat(pullOut(from), cut(), desert(to.city), cut(), pullIn(to), cut(), walkOff(to)), // prettier-ignore
      () => finish(to),
      "rail",
    );
    return true;
  }

  /** The state for the hooks and tests. */
  function debug() {
    const p = rail() ? train().position : null;
    return Object.assign({ riding, train: p && { x: p.x, z: p.z } }, info);
  }

  G.RailRide = { ride, busy: () => riding, debug };
})((window.KQ = window.KQ || {}));
