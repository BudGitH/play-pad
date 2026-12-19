// Kampung Quest — shopkeeper poses for the instanced crowd (the "worker" set): tossing a wok, stirring a pot,
// flipping dough, serving a plate over the counter, ringing up a sale, stacking stock, cutting hair, sewing
// at a machine seated, fanning satay and pouring a drink. They register in F.POSES like every crowd pose, so
// the instanced kit bakes them like the rest; each is (phase01, dims) -> joint targets, same conventions as
// crowd-poses.js (negative x on an arm raises it forward).
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const TAU = Math.PI * 2;

  /** Smooth 0..1..0 bump centred on c (phase units) with half-width w. */
  function bump(p, c, w) {
    const d = Math.abs(((p - c + 1.5) % 1) - 0.5);
    const x = Math.max(0, 1 - d / w);
    return x * x * (3 - 2 * x);
  }

  /** The seated base (thighs level, shins down). */
  function seated() {
    return {
      legL: [-Math.PI / 2, 0, 0],
      legR: [-Math.PI / 2, 0, 0],
      kneeL: [Math.PI / 2, 0, 0],
      kneeR: [Math.PI / 2, 0, 0],
    };
  }

  /** Wok: the right hand tosses the pan with a flick, the left stirs with a ladle. */
  function wok(p) {
    const flick = bump(p, 0.5, 0.12);
    return {
      torso: [0.14 + 0.05 * flick, 0.06 * Math.sin(p * TAU), 0],
      head: [0.28, 0, 0],
      armR: [-0.95 - 0.25 * flick, 0, -0.12],
      foreR: [-0.55 - 0.7 * flick, 0, 0],
      armL: [-0.7, 0, 0.2],
      foreL: [-1.1 + 0.3 * Math.sin(p * TAU * 3), 0.2, 0],
      legL: [0.02, 0, 0.03],
      legR: [-0.02, 0, -0.03],
    };
  }

  /** Stir: a long ladle turned in a big pot with the right arm, the left hand on the rim. */
  function stir(p) {
    const s = Math.sin(p * TAU * 2);
    const c = Math.cos(p * TAU * 2);
    return {
      torso: [0.16, 0.05 * s, 0],
      head: [0.3, 0, 0],
      armR: [-0.9 + 0.12 * c, 0.18 * s, -0.12],
      foreR: [-0.85 + 0.2 * s, 0, 0],
      armL: [-0.55, 0, 0.25],
      foreL: [-0.9, 0.3, 0],
    };
  }

  /** Flip: both hands stretch a round of dough wide and throw it up, then catch it. */
  function flip(p) {
    const up = bump(p, 0.45, 0.2);
    return {
      torso: [0.1 - 0.12 * up, 0, 0],
      head: [0.2 - 0.25 * up, 0, 0],
      armL: [-0.95 - 0.6 * up, 0, 0.35 + 0.5 * up],
      armR: [-0.95 - 0.6 * up, 0, -0.35 - 0.5 * up],
      foreL: [-0.4 - 0.5 * up, 0, 0],
      foreR: [-0.4 - 0.5 * up, 0, 0],
    };
  }

  /** Serve: lean to the customer, hold out a plate, step back with a nod. */
  function serve(p) {
    const out = bump(p, 0.45, 0.22);
    return {
      torso: [0.05 + 0.1 * out, 0, 0],
      head: [0.05 + 0.12 * out, 0.1 * Math.sin(p * TAU), 0],
      armR: [-0.8 - 0.5 * out, 0, -0.12],
      foreR: [-0.7 - 0.1 * out, 0, 0],
      armL: [-0.5 - 0.5 * out, 0, 0.14],
      foreL: [-0.9, -0.1, 0],
    };
  }

  /** Cashier: looks down at the till and taps, glances up, hands over change. */
  function cashier(p) {
    const tap = Math.max(0, Math.sin(p * TAU * 5)) * (1 - bump(p, 0.8, 0.12));
    const hand = bump(p, 0.8, 0.12);
    return {
      torso: [0.07, 0, 0],
      head: [0.35 - 0.25 * hand, 0.12 * Math.sin(p * TAU), 0],
      armR: [-0.75 - 0.3 * hand, 0, -0.1],
      foreR: [-1.0 + 0.2 * tap - 0.2 * hand, 0.2, 0],
      armL: [-0.3, 0, 0.16],
      foreL: [-0.8, 0.2, 0],
    };
  }

  /** Stack: reach up to a shelf, place an item, reach down for the next. */
  function stack(p) {
    const up = 0.5 + 0.5 * Math.sin(p * TAU);
    return {
      torso: [0.04 - 0.08 * up, 0.1 * (1 - up), 0],
      head: [-0.15 * up, 0, 0],
      armR: [-1.1 - 0.7 * up, 0, -0.15],
      foreR: [-0.5 - 0.5 * up, 0, 0],
      armL: [-0.5 - 0.3 * up, 0, 0.2],
      foreL: [-0.8, 0.2, 0],
    };
  }

  /** Cut: both hands up beside the customer's head, clippers snipping, a slow circle round the chair. */
  function cut(p) {
    const snip = Math.sin(p * TAU * 7);
    return {
      torso: [0.1, 0.12 * Math.sin(p * TAU), 0],
      head: [0.25, -0.1 * Math.sin(p * TAU), 0],
      armR: [-1.25, 0.1, -0.25],
      foreR: [-1.2 + 0.1 * snip, 0.3, 0],
      handR: [0, 0, 0.2 * snip],
      armL: [-1.0, -0.1, 0.25],
      foreL: [-1.3, -0.2, 0],
    };
  }

  /** Sew: seated, leaning to the machine, both hands guiding cloth, the head bobbing. */
  function sew(p) {
    const P = seated();
    const buzz = Math.sin(p * TAU * 8);
    P.torso = [0.22, 0, 0];
    P.head = [0.5 + 0.02 * buzz, 0.05 * Math.sin(p * TAU), 0];
    P.armL = [-0.8, 0, 0.14];
    P.armR = [-0.8, 0, -0.14];
    P.foreL = [-0.8 + 0.04 * buzz, 0.2, 0];
    P.foreR = [-0.8 - 0.04 * buzz, -0.2, 0];
    return P;
  }

  /** Fan: bent over a grill, the right hand fanning fast, the left holding skewers. */
  function fan(p) {
    return {
      torso: [0.22, 0, 0],
      head: [0.32, 0, 0],
      armR: [-0.95, 0, -0.15],
      foreR: [-0.8 + 0.55 * Math.sin(p * TAU * 6), 0, 0],
      armL: [-0.85, 0, 0.18],
      foreL: [-0.7, 0.1, 0],
    };
  }

  /** Pour: lifts a jug high over a cup in the left hand, tilts it, lowers it. */
  function pour(p) {
    const tilt = bump(p, 0.5, 0.25);
    return {
      torso: [0.1, 0, 0],
      head: [0.3, 0, 0],
      armR: [-1.15 - 0.3 * tilt, 0, -0.2],
      foreR: [-0.8 - 0.5 * tilt, 0, 0],
      handR: [-0.8 * tilt, 0, 0],
      armL: [-0.85, 0, 0.2],
      foreL: [-1.15, 0.2, 0],
    };
  }

  F.WORKER_POSES = { wok, stir, flip, serve, cashier, stack, cut, sew, fan, pour };
  F.WORKER_RATES = {
    wok: 0.7,
    stir: 0.45,
    flip: 0.45,
    serve: 0.2,
    cashier: 0.25,
    stack: 0.3,
    cut: 0.3,
    sew: 0.5,
    fan: 0.5,
    pour: 0.3,
  };
  Object.keys(F.WORKER_POSES).forEach(function (name) {
    F.CROWD_POSES[name] = F.WORKER_POSES[name];
    F.CROWD_RATES[name] = F.WORKER_RATES[name];
    F.POSES[name] = F.WORKER_POSES[name];
  });
})((window.KQ = window.KQ || {}));
