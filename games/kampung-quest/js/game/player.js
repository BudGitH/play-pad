/* ============================================================================
 * FILE: player.js
 * PURPOSE: The hero: toy figure, walk / run controller with collision sliding, ground height,
 *          animator blending by speed, footstep timing, outfit (barber) and a "lock" so the
 *          prayer and service flows can place the hero and force a pose.
 * BUSINESS CONTEXT: AC-2 (movement + colliders), AC-4 (hero meets business rule 4), AC-8 (the
 *   hero takes each posture), AC-10 (barber changes the hair piece; tired / hungry only slows).
 * DEPENDENCIES: THREE, KQ.Figures, util.js, collide.js, audio.js (footsteps, optional).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const WALK = 2.3;
  const RUN = 5.8;
  /** The speed at which the running steps cover the ground they show (m/s). */
  const RUN_STEP = 4.6;
  /** Body radius for wall tests: the toy is ~0.24 m from its centre to its elbows, plus a visible gap. */
  const RADIUS = 0.33;
  /** The longest move tested against walls at once (a run step on a slow frame is split). */
  const MAX_MOVE = 0.2;
  const STEP_LEN = 0.62;
  /** How fast the velocity follows the stick (per second): on the ground, and in the air where letting go
   *  of the stick carries the hero on a little (a running jump keeps its momentum, it does not stall). */
  const GROUND_FOLLOW = 14;
  const GROUND_STOP = 18;
  const AIR_FOLLOW = 10;
  const AIR_STOP = 2.5;

  /** Head-piece specs for the barber's outfit options (default = the hero's own blue cap). */
  const HEAD_STYLES = {
    songkok: { type: "songkok", colour: "#1c1c22", hair: "#3a2416" },
    cap: { type: "cap", colour: "#f2b134", peak: "#d99a1f", badge: "#1d4fc6", hair: "#3a2416" },
    crew: { type: "hair_short", colour: "#2a1c14" },
    curly: { type: "hair_quiff", colour: "#3a2416" },
    side_part: { type: "hair_short", colour: "#6b4423" },
    buzz: { type: "hair_short", colour: "#7a6048" },
  };

  /** The head that belongs to the clothes: the hero's own cap in the default look, else the tailor's. */
  function clothesHead(wardrobe) {
    const W = KQ.Sim.Wardrobe;
    return !wardrobe || W.isDefault(wardrobe) ? KQ.Figures.CAST.hero.head : W.headFor(wardrobe);
  }

  /**
   * The head spec for an outfit {hair, hat}. classic + no hat is the head that goes with the
   * clothes (the hero's blue cap in the default look, a songkok with a baju Melayu ...).
   */
  function headSpecFor(outfit, wardrobe) {
    if (outfit.hat !== "none") return HEAD_STYLES[outfit.hat];
    if (outfit.hair === "classic") return clothesHead(wardrobe);
    return HEAD_STYLES[outfit.hair] || clothesHead(wardrobe);
  }

  /** The boy's head: what the tailor chose (a hat or a haircut), else the barber's / the clothes' head. */
  function boyHead(outfit, wardrobe) {
    const W = KQ.Sim.Wardrobe;
    return W.headIsOwn(wardrobe) ? headSpecFor(outfit, wardrobe) : W.headFor(wardrobe);
  }

  /** The wardrobe choice now (the saved one on the live sim, else the hero's own look). */
  function currentWardrobe() {
    const sim = G.S && G.S.sim;
    return (sim && sim.wardrobe) || KQ.Sim.Wardrobe.DEFAULT;
  }

  /** Who the hero is now: { gender, style, scarf } (the saved choice, else a boy). */
  function currentHero() {
    const sim = G.S && G.S.sim;
    return (sim && sim.hero) || KQ.Sim.Hero.DEFAULT;
  }

  /**
   * The ritual look now: in ihram or not, `bare` = the right shoulder uncovered (idtiba, in the tawaf only),
   * and the haircut after tahallul ("none", "trim", "shave").
   */
  function ritualLook() {
    const u = G.S && G.S.sim && G.S.sim.umrah;
    if (!u) return { ihram: false, bare: false, cut: "none" };
    return { ihram: u.ihram, bare: Boolean(G.RitualFlow) && G.RitualFlow.inTawaf(), cut: u.cut };
  }

  /**
   * Build the hero: the toy figure added to the scene, its animator and the movement state.
   * @param scene the THREE scene.
   * @returns the player object P that the other functions here take.
   */
  function create(scene) {
    const choice = G.Hero.choice(); // Dani and the block hero have bodies of their own: the boy's would be made for nothing
    const dani = choice === "block" || KQ.Sim.Hero.isHumanoid(choice);
    const hero = KQ.Figures.CAST.hero;
    const group = KQ.Figures.build(dani ? Object.assign({}, hero, { undressed: true }) : hero);
    group.name = "hero";
    scene.add(group);
    KQ.Figures.mergeRig(group); // one draw call, not 14 (and one in the shadow pass): AC-14 budget
    const rig = group.userData.rig;
    const P = {
      group,
      rig,
      anim: KQ.Figures.Animator(rig),
      pos: new THREE.Vector3(),
      heading: 0,
      speed: 0,
      vx: 0,
      vz: 0,
      locked: false,
      forcedPose: null,
      stepAcc: 0,
      moving: false,
      jump: KQ.Sim.Jump.create(),
      base: 0,
    };
    return P;
  }

  /**
   * Put the barber's hair / hat and the tailor's clothes on the hero (from the save, or a preview).
   * In ihram the hero wears the two white cloths and sandals and no cap, on the hero's own bare
   * arms (so the tailor's clothes come off for it and go back on after); after tahallul the haircut
   * shows (shorter hair). `look` is { ihram, cut } and `wardrobe` { wear, tone }; by default both
   * are read from the live game.
   */
  function applyOutfit(P, outfit, look, wardrobe, hero) {
    const l = look || ritualLook();
    const w = wardrobe || currentWardrobe();
    const h = hero || currentHero();
    P.gender = KQ.Sim.Hero.GENDERS.indexOf(h.gender) !== -1 ? h.gender : "boy";
    if (P.gender === "block") {
      KQ.Figures.wearBlock(P.rig, l.ihram); // a solid toy: no clothes, hair or hats (block-body.js)
      return KQ.Figures.refreshRig(P.rig);
    }
    if (P.gender === "girl") return dressGirl(P, l, w, h);
    if (KQ.Sim.Hero.isHumanoid(P.gender)) return dressHumanoid(P, l, w, outfit);
    KQ.Figures.restoreToy(P.rig); // coming back from Dani (a no-op for the toy hero)
    const W = KQ.Sim.Wardrobe;
    KQ.Figures.dressHero(P.rig, l.ihram || W.isDefault(w) ? null : W.specFor(w));
    KQ.Figures.setIhram(P.rig, l.ihram, l.bare);
    const spec = l.ihram
      ? KQ.Figures.IHRAM_HEAD[l.cut === "none" ? "none" : l.cut]
      : KQ.Figures.cutHead(boyHead(outfit, w), l.cut);
    KQ.Figures.setHeadPiece(P.rig, spec);
    KQ.Figures.refreshRig(P.rig);
  }

  /**
   * The girl hero (AC-P9 / P10): her face and clothes on the hero's rig, and her hair or hijab. In
   * ihram she wears plain white modest clothes and a white hijab (never the men's two cloths), the
   * face and hands uncovered; her chosen look comes back after. The tahallul snip does not change
   * the picture (her hair is under the hijab or only a fingertip shorter).
   */
  function dressGirl(P, l, w, h) {
    const H = KQ.Sim.Hero;
    const F = KQ.Figures;
    F.setIhram(P.rig, false);
    F.dressHero(P.rig, l.ihram ? H.ihramSpec() : H.GIRL.specFor(w), F.HERO_GIRL);
    F.setHeadPiece(P.rig, l.ihram ? H.ihramHead() : H.headFor(h, w));
    F.refreshRig(P.rig);
  }

  /**
   * Dani: his own body on the hero's rig. The default look is his own vest and hair; a tailor outfit
   * dresses the same body; ihram is the two cloths on it, and tahallul shows the buzz or the shave.
   */
  function dressHumanoid(P, l, w, outfit) {
    const F = KQ.Figures;
    const W = KQ.Sim.Hero.wardrobeFor(P.gender);
    const base = F.HUMAN_HEROES[P.gender];
    const own = !l.ihram && W.isDefault(w);
    F.dressHuman(P.rig, base, l.ihram ? { bare: true } : own ? null : W.specFor(w));
    F.wearDani(P.rig, own ? null : P.rig.faceSpec);
    F.setIhram(P.rig, l.ihram);
    const worn = humanHeadFor(base, outfit, w, own);
    const bare = l.ihram || (l.cut !== "none" && !F.Hats.is(worn.type));
    const head = bare ? humanCut(base, l) : F.cutHead(worn, l.cut);
    F.setHeadPiece(P.rig, head);
    F.refreshRig(P.rig);
  }

  /** The humanoid head for the ihram look and after tahallul (his own hair, a buzz, or a shave). */
  function humanCut(base, l) {
    if (l.cut === "shave") return { type: "human_bald", colour: base.skin };
    if (l.cut === "trim") return { type: "human_buzz", colour: "#2a211c" };
    return base.head;
  }

  /** The humanoid head for an outfit: his own hair in his own look, else the barber's / tailor's. */
  function humanHeadFor(base, outfit, w, own) {
    const barber = outfit.hat !== "none" || outfit.hair !== "classic";
    const W = KQ.Sim.Hero.DANI;
    if (barber && W.headIsOwn(w)) return KQ.Figures.humanHead(headSpecFor(outfit, w), base);
    return own && W.headIsOwn(w) ? base.head : KQ.Figures.humanHead(W.headFor(w), base);
  }

  /** Put the hero on the ground at x,z, stop all motion and optionally set the heading. */
  function place(P, x, z, heading, heightAt) {
    P.pos.set(x, heightAt(x, z), z);
    P.base = P.pos.y;
    KQ.Sim.Jump.reset(P.jump);
    P.vx = P.vz = P.speed = 0;
    if (heading !== undefined) P.heading = heading;
    sync(P);
  }

  /** Copy the hero's position and heading onto the 3D group. */
  function sync(P) {
    P.group.position.copy(P.pos);
    P.group.rotation.y = P.heading;
  }

  /** World-space desired velocity from the camera-relative stick (x right, y forward). */
  function desiredVelocity(move, yaw, speed) {
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    return {
      x: (fx * move.y - fz * move.x) * speed,
      z: (fz * move.y + fx * move.x) * speed,
    };
  }

  /**
   * Choose and blend the animation from the forced pose or speed (idle, walk, run), scaling the
   * rate to the speed.
   */
  function animate(P, dt, move) {
    const as = (name) => (P.panic ? KQ.Figures.PANIC[name] : name); // the roosters are after the hero (flock.js)
    if (P.forcedPose) {
      P.anim.play(P.forcedPose, 0.35);
      P.anim.setRate(1);
    } else if (!P.jump.grounded) {
      P.anim.play("jump", 0.08);
      P.anim.setRate(1);
    } else if (P.speed < 0.15) {
      P.anim.play(as("idle"), 0.2);
      P.anim.setRate(1);
    } else if (move.run && P.speed > 3.2) {
      P.anim.play(as("run"), 0.15);
      P.anim.setRate(U.clamp(P.speed / RUN_STEP, 0.6, 1.3));
    } else {
      P.anim.play(as("walk"), 0.15);
      P.anim.setRate(U.clamp(P.speed / WALK, 0.5, 1.4));
    }
    P.anim.update(dt);
  }

  /**
   * Play a footstep each time the hero has walked another step length (a faster sound when
   * running).
   */
  function footsteps(P, dist, audio) {
    P.stepAcc += dist;
    if (P.stepAcc < STEP_LEN) return;
    P.stepAcc -= STEP_LEN;
    if (audio) audio.footstep(P.speed > 3.2);
  }

  /**
   * Walk the hero by (dx, dz), split into short legs so a fast step cannot jump over a thin wall,
   * sliding along whatever is in the way.
   */
  function moveSliding(P, dx, dz, colliders) {
    const legs = Math.max(1, Math.ceil(Math.hypot(dx, dz) / MAX_MOVE));
    for (let i = 0; i < legs; i += 1) {
      P.pos.x += dx / legs;
      P.pos.z += dz / legs;
      G.Collide.settle(colliders, P.pos, RADIUS);
    }
  }

  /** Seconds of pushing without getting anywhere before the hero is checked for a closed pocket. */
  const STUCK_AFTER = 3;
  /** The hero has "got somewhere" once this far (m) from where the push began. */
  const STUCK_RANGE = 1.0;

  /**
   * Safety net, never the plan: a hero who keeps pushing the stick for 3 s inside one metre, and who is
   * shut in a closed pocket (every gap narrower than the body), is lifted to the nearest roomy spot.
   * Leaning on a wall in a big space does nothing. Returns true when the hero was moved.
   */
  function unstick(P, dt, move, colliders) {
    const st = P.stuck || (P.stuck = { t: 0, x: P.pos.x, z: P.pos.z });
    if (move.mag < 0.3 || U.dist(st.x, st.z, P.pos.x, P.pos.z) > STUCK_RANGE) {
      st.t = 0;
      st.x = P.pos.x;
      st.z = P.pos.z;
      return false;
    }
    st.t += dt;
    if (st.t < STUCK_AFTER) return false;
    st.t = 0;
    if (!G.Collide.trapped(colliders, P.pos.x, P.pos.z, RADIUS)) return false;
    const out = G.Collide.escape(colliders, P.pos.x, P.pos.z, RADIUS);
    P.pos.x = out.x;
    P.pos.z = out.z;
    st.x = out.x;
    st.z = out.z;
    P.unstuck = (P.unstuck || 0) + 1;
    return true;
  }

  /** The damping rate for the horizontal velocity: grounded or airborne, steering or letting go. */
  function followRate(P, steering) {
    if (P.jump.grounded) return steering ? GROUND_FOLLOW : GROUND_STOP;
    return steering ? AIR_FOLLOW : AIR_STOP;
  }

  /** Height: follow the terrain, add the jump arc, and thud on landing. */
  function vertical(P, dt, env) {
    // MRT: on an escalator lane (a ramp) or on the platform deck the surface is not the terrain (escalator-ride.js)
    const lift = G.EscalatorRide ? G.EscalatorRide.ground(P) : null;
    P.base = U.damp(P.base, lift !== null ? lift : env.heightAt(P.pos.x, P.pos.z), 18, dt);
    const landed = KQ.Sim.Jump.step(P.jump, dt);
    if (landed && env.audio) env.audio.play("land");
    P.pos.y = P.base + P.jump.h;
  }

  /**
   * Jump if standing on the ground (never in the air: no double jump, never while a flow holds
   * the hero). Returns true when the hero left the ground.
   */
  function jump(P, audio) {
    if (P.locked || !KQ.Sim.Jump.press(P.jump)) return false;
    if (audio) audio.play("jump");
    G.Expr.flash("surprised", 0.9);
    return true;
  }

  /**
   * Move the hero one frame.
   * @param {object} P player
   * @param {number} dt seconds
   * @param {{x:number,y:number,run:boolean,mag:number}} move camera-relative stick
   * @param {{yaw:number, speedFactor:number, colliders:object[], heightAt:Function, audio:object}} env
   */
  function update(P, dt, move, env) {
    if (P.locked) {
      P.speed = 0;
      KQ.Sim.Jump.reset(P.jump);
      if (G.Sit) G.Sit.step(P, dt); // an eased walk-to-seat / sit / stand-up moves the held hero
      sync(P); // the pose fitters (hands to a plate or a wheel) read the figure's world matrix
      animate(P, dt, move);
      sync(P);
      return;
    }
    const top = (move.run ? RUN : WALK) * env.speedFactor;
    const want = desiredVelocity(move, env.yaw, top * move.mag);
    const k = followRate(P, move.mag > 0);
    P.vx = U.damp(P.vx, want.x, k, dt);
    P.vz = U.damp(P.vz, want.z, k, dt);
    const before = { x: P.pos.x, z: P.pos.z };
    moveSliding(P, P.vx * dt, P.vz * dt, env.colliders);
    const moved = U.dist(before.x, before.z, P.pos.x, P.pos.z);
    P.speed = dt > 0 ? moved / dt : 0;
    if (P.speed > 0.3) {
      const face = Math.atan2(P.pos.x - before.x, P.pos.z - before.z);
      P.heading = U.dampAngle(P.heading, face, 12, dt);
    }
    if (G.EscalatorRide) G.EscalatorRide.carry(P, dt, env.colliders); // a moving escalator carries the hero (after the speed above)
    vertical(P, dt, env);
    unstick(P, dt, move, env.colliders);
    P.moving = P.speed > 0.3;
    if (P.jump.grounded) footsteps(P, moved, env.audio);
    animate(P, dt, move);
    sync(P);
  }

  /**
   * Hold the hero at a spot with a forced pose (null pose = idle). Returns a ticket for `release`:
   * a timed lock (a wave, an ice cream) releases with its ticket, so it never frees a hold that
   * a prayer or a rite took in the meantime.
   */
  function lock(P, spot, pose) {
    P.lockId = (P.lockId || 0) + 1;
    P.locked = true;
    P.forcedPose = pose || null;
    if (spot) {
      P.pos.set(spot.x, spot.y, spot.z);
      P.base = spot.y;
      P.heading = spot.heading;
    }
    KQ.Sim.Jump.reset(P.jump);
    P.vx = P.vz = 0;
    sync(P);
    return P.lockId;
  }

  /**
   * Give control back to the player after a lock (clears the forced pose). With a ticket from
   * `lock`, only if that lock is still the latest one (a later lock keeps the hero held).
   */
  function release(P, ticket) {
    if (ticket !== undefined && ticket !== P.lockId) return;
    P.locked = false;
    P.forcedPose = null;
  }

  /**
   * A short timed hold (a wave, a happy pose, a bite of dates): lock the hero with `pose` and release
   * after `seconds` game seconds, but only that same hold (the ticket), so it never frees a prayer,
   * rite or ride that took the hero meanwhile. Does nothing when the hero is already held.
   * Returns true when the hold started.
   */
  function lockFor(P, seconds, pose) {
    if (P.locked) return false;
    const ticket = lock(P, null, pose);
    KQ.Game.S.after(seconds, () => release(P, ticket));
    return true;
  }

  G.Player = {
    ritualLook,
    create,
    update,
    jump,
    place,
    lock,
    lockFor,
    release,
    applyOutfit,
    headSpecFor,
    currentHero,
    sync,
    RADIUS,
    WALK,
    RUN,
    HEAD_STYLES,
  };
})((window.KQ = window.KQ || {}));
