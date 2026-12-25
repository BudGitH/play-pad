/* ============================================================================
 * FILE: camera-scene.js
 * PURPOSE: Where the camera stands for a scene whose way is known beforehand (G.CamScene): up the steps of a slide,
 *          down its chute, along a jetty. It tries directions all round and a few heights, and takes the one from which
 *          most of the way can be seen, so the camera is never squeezed against the hero by what he climbs on.
 * BUSINESS CONTEXT: PLAY-043 ("when its slide is coming down, it basically zooms into the face so much").
 * DEPENDENCIES: THREE, camera.js (shot), camera-occlude.js (what stands in the way).
 * HOW TO TEST: tests/kampung-quest-camera-scenes.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  /** Height of the head above the feet (m), directions tried, heights of the camera (radians), points of the way. */
  const HEAD = 1.2;
  const ROUND = 24;
  const PITCHES = [0.2, 0.42, 0.7];
  const SAMPLES = 5;
  /** What a radian away from the wished direction, and a steeper view, cost against a free sight (0..1). */
  const COST_TURN = 0.05;
  const COST_STEEP = 0.12;
  /** However tight it is, the camera keeps this far from the hero on a ride (m). */
  const NEAR = 3;

  /** Points spread evenly over the way, at the hero's head. */
  function heads(way) {
    const out = [];
    for (let i = 0; i < SAMPLES; i += 1) {
      const at = KQ.Sim.PlayRide.along(way, i / (SAMPLES - 1));
      out.push(new THREE.Vector3(at.x, (at.y || 0) + HEAD, at.z));
    }
    return out;
  }

  /** How much of the sight line of `len` metres from `head` towards the camera is free (0..1). */
  function free(idx, head, dir, len) {
    const hit = G.CamOcclude.firstHit(idx, head, dir, len);
    return hit ? hit.t / len : 1;
  }

  /** The share of the way that is seen from this direction: the mean, and the worst point counts again. */
  function seen(idx, points, yaw, pitch, len) {
    const c = Math.cos(pitch);
    const dir = new THREE.Vector3(-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c);
    const all = points.map((p) => free(idx, p, dir, len));
    const mean = all.reduce((a, b) => a + b, 0) / all.length;
    return (mean + Math.min(...all)) / 2;
  }

  /** The best { yaw, pitch } for filming the line of points `way` from `len` metres; `yaw` = the wished direction, `most` = how far it may turn from it. */
  function plan(way, yaw, len, most) {
    const idx = G.CamOcclude.indexFor(G.S.world.group);
    const points = heads(way);
    let best = { score: -1e9, yaw, pitch: PITCHES[0] };
    for (let i = 0; i < ROUND; i += 1) {
      const by = ((i + 1) >> 1) * (i % 2 ? 1 : -1) * ((2 * Math.PI) / ROUND);
      if (most !== undefined && Math.abs(by) > most) break;
      PITCHES.forEach((pitch, n) => {
        const score =
          seen(idx, points, yaw + by, pitch, len) - COST_TURN * Math.abs(by) - COST_STEEP * n;
        if (score > best.score) best = { score, yaw: yaw + by, pitch };
      });
    }
    return best;
  }

  /** Film the hero along `way` from about `yaw`, `dist` and `lift` as in Camera.shot. */
  function along(way, yaw, dist, lift) {
    const at = plan(way, yaw, dist * G.Camera.FIG);
    G.Camera.shot({
      target: G.S.player.pos,
      yaw: at.yaw,
      pitch: at.pitch,
      dist,
      lift: lift || 0.9,
      rate: 3,
      open: true,
      near: NEAR,
    });
  }

  /** The view of somebody in a seat: down a little, over his chest. */
  const SEAT = { pitch: 0.24, lift: 0.44 };
  /**
   * The view of each seat of the bus (the shuttle is its mirror image), by seat number: how far ahead of him (radians
   * off straight across the aisle; less than 0 = behind) and how far away (m of a 1 m figure). In one and the same view
   * every other seat would have a seat back or a pole before his face. Made and checked by tests/kq-seat-view-probe.mjs.
   */
  const SEAT_VIEWS = {
    1: [1.2, 1.75],
    2: [1, 1.75],
    3: [1, 1.75],
    4: [0.8, 1.75],
    5: [0.8, 1.75],
    6: [0.8, 1.75],
    7: [0.5, 1.75],
    8: [0.5, 1.75],
    9: [1.1, 1.75],
    10: [1, 1.75],
    11: [0.2, 1.5],
    12: [0.2, 1.5],
    13: [0.8, 1.75],
    14: [0.8, 1.75],
    15: [0.5, 1.75],
    16: [0.5, 1.75],
    17: [1.1, 1.75],
    18: [1, 1.75],
    19: [0.2, 1.5],
    20: [0.2, 1.5],
    21: [1.1, 1.75],
    22: [1.1, 1.75],
    23: [0.9, 1.75],
    24: [0.9, 1.75],
    25: [0.8, 1.75],
    26: [0.8, 1.75],
    27: [0.5, 1.75],
    28: [0.5, 1.75],
    29: [1.2, 1.75],
    30: [0.8, 1.75],
    31: [0.8, 1.75],
    32: [0.2, 1.5],
    33: [0.2, 1.5],
  };
  const PLAIN_VIEW = [0.9, 1.75];
  /** The seat across the aisle (seat 29 is the one in the middle of the last row; from there the odd one is on the other side). */
  const across = (i) => (i === 29 ? i : i % 2 === (i < 29 ? 1 : 0) ? i + 1 : i - 1);

  /** The view of a seat: { side: -1 | 1 the side of the bus he sits on, turn, dist }; `mirror` = the bus is a mirror image. */
  function seatView({ x, index, mirror }) {
    const [turn, dist] = SEAT_VIEWS[mirror ? across(index) : index] || PLAIN_VIEW;
    const side = x < -0.01 || (mirror && x < 0.01) ? -1 : 1;
    return { side, turn, dist };
  }

  /**
   * In a seat of the bus: from the other side of the aisle, so he and the road going by his window show. `place.x` = his side
   * in the bus frame; `index` = the number of the seat; `mirror` = in the shuttle; `cut` = jump there.
   */
  function seat(heading, place, cut) {
    const { side, turn, dist } = seatView(place);
    G.Camera.shot({
      target: G.S.player.pos,
      yaw: heading + side * (Math.PI / 2 + turn),
      pitch: SEAT.pitch,
      dist,
      lift: SEAT.lift,
      minDist: 1.8,
      rate: 8,
      cut,
      follow: true,
      open: true,
      hold: 15, // a long look out of the window
    });
  }

  G.CamScene = { plan, along, seat, seatView, SEAT, NEAR };
})((window.KQ = window.KQ || {}));
