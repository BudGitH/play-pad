/* ============================================================================
 * FILE: camera.js
 * PURPOSE: Third-person follow camera: orbit (mouse / touch drag / pinch), gentle auto-follow
 *          behind the hero, a spring arm that pulls in so it never clips walls, and a fixed
 *          "frame" mode (respectful side angle) used during wudu and prayer.
 * BUSINESS CONTEXT: AC-2 (orbit, never clips buildings), AC-8 (the child watches the hero
 *   take each posture), AC-15 (no shake or bob; with reduced motion a scripted view cuts instead of gliding).
 * DEPENDENCIES: THREE, util.js, input.js, collide.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  /** Radians per pixel of a drag, sideways and up. */
  const DRAG = { x: 0.0058, y: 0.004 };
  /**
   * The cameras were framed for a toy hero 0.96 m tall; the figures are real now (the hero is about 1.4 m), so every
   * framing length (the pivot's height, the orbit distances, a scripted shot's `dist` and `lift`) is that framing
   * times FIG: the hero fills the same share of the picture as before.
   */
  const FIG = 1.45;
  const PIVOT_H = 0.7 * FIG;
  const MIN_DIST = 1.6 * FIG;
  /** A scripted shot never comes closer than this: at 1.35 m the wudu close-up sat inside the hero's head. */
  const SHOT_MIN_DIST = 2.2 * FIG;
  const MAX_DIST = 6.5 * FIG;
  /** The camera's body for wall tests, the shortest arm, and how much it rises as the arm shortens. */
  const ARM_R = 0.28;
  const MIN_ARM = 0.35;
  /** With less than this share of its arm free behind the hero, the camera looks for another direction on arrival. */
  const ROOMY = 0.7;
  /** How far the view tilts: LEVEL = the camera's lowest place; below that it stays there and looks up, to LOOK_UP. */
  const LEVEL = 0.08;
  const LOOK_UP = -0.75;
  const LOOK_DOWN = 1.05;
  /** The player's own look during a scripted shot: seconds it stays after the last touch, and how it goes back. */
  const TURN_HOLD = 4;
  const TURN_BACK = 1.6;
  const ARM_LIFT = 1.1;
  /** Occlusion (camera-occlude.js): the head the camera aims at, and the rays' clearance and minimum. */
  const HEAD_H = 1.35;
  const OCC_MIN = 1.2;
  const OCC_CLEAR = 0.3;
  const OCC_RAY_OFFSET = 0.25;
  const OCC_OPEN = 1000;
  /** Ease back out over about 0.4 s (exp(-k * 0.4) ~ 0.1); pulling in is near-instant. */
  const OCC_EASE_OUT = 5.8;
  const OCC_EASE_IN = 25;

  const UP = new THREE.Vector3(0, 1, 0);

  const C = {
    cam: null,
    yaw: 0,
    pitch: 0.26,
    dist: 2.7 * FIG,
    armDist: 2.7 * FIG,
    ceiling: null,
    pivot: null,
    frame: null,
    shift: 0,
    shiftTarget: 0,
    shiftX: 0,
    shiftXTarget: 0,
    idle: 0,
    size: { w: 1, h: 1 },
    /** What the player has turned a scripted shot by (radians, a zoom factor), and seconds since. */
    turn: { yaw: 0, pitch: 0, zoom: 1, idle: 0 },
    /** Current allowed arm length from the head (OCC_OPEN when nothing is in the way). */
    occ: OCC_OPEN,
  };

  /**
   * A fixed frame never sits closer than SHOT_MIN_DIST to the hero, or its own `minDist` in real metres (a tight
   * room such as the bus aisle has no space for 3.2 m) (a copy, so the caller's object is
   * not changed). A caller writes its `dist` and `lift` for a 1 m figure; they are scaled by FIG here. The near
   * plane is 0.1 m, so a camera this far back never clips into the head.
   */
  function clampFrame(frame) {
    if (!frame) return null;
    const out = Object.assign({}, frame, {
      dist: Math.max(
        frame.minDist === undefined ? SHOT_MIN_DIST : frame.minDist,
        (frame.dist || 0) * FIG,
      ),
    });
    if (frame.lift !== undefined) out.lift = frame.lift * FIG;
    return out;
  }

  /** Attach the camera and its pivot and position vectors; returns the shared camera state. */
  function init(camera) {
    C.cam = camera;
    C.pivot = new THREE.Vector3();
    C.pos = new THREE.Vector3();
    return C;
  }

  /**
   * Apply look and zoom input to yaw, pitch and distance (only in free mode), tracking how long the
   * player has been idle.
   */
  function applyLook(dt, look, free) {
    if (!free) return;
    if (look.x || look.y) C.idle = 0;
    else C.idle += dt;
    C.yaw -= look.x * DRAG.x;
    C.pitch = U.clamp(C.pitch + look.y * DRAG.y, LOOK_UP, LOOK_DOWN);
    C.dist = U.clamp(C.dist + look.zoom, MIN_DIST, MAX_DIST);
  }

  /**
   * Look round during a scripted shot: the player's own turn, tilt and zoom are added to the shot, stay for some
   * seconds after the last touch (`hold` on a shot = how many) and then go back. `fixed: true` on a shot = the drag has another meaning there.
   */
  function turnShot(dt, look) {
    const t = C.turn;
    if (C.frame.fixed) return;
    if (look.x || look.y || look.zoom || look.held) t.idle = 0;
    else t.idle += dt;
    t.yaw = Math.atan2(Math.sin(t.yaw - look.x * DRAG.x), Math.cos(t.yaw - look.x * DRAG.x));
    t.pitch = U.clamp(t.pitch + look.y * DRAG.y, LOOK_UP - C.pitch, LOOK_DOWN - C.pitch);
    t.zoom = U.clamp(t.zoom + look.zoom * 0.15, 0.7, 1.6);
    if (t.idle < (C.frame.hold || TURN_HOLD)) return;
    t.yaw = U.damp(t.yaw, 0, TURN_BACK, dt);
    t.pitch = U.damp(t.pitch, 0, TURN_BACK, dt);
    t.zoom = U.damp(t.zoom, 1, TURN_BACK, dt);
  }

  /** The player's turn is over; `keep` = the free camera goes on from where it looks now. */
  function endTurn(keep) {
    const t = C.turn;
    if (keep) C.yaw += t.yaw;
    if (keep) C.pitch = U.clamp(C.pitch + t.pitch, LOOK_UP, LOOK_DOWN);
    Object.assign(t, { yaw: 0, pitch: 0, zoom: 1, idle: 0 });
  }

  /** Has the player turned the shot? */
  const turned = () => Math.abs(C.turn.yaw) + Math.abs(C.turn.pitch) > 0.02;

  /** After a short idle, swing the camera behind the hero's heading while they walk. */
  function autoFollow(dt, o, free) {
    if (!free || C.idle < 0.8 || !o.move) return;
    const follow = U.clamp(o.move.y + 0.8 * Math.abs(o.move.x), 0, 1);
    C.yaw = U.dampAngle(C.yaw, o.heading, 1.5 * follow, dt);
    if (C.pitch < LEVEL) C.pitch = U.damp(C.pitch, 0.2, 1.5 * follow, dt); // a look at the sky ends with a walk
  }

  /** Ease yaw, pitch and distance toward the fixed prayer / wudu frame. */
  function easeFrame(dt) {
    const f = C.frame;
    const k = f.cut || G.Settings.reduced() ? 1e6 : f.rate || 2.6;
    if (f.cut) C.snapNext = true;
    if (f.cut) endTurn(false);
    f.cut = false;
    C.yaw = U.dampAngle(C.yaw, f.yaw, k, dt);
    C.pitch = U.damp(C.pitch, f.pitch, k, dt);
    C.dist = U.damp(C.dist, f.dist, k, dt);
  }

  /**
   * Put the camera behind the pivot at the current yaw, pitch and distance. When a wall is in the
   * way the arm pulls in at once (never so far that the camera is inside the wall) and the camera
   * rises a little, so it looks down over the hero instead of through the wall.
   */
  function place(dt, o) {
    const f = C.frame;
    const spot = Boolean(f && f.open && !f.near); // no room to circle the hero: the camera turns where it stands
    const yaw = C.yaw + (f && !spot ? C.turn.yaw : 0);
    const tilt = C.pitch + (f && !spot ? C.turn.pitch : 0);
    const pitch = Math.max(tilt, f ? Math.min(C.pitch, LEVEL) : LEVEL);
    const dist = C.dist * (f && !spot ? C.turn.zoom : 1);
    const cp = Math.cos(pitch);
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const horiz = dist * cp;
    const open = Boolean(f && f.open && (spot || !turned()));
    const least = Math.min((f && f.near) || MIN_ARM, horiz);
    const safe = open
      ? horiz
      : G.Collide.armLength(o.colliders, C.pivot.x, C.pivot.z, -fx, -fz, horiz, ARM_R, least);
    const k = safe < C.armDist ? 20 : 3;
    C.armDist = U.damp(C.armDist, Math.max(least, Math.min(horiz, safe)), k, dt);
    const ratio = C.armDist / Math.max(0.01, horiz);
    const lift = (1 - ratio) * ARM_LIFT;
    C.pos.set(
      C.pivot.x - fx * C.armDist,
      Math.max(o.groundY + 0.35, C.pivot.y + Math.sin(pitch) * dist * ratio + lift),
      C.pivot.z - fz * C.armDist,
    );
    if (C.ceiling) C.pos.y = Math.min(C.pos.y, C.ceiling);
    if (!open) pullIn(dt, o);
    C.cam.position.copy(C.pos);
    C.cam.lookAt(C.pivot);
    if (spot) C.cam.rotateOnWorldAxis(UP, C.turn.yaw);
    const up = spot ? -C.turn.pitch : pitch - tilt;
    if (up) C.cam.rotateX(up);
  }

  /**
   * The nearest static hit along the five rays (centre plus four offsets of OCC_RAY_OFFSET) from the
   * hero's head to the camera. Returns the distance from the head, or null when the sight line is clear.
   */
  function nearestOccluder(idx, head, cam) {
    const dx = cam.x - head.x;
    const dy = cam.y - head.y;
    const dz = cam.z - head.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-6) return null;
    const fwd = new THREE.Vector3(dx, dy, dz).divideScalar(len);
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0));
    if (right.lengthSq() < 1e-8) right.set(1, 0, 0);
    right.normalize();
    const up = new THREE.Vector3().crossVectors(right, fwd);
    const offs = [
      [0, 0],
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    let best = null;
    for (const [a, b] of offs) {
      const o = new THREE.Vector3(head.x, head.y, head.z)
        .addScaledVector(right, a * OCC_RAY_OFFSET)
        .addScaledVector(up, b * OCC_RAY_OFFSET);
      const e = new THREE.Vector3(cam.x, cam.y, cam.z)
        .addScaledVector(right, a * OCC_RAY_OFFSET)
        .addScaledVector(up, b * OCC_RAY_OFFSET);
      const d = e.clone().sub(o);
      const l = d.length();
      if (l < 1e-6) continue;
      const hit = G.CamOcclude.firstHit(idx, o, d.divideScalar(l), l);
      if (hit && (best === null || hit.t < best.t)) best = hit;
    }
    return best;
  }

  /** The arm length the nearest hit (a distance from the head) allows: 0.3 m short of it, never nearer than 1.2 m where there is room. */
  function allowedArm(t) {
    const want = t - OCC_CLEAR;
    if (want >= OCC_MIN) return want;
    return Math.max(MIN_ARM, t - 0.1); // a wall closer than the minimum: stop just short of it, never behind it
  }

  /**
   * Pull the camera in when static scenery (walls, railings, pillars, trunks with no collider) comes
   * between the hero's head and the camera. `o.occluders` is the root to index (street or home part),
   * or null where the dollhouse cut-away already hides the walls.
   */
  function pullIn(dt, o) {
    G.CamOcclude.tick(dt); // restores the thin occluders that have stopped blocking
    const idx = o.occluders ? G.CamOcclude.indexFor(o.occluders) : null;
    const t0 = performance.now();
    const hit = idx
      ? nearestOccluder(idx, { x: C.pivot.x, y: o.groundY + HEAD_H, z: C.pivot.z }, C.pos)
      : null;
    if (idx) G.CamOcclude.record(performance.now() - t0);
    const near = (C.frame && C.frame.near) || 0;
    const want = hit === null ? OCC_OPEN : Math.max(near, allowedArm(hit.t));
    C.occ = U.damp(C.occ, want, want < C.occ ? OCC_EASE_IN : OCC_EASE_OUT, dt);
    if (hit && hit.t < C.occ) G.CamOcclude.blocking(hit.box); // still between the head and the camera: a thin one fades
    const head = { x: C.pivot.x, y: o.groundY + HEAD_H, z: C.pivot.z };
    const dx = C.pos.x - head.x;
    const dy = C.pos.y - head.y;
    const dz = C.pos.z - head.z;
    const len = Math.hypot(dx, dy, dz);
    if (C.occ >= len || len < 1e-6) return;
    const k = C.occ / len;
    C.pos.set(head.x + dx * k, head.y + dy * k, head.z + dz * k);
  }

  /**
   * How much of a scripted shot's arm is free when the camera looks along `yaw`: 1 = the whole way. Walls and
   * scenery both count, at the hero's head and at the waist, because a rail that hides the clothes is as bad as
   * a wall in front of the face.
   */
  function freeShare(shot, yaw, o) {
    const at = shot.target;
    const len = shot.dist; // already clamped
    const [dx, dz] = [-Math.sin(yaw), -Math.cos(yaw)];
    let free = G.Collide.armLength(o.colliders, at.x, at.z, dx, dz, len, ARM_R, MIN_ARM);
    const idx = o.occluders ? G.CamOcclude.indexFor(o.occluders) : null;
    if (idx)
      [HEAD_H, HEAD_H * 0.5].forEach(function (h) {
        const from = { x: at.x, y: o.groundY + h, z: at.z };
        const to = { x: at.x + dx * len, y: from.y + len * 0.1, z: at.z + dz * len };
        const hit = nearestOccluder(idx, from, to);
        if (hit) free = Math.min(free, hit.t);
      });
    return free / len;
  }

  /** How much of the arm of a shot not yet taken would be free (1 = all of it), in the world of the last frame. */
  function share(frame) {
    if (!C.seen) return 1;
    const o = Object.assign({}, C.seen, { groundY: frame.target.y });
    return freeShare(clampFrame(frame), frame.yaw, o);
  }

  /**
   * The direction nearest to the shot's own from which nothing stands between the camera and the hero; where no
   * direction is quite free (a small bedroom) the one with the most room.
   */
  function openYaw(shot, o) {
    let best = { yaw: shot.yaw, share: -1 };
    for (let i = 0; i <= 12; i += 1) {
      for (const side of i % 12 ? [1, -1] : [1]) {
        const yaw = shot.yaw + (side * i * Math.PI) / 12;
        const share = freeShare(shot, yaw, o);
        if (share >= 0.98) return yaw;
        if (share > best.share + 0.02) best = { yaw, share };
      }
    }
    return best.yaw;
  }

  /** A shot with `seek` looks for its free direction on its first frame and reports how far it had to turn. */
  function seekOpen(o) {
    const seek = C.frame && C.frame.seek;
    if (!seek) return;
    C.frame.seek = null;
    const yaw = openYaw(C.frame, o);
    const by = yaw - C.frame.yaw;
    C.frame.yaw = yaw;
    seek(by);
  }

  /**
   * After an arrival (a teleport, off a ride): with a wall close behind the hero's back the camera would sit at his
   * head, so it takes the nearest direction with room instead. Until the hero walks, then it follows him as ever.
   */
  function seekRoom(pos, o) {
    if (!C.arrived) return;
    C.arrived = false;
    const behind = { target: pos, dist: C.dist, yaw: C.yaw };
    if (freeShare(behind, C.yaw, o) < ROOMY) C.yaw = openYaw(behind, o);
  }

  /**
   * Slide the picture sideways or down (a view offset) so the hero stays centred beside an open
   * panel.
   */
  function applyShift(dt, snap) {
    C.shift = snap ? C.shiftTarget : U.damp(C.shift, C.shiftTarget, 5, dt);
    C.shiftX = snap ? C.shiftXTarget : U.damp(C.shiftX, C.shiftXTarget, 5, dt);
    const idle = C.shiftTarget === 0 && C.shiftXTarget === 0;
    if (Math.abs(C.shift) < 0.5 && Math.abs(C.shiftX) < 0.5 && idle) {
      if (C.cam.view && C.cam.view.enabled) C.cam.clearViewOffset();
      return;
    }
    C.cam.setViewOffset(C.size.w, C.size.h, C.shiftX, C.shift, C.size.w, C.size.h);
  }

  /**
   * Advance the camera one frame.
   * @param {number} dt seconds
   * @param {{pos:object, heading:number, move:object, groundY:number, colliders:object[]}} o
   */
  function update(dt, o, snap) {
    const free = !C.frame;
    C.seen = o;
    seekOpen(o);
    if (free) seekRoom(o.pos, o);
    const taken = G.Input.takeLook();
    const outside = G.Scenic.on(); // the scenic view of a ride has the camera, and the player's drags
    const look = outside ? { x: 0, y: 0, zoom: 0 } : taken;
    applyLook(dt, look, free);
    if (!free) {
      easeFrame(dt);
      turnShot(dt, look);
    }
    autoFollow(dt, o, free);
    const jump = snap || C.snapNext || Boolean(C.frame && C.frame.follow); // follow: the subject is on a moving ride
    const k = jump ? 999 : 10;
    const f = C.frame ? C.frame.target : o.pos;
    C.pivot.x = U.damp(C.pivot.x, f.x, k, dt);
    const lift = C.frame && C.frame.lift !== undefined ? C.frame.lift : PIVOT_H;
    C.pivot.y = U.damp(C.pivot.y, f.y + lift, k, dt);
    C.pivot.z = U.damp(C.pivot.z, f.z, k, dt);
    place(jump ? 1 : dt, o);
    applyShift(dt, jump);
    C.snapNext = false;
    if (outside) G.Scenic.film(dt, C.cam, taken);
  }

  G.Camera = {
    init,
    update,
    share,
    state: C,
    DRAG,
    /** The figure scale a scripted shot's `dist` and `lift` are multiplied by (they are written for a 1 m figure). */
    FIG,
    /** Fixed framing: {target:{x,y,z}, yaw, pitch, dist} or null to return to the free orbit. */
    setFrame(frame) {
      if (!frame && C.frame) endTurn(true);
      C.frame = clampFrame(frame);
      if (!frame) C.idle = 0;
    },
    /**
     * A scripted shot (a cut to a framed view that eases in smoothly): { target:{x,y,z}, yaw, pitch,
     * dist, lift, rate } where `yaw` is the direction the camera looks along (the camera sits
     * behind the target), `lift` the height of the look-at point above the target and `rate` how
     * fast it eases (default 2.6 per second); `follow: true` keeps the pivot glued to
     * a fast-moving target (a bus ride); `open: true` = nothing pulls the camera in (a train filmed from
     * beside its line, where the hero cannot go); `cut: true` = jump there instead of easing; `seek(by)` =
     * take the nearest direction nothing blocks, and call back with the angle it turned; `near` = metres the
     * camera keeps from the hero whatever is in the way (a ride inside its own scenery); `fixed: true` = the player
     * cannot turn it; `hold` = seconds the player's own turn stays after the last touch. In every other shot a drag looks round: the camera circles the hero, or, in an `open` shot
     * without `near` (a carriage, a lift), turns where it stands. The follow camera is untouched: clearShot() hands the
     * view back to it.
     */
    shot(frame) {
      if (!frame && C.frame) endTurn(true);
      C.frame = clampFrame(frame);
      if (!frame) C.idle = 0;
    },
    /** End the scripted shot: the free follow camera takes over again. */
    clearShot() {
      if (C.frame) endTurn(true);
      C.frame = null;
      C.idle = 0;
    },
    /** Shift the subject up by `px` (so a bottom sheet does not cover the hero). */
    setShift(px, sideways) {
      C.shiftTarget = px || 0;
      C.shiftXTarget = sideways || 0;
    },
    resize(w, h, aspect) {
      C.size.w = w;
      C.size.h = h;
      C.cam.aspect = aspect;
      C.cam.updateProjectionMatrix();
      if (C.cam.view && C.cam.view.enabled) C.cam.clearViewOffset();
    },
    /** The heading nearest to `heading` for a hero at `at` that leaves the camera room behind them ({ colliders, occluders, groundY }). */
    openHeading: (heading, at, o) => openYaw({ target: at, dist: C.dist, yaw: heading }, o),
    /** Put the camera behind the hero (new game, teleport), or beside him where a wall leaves no room; `exact` = behind, whatever is there. */
    snapBehind(heading, exact) {
      endTurn(false);
      C.pitch = Math.max(C.pitch, LEVEL);
      C.yaw = heading;
      C.armDist = C.dist;
      C.idle = 0;
      C.snapNext = true;
      C.arrived = !exact;
    },
  };
})((window.KQ = window.KQ || {}));
