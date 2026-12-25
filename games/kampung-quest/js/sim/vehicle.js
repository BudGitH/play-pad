/* ============================================================================
 * FILE: vehicle.js
 * PURPOSE: The pure driving rules for every vehicle (car, lorry, bus, motorcycle, bicycle): how speed
 *          follows the stick, how fast each turns, how the vehicle brakes gently for people, and where it may not
 *          go (no-drive zones such as mosques and the mataf). No THREE, no DOM, no walls: the
 *          game layer applies these numbers and does the collision with Collide.settle.
 * BUSINESS CONTEXT: features/kampung-quest-haramain/requirements.md AC-H6 (drive a car, ride a
 *   bicycle in both regions; never harm anyone; never inside mosques / the mataf). Child-friendly
 *   (CLAUDE.md): a vehicle only ever slows down for a person, it has no way to hurt one and no
 *   fail state.
 * CONVENTIONS: heading 0 faces +z, forward = (sin h, cos h); a bigger heading turns LEFT (the
 *   figures' left is +x). Stick: x > 0 = right, y > 0 = forward (a car is steered like a car:
 *   push up to go, down to brake then reverse, left / right to steer).
 * DEPENDENCIES: none (loads with the other js/sim files). HOW TO TEST: npm run test:kq
 *   (tests/kampung-quest/vehicle.test.mjs).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};

  /**
   * What each kind of vehicle can do ("car" covers every car style, "moto" is a motorcycle). Speeds in m/s.
   * The hero walks 2.3 and runs 5.8 (RUN): a vehicle must be clearly worth taking (AC-P13), so the bicycle
   * tops out above 1.5x a run, the motorcycle above 2x and the car above 2.5x. Turn in rad/s at full lock,
   * radius the tightest circle its middle drives (m, a little tighter than the real thing, so that a child gets out
   * of a parking bay), halfLen / halfWid the body (also its solid box when parked), ring the circles (centre offsets
   * along the body, radius) used against the walls while it moves, joint where a bus bends (m from its middle, minus = behind),
   * camFar how much further back the camera sits at top speed. The sizes are the traced models' (PLAY-032).
   */
  const SPECS = {
    car: {
      label: "Drive",
      maxFwd: 14.5,
      maxRev: 3,
      accel: 5.2,
      brake: 12,
      coast: 3,
      turn: 1.75,
      turnSpeed: 1.3,
      radius: 2.6,
      minGrip: 0,
      halfLen: 2.4,
      halfWid: 0.94,
      ring: { at: [-1.46, 0, 1.46], r: 0.94 },
      camDist: 6.2,
      camPitch: 0.34,
      camFar: 1.6,
    },
    bike: {
      label: "Ride",
      maxFwd: 9.6,
      maxRev: 1.4,
      accel: 3.8,
      brake: 9,
      coast: 1.8,
      turn: 2.6,
      turnSpeed: 0.9,
      minGrip: 0.3,
      halfLen: 0.62,
      halfWid: 0.26,
      ring: { at: [-0.2, 0.2], r: 0.34 },
      camDist: 4.2,
      camPitch: 0.3,
      camFar: 0.8,
    },
    moto: {
      label: "Ride",
      maxFwd: 11.8,
      maxRev: 1.6,
      accel: 5,
      brake: 11,
      coast: 2.4,
      turn: 2.3,
      turnSpeed: 0.9,
      minGrip: 0.3,
      halfLen: 0.77,
      halfWid: 0.28,
      ring: { at: [-0.4, 0, 0.4], r: 0.37 },
      camDist: 4.6,
      camPitch: 0.3,
      camFar: 1.2,
    },
    /** The delivery lorry: driven like a car, a little slower (2.2x a run, still faster than a bicycle). */
    lorry: {
      label: "Drive",
      maxFwd: 10.6,
      maxRev: 2.4,
      accel: 3.8,
      brake: 10,
      coast: 2.6,
      turn: 1.45,
      turnSpeed: 1.6,
      radius: 2.8,
      minGrip: 0,
      halfLen: 2.25,
      halfWid: 0.88,
      ring: { at: [-1.35, 0, 1.35], r: 0.9 },
      camDist: 6.8,
      camPitch: 0.38,
      camFar: 1.6,
    },
    /** The articulated bus: one stands ready for the hero, the town's own (bus.js) runs its route by itself. */
    bus: {
      label: "Drive",
      maxFwd: 9,
      maxRev: 2,
      accel: 2.4,
      brake: 7,
      coast: 2.2,
      turn: 0.8,
      turnSpeed: 2,
      radius: 7,
      minGrip: 0,
      halfLen: 5.475,
      halfWid: 1.29,
      ring: { at: [-4.18, -2.1, 0, 2.1, 4.18], r: 1.29 },
      joint: -1.63,
      camDist: 11.5,
      camPitch: 0.42,
      camFar: 1.5,
    },
  };
  /** The hero's running speed (m/s, Player RUN), the yardstick for the vehicles' top speeds. */
  const RUN = 5.8;
  /** The stick must pass this before it counts (a resting thumb does not creep). */
  const DEAD = 0.12;
  /** Comfortable stopping rate used to work out how fast is "slow enough" near a person. */
  const COMFORT = 6.5;
  /** Clear space kept between a bumper and a person, and the body radius of a person. */
  const GAP = 0.55;
  const PERSON_R = 0.4;
  /** Room to leave beside a person who is passed (m). */
  const SIDE_GAP = 0.25;
  /** How far ahead a person matters (m) at the least; a fast vehicle looks further (lookAhead). */
  const LOOK = 14;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** A vehicle of a kind standing at x, z facing `heading` (null for an unknown kind). */
  function create(kind, x, z, heading) {
    const spec = SPECS[kind];
    if (!spec) return null;
    return { kind, spec, x, z, heading: heading || 0, speed: 0, steer: 0 };
  }

  /** The stick's forward / back push with a dead zone, -1..1. */
  function throttleOf(move) {
    const y = move && Number.isFinite(move.y) ? move.y : 0;
    return Math.abs(y) < DEAD ? 0 : clamp(y, -1, 1);
  }

  /** The stick's sideways push with a dead zone, -1..1. */
  function steerOf(move) {
    const x = move && Number.isFinite(move.x) ? move.x : 0;
    return Math.abs(x) < DEAD ? 0 : clamp(x, -1, 1);
  }

  /** The speed the stick asks for: up to the top speed forward, a slow crawl in reverse. */
  function wantedSpeed(spec, throttle) {
    return throttle >= 0 ? throttle * spec.maxFwd : throttle * spec.maxRev;
  }

  /**
   * Move the speed toward what the stick asks for: gentle acceleration, firm braking (pushing
   * against the way it rolls, or letting go of the stick, rolls to a halt).
   */
  function stepSpeed(v, throttle, dt) {
    const s = v.spec;
    const want = wantedSpeed(s, throttle);
    const against =
      throttle !== 0 && Math.sign(want) !== Math.sign(v.speed) && Math.abs(v.speed) > 0.2;
    let rate = s.accel;
    if (against) rate = s.brake;
    else if (throttle === 0 || Math.abs(want) < Math.abs(v.speed)) rate = s.coast;
    const dv = clamp(want - v.speed, -rate * dt, rate * dt);
    v.speed += dv;
    if (throttle === 0 && Math.abs(v.speed) < 0.05) v.speed = 0;
    return v.speed;
  }

  /** Roll to a halt at a firm but friendly rate (getting out): 70 % of the vehicle's braking. */
  function stopGently(v, dt) {
    const dv = v.spec.brake * 0.7 * dt;
    v.speed = Math.abs(v.speed) <= dv ? 0 : v.speed - Math.sign(v.speed) * dv;
    return v.speed;
  }

  /** How well the wheels bite at this speed: none when standing (cars), less at the top end, never past its circle. */
  function grip(v) {
    const s = v.spec;
    const m = Math.abs(v.speed);
    const lift = clamp(m / s.turnSpeed, 0, 1);
    const calm = 1 - 0.4 * clamp(m / s.maxFwd, 0, 1);
    const bite = Math.max(s.minGrip, lift) * calm;
    return s.radius ? Math.min(bite, m / (s.radius * s.turn)) : bite;
  }

  /**
   * Turn by the stick. Pushing right turns right (the heading shrinks); reversing flips it like a
   * real car's rear end. `steer` keeps the smoothed wheel angle for drawing.
   */
  function stepHeading(v, steer, dt) {
    v.steer += (steer - v.steer) * clamp(dt * 9, 0, 1);
    const dir = v.speed < -0.05 ? -1 : 1;
    v.heading -= steer * v.spec.turn * grip(v) * dir * dt;
    return v.heading;
  }

  /** Roll the vehicle forward along its heading for dt seconds (no walls here). */
  function advance(v, dt) {
    v.x += Math.sin(v.heading) * v.speed * dt;
    v.z += Math.cos(v.heading) * v.speed * dt;
  }

  /**
   * The circles its body is tested with, as world {x, z}. A bent bus (`v.bend`, radians) is tested where its rear
   * section really is.
   */
  function circles(v) {
    const { ring, joint } = v.spec;
    const bend = v.bend || 0;
    const fx = Math.sin(v.heading);
    const fz = Math.cos(v.heading);
    return ring.at.map(function (off) {
      const behind = bend && off < joint;
      const fwd = behind ? joint + (off - joint) * Math.cos(bend) : off;
      const lat = behind ? (off - joint) * Math.sin(bend) : 0;
      return { x: v.x + fx * fwd + fz * lat, z: v.z + fz * fwd - fx * lat };
    });
  }

  /** A point's place relative to a vehicle: `fwd` along its heading, `lat` to its left. */
  function local(v, x, z) {
    const dx = x - v.x;
    const dz = z - v.z;
    const fx = Math.sin(v.heading);
    const fz = Math.cos(v.heading);
    return { fwd: dx * fx + dz * fz, lat: dx * fz - dz * fx };
  }

  /**
   * How far ahead a person matters for this kind: at least LOOK, and always more than the vehicle needs to
   * ease down from its top speed at the comfortable rate (so a faster car never meets anyone unawares).
   */
  function lookAhead(spec) {
    const top = Number.isFinite(spec.maxFwd) ? spec.maxFwd : spec.top; // animals have a `top` speed, not maxFwd
    return Math.max(LOOK, (top * top) / (2 * COMFORT) + (spec.halfLen || 0) + 3);
  }

  /** Is a person beside the rear section of a bent bus, which then stands out from the straight outline? */
  function besideTail(v, p) {
    const { ring, joint, halfWid } = v.spec;
    const near = halfWid + PERSON_R + SIDE_GAP;
    return circles(v).some((c, i) => ring.at[i] < joint && Math.hypot(p.x - c.x, p.z - c.z) < near);
  }

  /** The speed a person ahead (in the travel direction `dir`, +1 / -1) allows, or Infinity. */
  function allowedBy(v, p, dir) {
    const s = v.spec;
    if (v.bend && besideTail(v, p)) return 0;
    const at = local(v, p.x, p.z);
    const ahead = at.fwd * dir;
    if (
      Math.abs(at.lat) > s.halfWid + PERSON_R + SIDE_GAP ||
      ahead < -s.halfLen ||
      ahead > lookAhead(s)
    )
      return Infinity;
    const gap = ahead - s.halfLen - PERSON_R - GAP;
    if (ahead <= s.halfLen) return 0; // already alongside / overlapping: hold still
    return gap <= 0 ? 0 : Math.sqrt(2 * COMFORT * gap);
  }

  /**
   * The fastest the vehicle may go (a magnitude, m/s) given the people near it, in the direction
   * it is travelling (forward when still). Infinity when the way is clear.
   * @param {{x:number,z:number}[]} people anyone on foot (cast, crowd)
   */
  function speedCap(v, people) {
    const dir = v.speed < -0.05 ? -1 : 1;
    let cap = Infinity;
    for (let i = 0; i < people.length; i += 1) cap = Math.min(cap, allowedBy(v, people[i], dir));
    return cap;
  }

  /**
   * Slow the vehicle to the cap, firmly but never abruptly (twice the comfortable rate, so it
   * always stops in time). Returns true when it had to brake for someone.
   */
  function brakeFor(v, cap, dt) {
    const m = Math.abs(v.speed);
    if (m <= cap) return false;
    const next = Math.max(cap, m - 2 * COMFORT * dt);
    v.speed = Math.sign(v.speed) * next;
    return true;
  }

  /* ------------------------------ body and ground ------------------------------ */

  /**
   * The vehicle's solid footprint as an oriented box: centre, half sizes along (hz) and across (hx) the body
   * grown by `pad`, and the cos / sin of its heading. Used as its collider while parked (AC-P12).
   */
  function box(v, pad) {
    const p = pad || 0;
    return {
      x: v.x,
      z: v.z,
      hx: v.spec.halfWid + p,
      hz: v.spec.halfLen + p,
      c: Math.cos(v.heading),
      s: Math.sin(v.heading),
    };
  }

  /**
   * The solid body as oriented boxes: one, or two for a bus that bends (`v.bend`, radians) at its joint, front first.
   * @param {object} v the vehicle @param {?{mid:number,hl:number,hw:number}} foot the model's own outline: its middle
   *   ahead of the origin, half length, half width (the spec's size without it) @param {number} [pad] grown by (m)
   */
  function bodyBoxes(v, foot, pad) {
    const p = pad || 0;
    const f = foot || { mid: 0, hl: v.spec.halfLen, hw: v.spec.halfWid };
    const [sin, cos] = [Math.sin(v.heading), Math.cos(v.heading)];
    /** The box from `from` metres along the body, `len` metres (minus = backwards) in direction `h`. */
    const along = function (from, len, h) {
      const [s, c] = [Math.sin(h), Math.cos(h)];
      const x = v.x + sin * from + (s * len) / 2;
      const z = v.z + cos * from + (c * len) / 2;
      return { x, z, hx: f.hw + p, hz: Math.abs(len) / 2 + p, c, s };
    };
    if (!v.bend) return [along(f.mid - f.hl, 2 * f.hl, v.heading)];
    const { joint } = v.spec;
    return [
      along(joint, f.mid + f.hl - joint, v.heading),
      along(joint, f.mid - f.hl - joint, v.heading + v.bend),
    ];
  }

  /** Mean and spread of one coordinate of the contacts: [mean, sum of squared offsets]. */
  function spread(list, k) {
    const m = list.reduce((a, p) => a + p[k], 0) / list.length;
    return [m, list.reduce((a, p) => a + (p[k] - m) * (p[k] - m), 0)];
  }

  /** Least-squares slope of the heights along one coordinate (0 when the contacts do not spread along it). */
  function slope(list, heights, k) {
    const [m, ss] = spread(list, k);
    if (ss < 1e-6) return 0;
    const hm = heights.reduce((a, h) => a + h, 0) / heights.length;
    return list.reduce((a, p, i) => a + (p[k] - m) * (heights[i] - hm), 0) / ss;
  }

  /** Half the size of a tyre's footprint on the ground (m). */
  const PATCH = 0.08;

  /**
   * The ground under a tyre touching (x, z): the highest ground anywhere in its footprint (a tyre resting on the
   * edge of a kerb is held up by the kerb, it does not hang over the road below).
   */
  function groundUnder(heightAt, x, z) {
    const d = PATCH;
    return Math.max(
      heightAt(x, z),
      heightAt(x + d, z),
      heightAt(x - d, z),
      heightAt(x, z + d),
      heightAt(x, z - d),
    );
  }

  /**
   * Sit the vehicle on the ground under its wheels (AC-P11). `contacts` are where the tyres touch, in the
   * vehicle's frame ({fwd, lat}); `heightAt(x, z)` the world's ground. Fits a plane through the contact
   * heights: returns the height under the vehicle's origin, the nose-up pitch and the left-up roll (radians),
   * so on a kerb or a slope every wheel rests on the ground instead of one point under the middle, plus `off`,
   * how far each contact's ground lies off that plane (the wheels' suspension takes it up).
   */
  function groundPose(v, contacts, heightAt) {
    const fx = Math.sin(v.heading);
    const fz = Math.cos(v.heading);
    const hs = contacts.map((p) =>
      groundUnder(heightAt, v.x + fx * p.fwd + fz * p.lat, v.z + fz * p.fwd - fx * p.lat),
    );
    const ok = hs.every(Number.isFinite);
    const h = ok ? hs : contacts.map(() => 0);
    const bf = slope(contacts, h, "fwd");
    const bl = contacts.length > 2 ? slope(contacts, h, "lat") : 0; // two tyres in a line: no roll
    const mean = h.reduce((a, x) => a + x, 0) / h.length;
    const y = mean - bf * spread(contacts, "fwd")[0] - bl * spread(contacts, "lat")[0];
    const off = contacts.map((p, i) => h[i] - (y + bf * p.fwd + bl * p.lat));
    return { y, pitch: Math.atan(bf), roll: Math.atan(bl), off };
  }

  /* ------------------------------ no-drive zones ------------------------------ */

  /**
   * Turn a list of no-drive zones in any of the shapes the world code may give into circles and
   * rectangles: {x,z,r}, {x0,x1,z0,z1}, {minX,maxX,minZ,maxZ}, {x,z,w,d} (centre and full size).
   * Anything else is dropped. `say` is the friendly line shown when a vehicle is stopped.
   */
  function normalizeZones(list) {
    const out = [];
    (Array.isArray(list) ? list : []).forEach(function (z) {
      const zone = shapeOf(z);
      if (zone) out.push(zone);
    });
    return out;
  }

  /** One zone in the canonical shape, or null. */
  function shapeOf(z) {
    if (!z || typeof z !== "object") return null;
    const say = typeof z.say === "string" ? z.say : "";
    const num = (k) => Number.isFinite(z[k]);
    if (num("x") && num("z") && num("r")) return { kind: "circle", x: z.x, z: z.z, r: z.r, say };
    if (num("minX") && num("maxX") && num("minZ") && num("maxZ"))
      return { kind: "rect", minX: z.minX, maxX: z.maxX, minZ: z.minZ, maxZ: z.maxZ, say };
    if (num("x0") && num("x1") && num("z0") && num("z1"))
      return { kind: "rect", minX: z.x0, maxX: z.x1, minZ: z.z0, maxZ: z.z1, say };
    if (num("x") && num("z") && num("w") && num("d"))
      return rectAround(z.x, z.z, z.w / 2, z.d / 2, say);
    return null;
  }

  /** A rectangle zone centred on x, z with half sizes hx, hz. */
  function rectAround(x, z, hx, hz, say) {
    return { kind: "rect", minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, say };
  }

  /** Is a circle of radius r at x, z touching this zone? */
  function touches(zone, x, z, r) {
    if (zone.kind === "circle") {
      const dx = x - zone.x;
      const dz = z - zone.z;
      return dx * dx + dz * dz < (zone.r + r) * (zone.r + r);
    }
    return x > zone.minX - r && x < zone.maxX + r && z > zone.minZ - r && z < zone.maxZ + r;
  }

  /** The first zone a vehicle circle at x, z touches, or null. */
  function zoneAt(zones, x, z, r) {
    for (let i = 0; i < zones.length; i += 1) if (touches(zones[i], x, z, r)) return zones[i];
    return null;
  }

  /**
   * May the vehicle go from (x0, z0) to (x1, z1)? It may unless the move takes it into a zone it was
   * not already touching (so a vehicle somehow inside a zone can always drive back out). Returns the
   * zone that blocks it, or null.
   */
  function blockedMove(zones, x0, z0, x1, z1, r) {
    for (let i = 0; i < zones.length; i += 1) {
      if (touches(zones[i], x1, z1, r) && !touches(zones[i], x0, z0, r)) return zones[i];
    }
    return null;
  }

  KQ.Sim.Vehicle = {
    SPECS,
    create,
    throttleOf,
    steerOf,
    stepSpeed,
    stopGently,
    stepHeading,
    advance,
    circles,
    local,
    speedCap,
    brakeFor,
    lookAhead,
    box,
    bodyBoxes,
    groundPose,
    groundUnder,
    RUN,
    normalizeZones,
    zoneAt,
    blockedMove,
    DEAD,
  };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
