/* ============================================================================
 * FILE: cable-ride.js
 * PURPOSE: The cable car between Makkah and Ta'if (G.CableRide): the hero walks into the station and into the red
 *          cabin, sits, the cabin climbs (or comes down) past the pylons with the valley below, and the hero walks out
 *          at the other end. One scripted scene on G.HomeSeq, like the fast train: the hero is held for the whole
 *          scene, "Skip" ends it at once, it costs nothing and nothing can fail.
 * BUSINESS CONTEXT: PLAY-036 (Ta'if, the third city).
 * DEPENDENCIES: home-seq.js, mrt.js (path), player.js, camera.js, ride-ui.js, region.js (welcome), the world's
 *   `cable` (world/holy-cable.js: the cabin) and KQ.WorldParts.HolyCable (the plan).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  const Q = () => G.HomeSeq;
  const PI = Math.PI;
  /** Seconds over the valley, walking pace, and the height of the cabin's floor under the hero. */
  const FILM = 16;
  const WALK = 1.7;
  const FLOOR = 0.1;
  /** What the hero hears on the way (0..1 of the ride). */
  const LINES = {
    up: [
      [0.08, "Up we go! Hold on to your seat and look down."],
      [0.55, "Ta'if is about 1,879 metres above the sea. The air gets cool."],
    ],
    down: [
      [0.08, "Down we go. The valley is opening below."],
      [0.55, "Makkah is waiting at the bottom of the mountain."],
    ],
  };
  let riding = false;
  let info = { phase: "idle", from: null, to: null };

  const plan = () => KQ.WorldParts.HolyCable;
  const cabin = () => S().world.cable.group;
  const pt = (x, y, z) => ({ x, y, z });
  const other = (city) => (city === "taif" ? "makkah" : "taif");

  /** Show a view of (x, y, z); the first frames of a scene are a cut. */
  function shot(at, yaw, dist, lift, pitch) {
    const rate = info.cut > 0 ? 200 : 4;
    info.cut -= 1;
    G.Camera.shot({
      target: at,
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

  /** A view into a station from the corner over its open side, so the walk to the cabin is seen. */
  function platform(city) {
    const s = plan().STATIONS[city];
    const at = s.at(2.4, 3);
    const yaw = s.out > 0 ? (-3 * PI) / 4 : PI / 4;
    shot(pt(at.x, 0.6, at.z), yaw, 12, 0.4, 0.75);
  }

  /** From where the hero stands, through the station's door and into the waiting cabin. */
  function walkOn(city) {
    const s = plan().STATIONS[city];
    const P = S().player.pos;
    const way = [pt(P.x, P.y, P.z)].concat(s.walk.map(([x, z]) => pt(x, 0.14, z)));
    return [
      {
        dur: 0.4,
        start() {
          info.cut = 3;
          G.Audio.play("ding");
          platform(city);
        },
        tick: () => platform(city),
      },
      G.Mrt.path(way, WALK),
      Q().fade(true, 0.5),
    ];
  }

  /** The cabin over the valley at k (0 at the low end), with the hero sitting in it facing the way it goes. */
  function hang(k, way) {
    const F = plan().FILM;
    const x = F.x0 + (F.x1 - F.x0) * k;
    const y = plan().heightAt(x) - plan().HANG;
    const z = F.z + plan().STRAND;
    cabin().position.set(x, y, z);
    cabin().rotation.y = 0;
    const P = S().player;
    G.Player.lock(P, { x: x - way * 1.02, y: y + FLOOR, z, heading: (way * PI) / 2 }, "sit");
    return pt(x, y, z);
  }

  /** Up or down the mountain, filmed from beside the cabin. */
  function film(to) {
    const way = to === "taif" ? 1 : -1;
    const lines = way > 0 ? LINES.up : LINES.down;
    let said = 0;
    const view = (k) => {
      const at = hang(way > 0 ? k : 1 - k, way);
      shot(pt(at.x, at.y + 1.3, at.z), PI - way * (1.05 - 1.3 * k), 7.5, 0, 0.14 + 0.08 * k);
    };
    return {
      dur: FILM,
      start() {
        scene("riding");
        G.RideUI.skip(true, "Skip the cable car ride", () => Q().skip());
        view(0);
      },
      tick(k) {
        view(k);
        if (said < lines.length && k > lines[said][0] && k < 1)
          G.UI.toast(lines[said++][1], "hint", 4200);
      },
    };
  }

  /** Out of the cabin at the other station. */
  function walkOff(city) {
    const s = plan().STATIONS[city];
    const way = s.walk.map(([x, z]) => pt(x, 0.14, z)).reverse();
    const walk = G.Mrt.path(way, WALK);
    return {
      get dur() {
        return walk.dur;
      },
      start() {
        G.RideUI.skip(false);
        arrive(city);
        G.Player.lock(S().player, null, "idle");
        info.cut = 3;
        platform(city);
        walk.start();
        Q().fade(false).start();
      },
      tick: (k) => walk.tick(k),
      end: () => walk.end(),
    };
  }

  /** The destination's places come in and the cabin waits at its station. */
  function arrive(city) {
    S().world.setCity(city);
    S().world.cable.held = false;
    S().world.cable.park(city);
  }

  /** Hand the hero back outside the other station. */
  function finish(to) {
    const s = plan().STATIONS[to];
    const [x, z] = s.stand;
    arrive(to);
    const face = s.out > 0 ? 0 : PI; // out of the station, looking away from it
    G.Player.place(S().player, x, z, face, S().world.heightAt);
    G.Player.release(S().player);
    G.Camera.clearShot();
    G.Camera.snapBehind(face);
    G.RideUI.skip(false);
    S().root.classList.remove("kq-fading");
    riding = false;
    info = { phase: "idle", from: null, to: null };
    G.UI.toast(G.Region.welcome(to), "good", 6000, "holy-welcome");
    G.MissionFlow.notify({ type: "take", target: s.id });
  }

  /** Take the cable car from this city's station. False when the hero is busy with something else. */
  function ride() {
    if (riding || !S().world.cable) return false;
    if (G.Vehicles.mounted() || G.Mounts.riding() || S().player.locked) {
      G.UI.toast("Finish this first, then take the cable car.", "hint", 3000);
      return false;
    }
    const from = S().world.city() === "taif" ? "taif" : "makkah";
    const to = other(from);
    riding = true;
    S().world.cable.held = true; // the world leaves the cabin alone while the scene moves it
    info = { phase: "boarding", from, to };
    G.Player.lock(S().player, null, "idle");
    Q().play(
      walkOn(from).concat(film(to), Q().fade(true, 0.5), walkOff(to)),
      () => finish(to),
      "rail",
    );
    return true;
  }

  /** Where the game is saved while the hero is on the way: outside the station one set off from. */
  function savePos(pos) {
    if (!riding) return pos;
    const [x, z] = plan().STATIONS[info.from].stand;
    return { x, z };
  }

  /** The state for the hooks and tests. */
  function debug() {
    const p = S().world && S().world.cable ? cabin().position : null;
    return Object.assign({ riding, cabin: p && { x: p.x, y: p.y, z: p.z } }, info);
  }

  G.CableRide = { ride, busy: () => riding, savePos, debug };
})((window.KQ = window.KQ || {}));
