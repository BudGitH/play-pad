/* ============================================================================
 * FILE: home-sleep.js
 * PURPOSE: What the hero does at the two pieces of furniture that matter (G.HomeSleep): Sleep at the bed
 *          (walk over, lie down under the blanket, the screen dims with Zzz, time passes, energy is full,
 *          get up beside the bed) and Wardrobe (walk over and open the tailor's sheet: outfits, colours
 *          and the choice of character).
 * BUSINESS CONTEXT: PLAY-016 H5, H6. Sleep keeps Rest's gates (a prayer that is due comes first; a
 *   daytime nap at full energy is declined kindly) and is a night's sleep after Isyak: it wakes the hero
 *   just before Subuh so the first prayer of the day is still to come.
 * DEPENDENCIES: home.js, home-seq.js, loop.js (advanceMinutes), services.js (restRefusal), wardrobe.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  const Q = () => G.HomeSeq;
  const PI = Math.PI;
  /** The hero wakes this many minutes before Subuh after a night's sleep. */
  const BEFORE_SUBUH = 20;
  /** A daytime nap, in game minutes. */
  const NAP = 30;

  /** Minutes since midnight of an "HH:MM" prayer time. */
  const mins = (hhmm) => KQ.Sim.Clock.parseHHMM(hhmm);

  /** Is it bedtime: after Isyak, or before Subuh? */
  function isNight(m) {
    const T = KQ.PRAYER_TIMES;
    return m >= mins(T.isyak) || m < mins(T.subuh);
  }

  /** Game minutes to sleep from the clock minute `m`: to just before Subuh at night, else a nap. */
  function sleepMinutes(m) {
    if (!isNight(m)) return NAP;
    const target = mins(KQ.PRAYER_TIMES.subuh) - BEFORE_SUBUH;
    return Math.max(1, Math.round(m >= target ? 1440 - m + target : target - m));
  }

  /** Why the hero cannot sleep now ("" when they can): a prayer comes first; a nap needs a tired hero. */
  function refusal() {
    const m = S().sim.clock.minute;
    if (G.Services.restRefusal() === "prayer") return "Prayer time first. Then we can sleep.";
    if (!isNight(m) && G.Services.restRefusal() === "full")
      return "You are full of energy. Come back when you feel sleepy.";
    return "";
  }

  /** Take the bed's collider off the world while the hero lies on it (put back with `on` true). */
  function bedCollider(on) {
    const h = G.Home.home();
    const list = S().world.colliders;
    h.colliders
      .filter((c) => c.kind === "bed")
      .forEach(function (c) {
        const i = list.indexOf(c);
        if (on && i === -1) list.push(c);
        if (!on && i !== -1) list.splice(i, 1);
      });
  }

  /** Climb onto the bed and lie down under the blanket. */
  function lieDown() {
    const h = G.Home.home();
    const P = S().player;
    const from = { x: P.pos.x, y: P.pos.y, z: P.pos.z, h: P.heading };
    const to = KQ.Figures.SeatFit.lie(P.rig, h.spots.bed); // back on the mattress, head on the pillow
    bedCollider(false);
    return {
      dur: 0.9,
      start() {
        G.Player.lock(P, null, "lie");
        G.Camera.shot({
          target: { x: to.x, y: 0.5, z: to.z },
          yaw: 0,
          pitch: 0.55,
          dist: 3.1,
          lift: 0.4,
          rate: 3,
          open: true,
          near: 3.4, // the flat's walls are cut away on the camera's side
        });
      },
      tick(k) {
        P.pos.set(G.U.lerp(from.x, to.x, k), G.U.lerp(from.y, to.y, k), G.U.lerp(from.z, to.z, k));
        P.heading = Q().lerpAngle(from.h, to.heading, k);
        G.Player.sync(P);
      },
      end() {
        P.base = to.y;
        KQ.Figures.SeatFit.duvet(h.blanket, P.rig); // the cover over this body, not over a fixed shape
        h.sleepLook(true);
        G.Home.state.sleeping = true;
      },
    };
  }

  /** Dim to black with Zzz, then pass the time and wake up beside the bed. */
  function nightPass() {
    const s = S();
    return [
      {
        dur: 0.9,
        start() {
          G.Services.zzz();
          s.root.classList.add("kq-resting", "kq-fading");
          G.Audio.play("tap");
        },
      },
      { dur: 0.8, start: wake },
      {
        dur: 0.5,
        start() {
          s.root.classList.remove("kq-fading");
        },
        end() {
          s.root.classList.remove("kq-resting");
        },
      },
    ];
  }

  /** Time passes: the clock moves, the energy is full (a little hungrier after a whole night). */
  function wake() {
    const sim = S().sim;
    const hunger = sim.needs.hunger;
    const n = sleepMinutes(sim.clock.minute);
    const night = isNight(sim.clock.minute);
    const slept = G.Loop.advanceMinutes(n, true);
    sim.needs.checkup();
    sim.needs.restore({ hunger: Math.max(sim.needs.hunger, hunger - 15), energy: 100 });
    const h = G.Home.home();
    h.sleepLook(false);
    G.Home.state.sleeping = false;
    bedCollider(true);
    const P = S().player;
    const sp = h.spots.bedStand;
    G.Player.release(P);
    G.Player.place(P, sp.x, sp.z, sp.heading, S().world.heightAt);
    G.Camera.clearShot();
    G.Home.dollCam();
    G.Camera.snapBehind(sp.heading);
    S().hudDirty = true;
    G.UI.toast(
      night
        ? "Good morning! Energy is full. Subuh is coming soon."
        : "You rested for " + slept + " minutes. Energy is back!",
      "good",
      4800,
    );
    G.Say("rest-done", "Energy is back!");
  }

  /** Sleep at the bed (one tap). Returns whether it started. */
  function sleep() {
    if (!G.Home.canStart()) return false;
    const why = refusal();
    if (why) {
      G.Audio.play("hint");
      G.UI.toast(why, "hint", 3600);
      return false;
    }
    const sp = G.Home.home().spots.bedStand;
    G.Player.lock(S().player, null, "idle");
    const steps = [Q().walk(sp), Q().turn(-PI / 2, 0.3), lieDown()].concat(nightPass());
    Q().play(steps, () => G.Player.release(S().player), "sleep");
    return true;
  }

  /** Walk to the wardrobe and open the tailor's sheet. Returns whether it started. */
  function wardrobe() {
    if (!G.Home.canStart()) return false;
    const sp = G.Home.home().spots.wardrobe;
    G.Player.lock(S().player, null, "idle");
    Q().play(
      [Q().walk(sp), Q().turn(PI / 2, 0.3)],
      function () {
        G.Player.release(S().player);
        G.Wardrobe.open();
      },
      "wardrobe",
    );
    return true;
  }

  G.HomeSleep = { sleep, wardrobe, refusal, sleepMinutes, isNight };
})((window.KQ = window.KQ || {}));
