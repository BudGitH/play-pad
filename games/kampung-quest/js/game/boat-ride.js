/* ============================================================================
 * FILE: boat-ride.js
 * PURPOSE: The bumboat ride of Gelam Bay (G.BoatRide): from the ticket hut the hero walks along the jetty, steps
 *          aboard and sits down; the boat backs out, turns, sails a loop past the skyline and comes back to the
 *          jetty, and the hero walks off. One scripted scene on G.HomeSeq, like the MRT ride: the hero is held for
 *          the whole scene, "Skip ride" ends it at once, it costs nothing and nothing can fail.
 * BUSINESS CONTEXT: PLAY-033 (the new town in Singapore: something to do at the bay).
 * DEPENDENCIES: home-seq.js, mrt.js (path), player.js, camera.js, ride-ui.js, the world's `bay` (gelam-bay.js),
 *   KQ.Sim.BayLoop (the course).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  const Q = () => G.HomeSeq;
  const PI = Math.PI;
  /** Seconds of the loop, and the hero's pace on the jetty (m/s). */
  const LOOP = 42;
  const WALK = 1.9;
  /** The boat's deck and bench over its waterline, and the way in and the seat in the boat's frame (x fore, z side). */
  const DECK = 0.84;
  const BENCH = 1.26;
  const DOOR = { x: -0.8, z: -1.15 };
  const SEAT = { x: 1.2, z: 0.95 };
  /** What the hero sails past, and when (0..1 of the loop). */
  const SIGHTS = [
    [0.2, "Hold on tight! Off we go."],
    [0.4, "Look, the three towers with a garden on top!"],
    [0.6, "There is the giant wheel. It turns very slowly."],
    [0.8, "The white museum opens like a flower."],
  ];
  let riding = false;
  let info = { phase: "idle", k: 0 };

  const bay = () => S().world.bay;
  const boat = () => bay().boat;
  const plan = () => KQ.WorldParts.LAYOUT.gelam;
  const pt = (x, y, z) => ({ x, y, z });

  /** A point of the boat's frame in the world. */
  function toWorld(p, y) {
    const b = boat();
    const r = b.rotation.y;
    return pt(
      b.position.x + p.x * Math.cos(r) + p.z * Math.sin(r),
      b.position.y + y,
      b.position.z - p.x * Math.sin(r) + p.z * Math.cos(r),
    );
  }

  /** Put the hero on the bench, facing the other bench. */
  function seat() {
    const P = S().player;
    const w = toWorld(SEAT, BENCH - KQ.Figures.seatDrop(P.rig));
    P.pos.set(w.x, w.y, w.z);
    P.base = w.y;
    P.heading = boat().rotation.y + PI;
    G.Player.sync(P);
  }

  /** Sail the boat to 0..1 of the loop with the hero aboard. */
  function sail(k) {
    const c = KQ.Sim.BayLoop.at(k);
    const b = boat();
    b.position.x = c.x;
    b.position.z = c.z;
    b.rotation.y = c.heading - PI / 2;
    seat();
  }

  /** The camera over the boat's side: it swings slowly round while the boat sails. */
  function shot(k) {
    G.Camera.shot({
      target: S().player.pos,
      yaw: S().player.heading + PI + 0.5 - Math.sin(k * PI) * 1.1,
      pitch: 0.1,
      dist: 6.4,
      lift: 0.9,
      rate: 3,
      open: true,
      near: 4,
      hold: 15,
    });
  }

  /** From the hut along the jetty to the boat's opening. */
  function walkOn() {
    const j = plan().jetty;
    const P = S().player.pos;
    const door = toWorld(DOOR, DECK);
    const way = [
      pt(P.x, P.y, P.z),
      pt(j.x - 3.5, 0.12, j.z),
      pt(door.x, 0.12, j.z),
      pt(door.x, 0.12, j.z - 1.5),
      door,
      toWorld({ x: DOOR.x, z: 0 }, DECK),
      toWorld({ x: SEAT.x, z: 0 }, DECK),
      toWorld({ x: SEAT.x, z: SEAT.z - 0.35 }, DECK),
    ];
    return [
      {
        dur: 0.4,
        start() {
          G.Audio.play("ding");
          G.CamScene.along(way.slice(0, 5), PI / 2 + 0.5, 4.4, 0.9); // over the railings, never up against them
        },
      },
      G.Mrt.path(way.slice(0, 4), WALK),
      {
        dur: 0.01,
        start: () =>
          G.Camera.shot({
            target: P,
            yaw: boat().rotation.y + 0.5, // low over the water, as the sail begins: the roof hides nobody
            pitch: 0.1,
            dist: 5,
            lift: 0.9,
            rate: 4,
            open: true,
            near: 4,
          }),
      },
      G.Mrt.path(way.slice(3), WALK),
    ];
  }

  /** Sit down, sail the loop, stand up again. */
  function loop() {
    let said = 0;
    return [
      {
        dur: 0.6,
        start() {
          G.Player.lock(S().player, null, "sit");
          seat();
          shot(0);
          info.phase = "riding";
          bay().wake(true);
          G.RideUI.skip(true, "Skip the boat ride", () => Q().skip());
        },
      },
      {
        dur: LOOP,
        tick(k) {
          info.k = k;
          sail(k);
          shot(k);
          if (said < SIGHTS.length && k > SIGHTS[said][0] && k < 1)
            G.UI.toast(SIGHTS[said++][1], "hint", 3000);
        },
        end() {
          sail(1);
          G.RideUI.skip(false);
          bay().wake(false);
          info.phase = "back";
        },
      },
    ];
  }

  /** Off the boat, along the jetty, back on the quay. The points are worked out when the walk starts. */
  function walkOff() {
    const j = plan().jetty;
    let walk = null;
    return {
      get dur() {
        return walk ? walk.dur : 1;
      },
      start() {
        const door = toWorld(DOOR, DECK);
        G.Camera.clearShot();
        walk = G.Mrt.path(
          [
            toWorld({ x: SEAT.x, z: 0 }, DECK),
            toWorld({ x: DOOR.x, z: 0 }, DECK),
            door,
            pt(door.x, 0.12, j.z - 1.5),
            pt(door.x, 0.12, j.z),
            pt(j.x - 3, 0.12, j.z),
          ],
          WALK,
        );
        walk.start();
      },
      tick: (k) => walk.tick(k),
      end: () => walk.end(),
    };
  }

  /** Hand the hero back at the head of the jetty. */
  function finish() {
    const P = S().player;
    const j = plan().jetty;
    G.Player.place(P, j.x - 3, j.z, -PI / 2, S().world.heightAt);
    G.Player.release(P);
    G.Camera.clearShot();
    G.RideUI.skip(false);
    riding = false;
    info = { phase: "idle", k: 0 };
    G.UI.toast("What a lovely ride round the bay!", "hint", 2600);
    G.MissionFlow.notify({ type: "take", target: "bay_jetty" });
  }

  /** Take the ride. False when the hero is busy with something else. */
  function ride() {
    if (riding || !bay()) return false;
    if (G.Vehicles.mounted() || G.Mounts.riding() || S().player.locked) {
      G.UI.toast("Finish this first, then take the boat.", "hint", 3000);
      return false;
    }
    riding = true;
    info = { phase: "boarding", k: 0 };
    G.Player.lock(S().player, null, "idle");
    Q().play(walkOn().concat(loop(), walkOff()), finish, "boat");
    return true;
  }

  /** The state for the hooks and tests. */
  function debug() {
    const b = bay() ? boat() : null;
    return Object.assign({ riding, boat: b && { x: b.position.x, z: b.position.z } }, info);
  }

  G.BoatRide = { ride, busy: () => riding, debug };
})((window.KQ = window.KQ || {}));
