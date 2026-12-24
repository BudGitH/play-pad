// Kampung Quest — poses of buying and serving food, for the instanced crowd and the cast: pressing bread on a griddle,
// scooping rice, tossing a wok, pulling tea, turning satay over the coals, a nod to a customer, wiping the counter,
// carrying a plate, paying, peeping at the stove, taking the plate, eating and sipping while standing, and looking
// along a shelf and picking something up. Same joint conventions as crowd-poses.js (negative x on an arm raises it
// forward, a figure's left is +x). Loads before animator.js, which builds its pose table once. PLAY-033.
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

  /** Griddle: the turner presses the bread down twice, slides under it and flips it; the left hand steadies. */
  function press(p) {
    const down = bump(p, 0.18, 0.12) + bump(p, 0.42, 0.12);
    const flip = bump(p, 0.75, 0.12);
    return {
      torso: [0.2 + 0.05 * down, 0.05 * Math.sin(p * TAU), 0],
      head: [0.32, -0.05, 0],
      armR: [-0.86 + 0.14 * down - 0.22 * flip, 0.1 * Math.sin(p * TAU), -0.1],
      foreR: [-0.62 - 0.45 * flip, 0, 0],
      handR: [0.1, 0, 1.1 * flip],
      armL: [-0.55, 0, 0.24],
      foreL: [-0.75, 0.2, 0],
    };
  }

  /** Scoop: the right hand dips a ladle and lifts it over the plate in the left hand. */
  function scoop(p) {
    const lift = bump(p, 0.62, 0.26);
    return {
      torso: [0.17 - 0.07 * lift, -0.16 + 0.3 * lift, 0],
      head: [0.32, -0.1 + 0.2 * lift, 0],
      armR: [-0.8 - 0.3 * lift, 0.12 - 0.35 * lift, -0.2 + 0.1 * lift],
      foreR: [-0.55 - 0.7 * lift, 0.3 * lift, 0],
      armL: [-0.52, 0, 0.12],
      foreL: [-1.1, -0.15, 0],
    };
  }

  /** Wok: the right hand jerks the pan so the noodles fly, the left turns them with the ladle. */
  function toss(p) {
    const q = (p * 2) % 1;
    const jerk = bump(q, 0.3, 0.2);
    return {
      torso: [0.14 - 0.05 * jerk, 0.04 * Math.sin(p * TAU), 0],
      head: [0.24 - 0.08 * jerk, -0.12, 0],
      armR: [-0.72 - 0.16 * jerk, -0.08, -0.16],
      foreR: [-0.55 - 0.4 * jerk, 0, 0],
      armL: [-0.86, -0.2 + 0.1 * Math.sin(q * TAU), 0.1],
      foreL: [-0.75 + 0.22 * Math.sin(q * TAU), 0.15, 0],
      legL: [0.03, 0, 0.04],
      legR: [-0.03, 0, -0.04],
    };
  }

  /** Teh tarik: one mug climbs overhead while the other sinks, the tea stretching between them; then the next pour. */
  function pull(p) {
    const up = bump(p, 0.5, 0.42);
    return {
      torso: [0.04 - 0.05 * up, 0.08 * up, 0.04 * up],
      head: [0.12 - 0.32 * up, -0.18 * up, 0],
      armR: [-0.95 - 1.45 * up, 0, -0.18],
      foreR: [-1.0 + 0.55 * up, 0, 0],
      armL: [-0.8 + 0.35 * up, 0, 0.1],
      foreL: [-1.1 + 0.35 * up, -0.35, 0],
    };
  }

  /** Satay: the left hand fans the coals in quick beats, the right leans in with the tongs to turn a stick. */
  function grill(p) {
    const turn = bump(p, 0.7, 0.2);
    const fan = Math.sin(p * TAU * 9) * (1 - turn);
    return {
      torso: [0.17 + 0.07 * turn, -0.1 * turn, 0],
      head: [0.32, -0.1, 0],
      armR: [-0.7 - 0.3 * turn, 0.1 * Math.sin(p * TAU * 2), -0.12],
      foreR: [-0.75 + 0.35 * turn, 0, 0],
      handR: [0, 0, 0.8 * turn],
      armL: [-0.85, 0, 0.22],
      foreL: [-0.75 + 0.5 * fan, 0.25, 0],
    };
  }

  /** A greeting over the counter: a small bow and an open hand. */
  function nod(p) {
    const b = bump(p, 0.3, 0.2);
    return {
      torso: [0.03 + 0.1 * b, 0, 0],
      head: [0.02 + 0.22 * b, 0.05 * Math.sin(p * TAU), 0],
      armR: [-0.3 - 0.45 * b, 0, -0.16],
      foreR: [-0.9, 0.1, 0],
      armL: [-0.25, 0, 0.16],
      foreL: [-0.6, 0, 0],
    };
  }

  /** Wiping the counter in wide strokes. */
  function wipe(p) {
    const s = Math.sin(p * TAU * 2);
    return {
      torso: [0.26, 0.14 * s, 0],
      head: [0.24, -0.05 * s, 0],
      armR: [-0.8, 0.3 * s, -0.12],
      foreR: [-0.45, 0, 0],
      armL: [-0.45, 0, 0.22],
      foreL: [-0.6, 0.1, 0],
    };
  }

  /** The walk with a plate held level in front in the right hand. */
  function walkplate(p, d) {
    return Object.assign(F.POSES.walk(p, d), {
      head: [0.06, 0, 0],
      armR: [-0.45, 0, -0.1],
      foreR: [-1.1, 0.12, 0],
      armL: [0.25 * Math.sin(p * TAU), 0, 0.14],
    });
  }

  /** Paying: feels for the money, holds it out, waits for the change. */
  function pay(p) {
    const out = bump(p, 0.55, 0.3);
    return {
      torso: [0.04 + 0.06 * out, 0, 0],
      head: [0.26 - 0.22 * out, 0, 0],
      armR: [-0.35 - 0.75 * out, 0, -0.14 + 0.04 * out],
      foreR: [-1.15 + 0.75 * out, 0.25, 0],
      armL: [-0.45, 0, 0.12],
      foreL: [-1.2, -0.3, 0],
    };
  }

  /** Waiting for the food and leaning over to see it cooked (the stove is on the customer's left). */
  function peek(p) {
    const s = Math.sin(p * TAU);
    return {
      hips: [0, 0, 0.03],
      torso: [0.07, 0.22 + 0.05 * s, 0.03],
      head: [0.1, 0.42 + 0.08 * s, 0],
      armL: [-0.2, 0, 0.2],
      foreL: [-0.6, -0.1, 0],
      armR: [-0.24, 0, -0.16],
      foreR: [-0.8, 0.3, 0],
    };
  }

  /** Both hands out for the plate, then drawn in with a nod. */
  function take(p) {
    const out = bump(p, 0.3, 0.3);
    return {
      torso: [0.03 + 0.08 * out, 0, 0],
      head: [0.14, 0, 0],
      armR: [-0.5 - 0.45 * out, 0, -0.1],
      foreR: [-1.05 + 0.4 * out, 0.12, 0],
      armL: [-0.5 - 0.4 * out, 0, 0.1],
      foreL: [-1.05 + 0.35 * out, -0.2, 0],
    };
  }

  /** Eating while standing: the food in the right hand goes to the mouth every now and then. */
  function snack(p) {
    const bite = bump(p, 0.35, 0.16);
    return {
      torso: [0.03, 0.05 * Math.sin(p * TAU), 0],
      head: [0.12 - 0.04 * bite, 0.16 * Math.sin(p * TAU), 0],
      armR: [-0.5 - 0.6 * bite, 0, -0.1],
      foreR: [-1.1 - 0.85 * bite, 0.15, 0],
      armL: [-0.3, 0, 0.14],
      foreL: [-0.9, -0.3, 0],
      hips: [0, 0, 0.02 * Math.sin(p * TAU)],
    };
  }

  /** Sipping a drink while standing. */
  function sip(p) {
    const s = bump(p, 0.35, 0.2);
    return {
      torso: [0.01, 0.05 * Math.sin(p * TAU), 0],
      head: [0.06 - 0.12 * s, 0.14 * Math.sin(p * TAU) * (1 - s), 0],
      armR: [-0.5 - 0.7 * s, 0, -0.1],
      foreR: [-1.15 - 0.8 * s, 0.2, 0],
      armL: [-0.16, 0, 0.2],
      hips: [0, 0, 0.02 * Math.sin(p * TAU)],
    };
  }

  /** Looking along a shelf: the head travels, a hand comes up to the chin. */
  function look(p) {
    const s = Math.sin(p * TAU);
    return {
      torso: [0.05, 0.1 * s, 0],
      head: [0.12 + 0.08 * Math.sin(p * TAU * 2), 0.38 * s, 0],
      armR: [-0.62, 0.1, -0.06],
      foreR: [-1.95, 0.45, 0],
      armL: [-0.35, 0, 0.1],
      foreL: [-1.25, -0.6, 0],
    };
  }

  /** Taking something off the shelf, turning it over in both hands and putting it back. */
  function pick(p) {
    const r = bump(p, 0.12, 0.14) + bump(p, 0.92, 0.12);
    return {
      torso: [0.08 + 0.06 * r, 0, 0],
      head: [0.34 - 0.2 * r, 0.05 * Math.sin(p * TAU * 2), 0],
      armR: [-0.62 - 0.65 * r, 0, -0.1],
      foreR: [-1.35 + 0.9 * r, 0.25, 0],
      armL: [-0.6 - 0.1 * r, 0, 0.1],
      foreL: [-1.35 + 0.1 * Math.sin(p * TAU * 2), -0.3, 0],
    };
  }

  F.SERVICE_POSES = { press, scoop, toss, pull, grill, nod, wipe, walkplate, pay, peek, take, snack, sip, look, pick }; // prettier-ignore
  F.SERVICE_RATES = { press: 0.4, scoop: 0.4, toss: 0.75, pull: 0.32, grill: 0.3, nod: 0.6, wipe: 0.45, walkplate: 1.1, pay: 0.45, peek: 0.3, take: 0.5, snack: 0.24, sip: 0.18, look: 0.2, pick: 0.35 }; // prettier-ignore
  Object.keys(F.SERVICE_POSES).forEach(function (name) {
    F.CROWD_POSES[name] = F.SERVICE_POSES[name];
    F.CROWD_RATES[name] = F.SERVICE_RATES[name];
    F.POSES[name] = F.SERVICE_POSES[name];
  });
})((window.KQ = window.KQ || {}));
