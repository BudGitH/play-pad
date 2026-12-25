/* ============================================================================
 * FILE: scenic.js
 * PURPOSE: The scenic view of a ride (G.Scenic): a button on the bus, the MRT and the shuttle takes the camera outside,
 *          where it films the vehicle from one place after another: behind, beside, ahead, from the roadside as it
 *          goes by, from high above. A drag (or the mouse) takes the camera round the vehicle by hand, a pinch or the
 *          wheel moves it nearer or farther; let go for some seconds and the film goes on.
 * BUSINESS CONTEXT: PLAY-043 (the owner: "a button where it will zoom out to give a scenic view of the trip, and
 *   change the camera angles as it goes along").
 * HOW: a ride says `offer({ at, length })` when it begins and `end()` when it is over. camera.js calls `film` at the
 *   end of its own step while the view is on, so the ride's inside shot is there again at once when it is turned off.
 *   With reduced motion an angle does not glide along the vehicle; it only goes with it.
 * DEPENDENCIES: ride-ui.js (the button), camera-occlude.js (is the vehicle in sight?), world.heightAt.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  /** How long one angle lasts (s); it goes earlier when something has hidden the vehicle for HIDDEN seconds. */
  const LASTS = 6;
  const HIDDEN = 0.35;
  /** This much of the lines from the vehicle to the camera must be free (0..1), else after INSIDE seconds a new try. */
  const SEEN = 0.8;
  const INSIDE = 0.8;
  /** After the last touch the film goes on (s). */
  const HANDS_OFF = 7;
  /** Lowest place of the camera over the ground (m), and what one looks at: this far over the vehicle's floor. */
  const LOWEST = 1.1;
  const LOOK_AT = 1.5;
  /** By hand: nearest and farthest (m), lowest and highest (radians). */
  const HAND = { near: 9, far: 46, low: 0.06, high: 1.2 };
  /** The way ahead the roadside camera waits (s of driving, at least so many metres). */
  const AHEAD = { time: 2.6, least: 16 };

  /**
   * The angles, each in the vehicle's own frame: `k` = 0..1 through its time, `half` = half its length. x is to its
   * left, z ahead, y up. `stand: true` = the camera stays where it stood when the angle began and pans.
   */
  const ANGLES = {
    // these two stand high: with the horizon in the picture they drew two whole towns (421 draw calls)
    behind: { at: (k, half) => ({ x: 3 + 4 * k, y: 14, z: -half - 7 }) },
    beside: { at: (k, half) => ({ x: 14 - 2 * k, y: 2.6, z: half * (0.9 - 1.3 * k) }) },
    ahead: { at: (k, half) => ({ x: -5 - 3 * k, y: 15, z: half + 6 }) },
    roadside: { stand: true, at: (k, half, way) => ({ x: 8, y: 2.4, z: half + way }) },
    above: { at: (k, half) => ({ x: -16 + 22 * k, y: 24, z: -half - 9 }) },
    farside: { at: (k, half) => ({ x: -15, y: 4.4, z: -half * 0.6 + 6 * k }) },
  };
  /**
   * Under a roof (a station, a flyover) no angle sees the vehicle: then the camera stands well back, on the side that
   * is open, and one sees the roof and the vehicle come out from under it. After OUTDOORS seconds a new try.
   */
  const BACK = {
    left: { at: () => ({ x: 28, y: 14, z: 10 }) },
    right: { at: () => ({ x: -28, y: 14, z: 10 }) },
  };
  const OUTDOORS = 2.5;
  /** A roof is what hides the vehicle within so many metres of it; anything nearer to the camera is in the way. */
  const ROOF = 18;
  /** On a phone held upright the camera stands farther off by this, else the vehicle is cut at both ends. */
  const NARROW = 1.35;
  const ORDER = ["behind", "beside", "roadside", "above", "ahead", "farside"];

  let ride = null;
  const V = {
    on: false,
    name: "",
    past: "", // the last angle of the round
    t: 0,
    hidden: 0,
    stand: null,
    hand: null,
    last: null,
    speed: 0,
    inside: 0,
  };

  /** A point of the vehicle's frame in the world. */
  function toWorld(at, p) {
    const [c, s] = [Math.cos(at.heading), Math.sin(at.heading)];
    return new THREE.Vector3(at.x + p.x * c + p.z * s, at.y + p.y, at.z - p.x * s + p.z * c);
  }

  /** Never under the ground or a deck. */
  function overGround(p) {
    p.y = Math.max(p.y, S().world.heightAt(p.x, p.z) + LOWEST);
    return p;
  }

  /** How much of the lines from the vehicle's front, middle and rear to the camera is free (0..1). */
  function clear(at, cam) {
    const idx = G.CamOcclude.indexFor(S().world.group);
    const free = [-0.35, 0, 0.35].map((k) => {
      const from = toWorld(at, { x: 0, y: LOOK_AT + 1, z: k * ride.length });
      const to = cam.clone().sub(from);
      const len = to.length();
      const hit = G.CamOcclude.firstHit(idx, from, to.normalize(), len);
      return hit ? hit.t / len : 1;
    });
    return (free[0] + free[1] + free[2]) / 3;
  }

  /** From this place one sees the vehicle, or the roof right over it. */
  function open(at, cam) {
    const to = toWorld(at, { x: 0, y: LOOK_AT + 1, z: 0 }).sub(cam);
    const len = to.length();
    const hit = G.CamOcclude.firstHit(
      G.CamOcclude.indexFor(S().world.group),
      cam,
      to.normalize(),
      len,
    );
    return !hit || hit.t > len - ROOF;
  }

  /** Where this angle's camera is at `k` of its time. */
  function spotOf(name, at, k) {
    const way = Math.max(AHEAD.least, V.speed * AHEAD.time);
    const p = (ANGLES[name] || BACK[name]).at(k, ride.length / 2, way);
    if (G.Camera.state.cam.aspect < 1) [p.x, p.y, p.z] = [p.x * NARROW, p.y * NARROW, p.z * NARROW]; // prettier-ignore
    p.y += ride.lift || 0;
    return overGround(toWorld(at, p));
  }

  /**
   * The next angle of the round from which one sees the vehicle. Where none does (under a station's roof) the ride's
   * own inside view stays for a moment.
   */
  function next(at) {
    const from = ORDER.indexOf(V.past) + 1;
    let best = null;
    for (let i = 0; i < ORDER.length; i += 1) {
      const name = ORDER[(from + i) % ORDER.length];
      const free = Math.min(clear(at, spotOf(name, at, 0)), clear(at, spotOf(name, at, 0.6)));
      if (!best || free > best.free + 0.05) best = { name, free };
      if (free === 1) break;
    }
    if (best.free < SEEN) {
      const sides = BACK[V.name] ? [V.name] : Object.keys(BACK);
      best.name = sides.find((k) => open(at, spotOf(k, at, 0)));
    }
    V.inside = best.name ? 0 : INSIDE;
    if (V.inside) return void (V.name = "");
    // still under the roof: the same view goes on
    if (BACK[best.name] && best.name === V.name)
      return void (V.t = Math.min(V.t, LASTS - OUTDOORS));
    Object.assign(V, { name: best.name, t: BACK[best.name] ? LASTS - OUTDOORS : 0, hidden: 0 });
    if (ANGLES[V.name]) V.past = V.name;
    V.stand = (ANGLES[V.name] || {}).stand ? spotOf(V.name, at, 0) : null;
  }

  /** The player takes the camera: from where it is, round the vehicle. */
  function take(cam, eye) {
    const d = cam.position.clone().sub(eye);
    const dist = U.clamp(d.length(), HAND.near, HAND.far);
    V.hand = { yaw: Math.atan2(d.x, d.z), pitch: Math.asin(d.y / d.length()), dist, idle: 0 };
  }

  /** By hand: the camera's place for this frame, or null when the film goes on. */
  function byHand(dt, look, eye) {
    const h = V.hand;
    if (look.x || look.y || look.zoom || look.held) h.idle = 0;
    else h.idle += dt;
    if (h.idle > HANDS_OFF) {
      V.hand = null;
      return null;
    }
    h.yaw -= look.x * G.Camera.DRAG.x;
    h.pitch = U.clamp(h.pitch + look.y * G.Camera.DRAG.y, HAND.low, HAND.high);
    h.dist = U.clamp(h.dist + look.zoom * 3, HAND.near, HAND.far);
    const flat = Math.cos(h.pitch) * h.dist;
    const p = new THREE.Vector3(Math.sin(h.yaw) * flat, Math.sin(h.pitch) * h.dist, Math.cos(h.yaw) * flat); // prettier-ignore
    return overGround(p.add(eye));
  }

  /** The film, or null for the inside view: this angle, or the next one when its time is over or something stands in the way. */
  function byItself(dt, at) {
    V.t += dt;
    V.inside = Math.max(0, V.inside - dt);
    if (V.inside) return null;
    const far = V.stand && Math.hypot(V.stand.x - at.x, V.stand.z - at.z) > 34;
    if (!V.name || V.t >= LASTS || V.hidden > HIDDEN || far) next(at);
    if (V.inside) return null;
    const cam = V.stand
      ? V.stand.clone()
      : spotOf(V.name, at, G.Settings.reduced() ? 0.3 : V.t / LASTS);
    if (BACK[V.name]) return cam;
    const free = clear(at, cam);
    V.hidden = free < SEEN ? V.hidden + (free < 0.4 ? HIDDEN : dt) : 0; // a roof right in front: at once
    return cam;
  }

  /** One frame of the view (camera.js, after its own step). `look` = what the player dragged. */
  function film(dt, cam, look) {
    const at = ride.at();
    if (V.last && dt > 0)
      V.speed = U.damp(V.speed, Math.hypot(at.x - V.last.x, at.z - V.last.z) / dt, 3, dt);
    V.last = at;
    const eye = new THREE.Vector3(at.x, at.y + LOOK_AT, at.z);
    if (!V.hand && (look.x || look.y || look.zoom)) take(cam, eye);
    const place = (V.hand && byHand(dt, look, eye)) || byItself(dt, at);
    if (!place) return;
    cam.position.copy(place);
    cam.lookAt(eye);
  }

  /** The button's words: out of the vehicle, or back in. */
  function button() {
    const word = V.on ? "💺 Back inside" : "🎬 Scenic view";
    const line = V.on ? "Back inside, to my place" : "Scenic view: watch the ride from outside";
    G.RideUI.extra(ride && { word, line, fn: toggle, lit: V.on });
  }

  /** Turn the view on or off. */
  function toggle(on) {
    if (!ride) return;
    V.on = typeof on === "boolean" ? on : !V.on;
    Object.assign(V, {
      name: "",
      t: 0,
      hidden: 0,
      stand: null,
      hand: null,
      last: null,
      speed: 0,
      inside: 0,
    });
    S().root.classList.toggle("kq-scenic", V.on);
    G.Camera.state.snapNext = true;
    button();
  }

  /** A ride begins: { at() -> { x, y, z, heading } of the vehicle's middle, length, lift: how much higher the camera stands } (m). */
  function offer(r) {
    ride = r;
    toggle(false);
  }

  /** The ride is over: the camera is the ride's again. */
  function end() {
    if (!ride) return;
    toggle(false);
    ride = null;
    button();
  }

  G.Scenic = {
    offer,
    end,
    toggle,
    film,
    on: () => V.on,
    debug: () => ({
      on: V.on,
      offered: Boolean(ride),
      angle: V.hand ? "hand" : V.inside ? "inside" : V.name,
    }),
  };
})((window.KQ = window.KQ || {}));
