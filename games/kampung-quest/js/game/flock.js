/* ============================================================================
 * FILE: flock.js
 * PURPOSE: The roosters and geese that chase the hero to the prayer of the moment (G.Flock): reads the game, lets the two
 *          pure modules decide when they come and where each one runs, draws them, makes the hero hysterical and tells the
 *          player what to do.
 * BUSINESS CONTEXT: features/kampung-quest-flock/requirements.md. A playful nudge: nobody is held, hurt or fined, and a
 *   missed prayer never brings them (docs/DECISIONS.md, 2027-01-02).
 * HOW IT WORKS: fetched by flock-start.js when a prayer falls due, which then calls update(dt) after the street's life,
 *   also while the hero is at home (they wait downstairs). `P.panic` switches the hero to the panic poses.
 * DEPENDENCIES: KQ.Sim.Flock / FlockMove, KQ.Figures.Flock / FlockPose, prayer-places.js, prayer-flow.js, flock-sound.js,
 *   collide.js, life-chip.js, expressions.js. HOW TO TEST: tests/kampung-quest-flock.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  const Move = () => KQ.Sim.FlockMove;
  /** How big they are (m, to the top of the comb or head), one after the other; up to twelve of each kind come. */
  const SIZES = {
    rooster: [0.78, 0.66, 0.86, 0.72, 0.6, 0.82, 0.7, 0.9, 0.64, 0.76, 0.68, 0.84],
    goose: [0.86, 0.74, 0.64, 0.8, 0.9, 0.7, 0.84, 0.6, 0.78, 0.94, 0.68, 0.82],
  };
  /** The gang in the order they come: by turns a rooster and a goose, each with its size. */
  const GANG = SIZES.rooster.flatMap((size, i) => [
    ["rooster", size],
    ["goose", SIZES.goose[i]],
  ]);
  /** How many with less motion. */
  const FEW = 5;
  /** The hero panics with one nearer than this (m) and calms down when all are further off. */
  const SCARED = 6.5;
  const CALM = 9;
  /** Walls and people are gathered round the hero this often (s) and this far (m). */
  const GATHER = 0.25;
  const AROUND = 46;
  /** How far the staring rooster stands (m), and a lost one waits (s) before it is set down anew. */
  const STARE = [12, 9, 15, 7];
  const AGAIN = 1.2;

  const K = {
    st: null,
    W: null,
    kit: null,
    walls: [],
    people: [],
    gatherT: 0,
    againT: 0,
    last: null,
    v: 0,
    panic: false,
    sheltered: null,
    told: "",
    more: 0,
  };

  /** Start from nothing. */
  function reset() {
    Object.assign(K, {
      st: KQ.Sim.Flock.create(),
      W: Move().create(),
      last: null,
      v: 0,
      panic: false,
      told: "",
      more: 0,
    });
  }

  /** Is the hero at the wheel or in the saddle? */
  const mounted = () => G.Vehicles.mounted() || G.Mounts.riding();

  /** A scene has the hero (a counter, a slide, the train): they keep off. Also down in the station. */
  function heldByScene(s) {
    if (mounted()) return false;
    const p = s.player.pos;
    return s.player.locked || Math.abs(s.player.base - s.world.heightAt(p.x, p.z)) > 1.5;
  }

  /** The prayer that brings them: the one whose time is running, in Singapore. */
  function current(s) {
    return KQ.region === "haramain" ? null : s.sim.prayer.current();
  }

  /** The largest gang. */
  const most = () => (G.Settings.reduced() ? FEW : GANG.length);

  /** What the watch must know (sim/flock.js). */
  function moment(s, due, home) {
    return {
      due: due && due.key,
      half: Boolean(due) && due.share >= 0.5,
      azan: G.PrayerFlow.azanLive() || G.Audio.azanActive(),
      ready: KQ.Figures.Flock.ready(),
      safe: home && home.id,
      held: G.UI.modalOpen() || G.PrayerFlow.screenOpen(),
      most: most(),
    };
  }

  /** Gather the walls and the people near (the whole town is far too long a list for every bird in every frame). */
  function gather(s, dt, mid) {
    K.gatherT -= dt;
    if (K.gatherT > 0) return;
    K.gatherT = GATHER;
    const near = (x, z) => Math.abs(x - mid.x) < AROUND && Math.abs(z - mid.z) < AROUND;
    K.walls = s.world.colliders.filter(
      (c) =>
        c.maxX > mid.x - AROUND &&
        c.minX < mid.x + AROUND &&
        c.maxZ > mid.z - AROUND &&
        c.minZ < mid.z + AROUND,
    );
    const crowd = s.crowd ? s.crowd.members.filter((m) => m.show > 0.3) : [];
    K.people = s.npcs.agents
      .filter((a) => !a.hidden)
      .concat(crowd)
      .filter((p) => near(p.x, p.z));
  }

  /** Is the straight line a-b free for a bird? */
  function clear(a, b) {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.4));
    const r = 0.2;
    const [x0, x1] = [Math.min(a.x, b.x) - r, Math.max(a.x, b.x) + r];
    const [z0, z1] = [Math.min(a.z, b.z) - r, Math.max(a.z, b.z) + r];
    const on = K.walls.filter((c) => c.minX < x1 && c.maxX > x0 && c.minZ < z1 && c.maxZ > z0);
    for (let i = 1; on.length && i < n; i += 1) {
      const [x, z] = [a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n];
      if (G.Collide.blockedAt(on, x, z, r)) return false;
    }
    return true;
  }

  /** Is there room for a bird, on ground level with the hero's, and not on a mosque's ground? */
  function free(x, z) {
    const s = S();
    if (G.PrayerPlaces.mosqueAt({ x, z }, 0.4)) return false;
    if (Math.abs(s.world.heightAt(x, z) - s.player.base) > 0.7) return false;
    return !G.Collide.blockedAt(K.walls, x, z, 0.4);
  }

  /** How fast the hero really goes, on foot or at the wheel; a jump to another place counts as standing. */
  function pace(s, dt) {
    const p = s.player.pos;
    const d = K.last ? Math.hypot(p.x - K.last.x, p.z - K.last.z) : 0;
    const leap = d > 4;
    if (leap) K.W.trail = [];
    K.last = { x: p.x, z: p.z };
    const v = leap || dt <= 0 ? 0 : d / dt;
    K.v += (v - K.v) * Math.min(1, dt * 8);
    return { x: p.x, z: p.z, h: s.player.heading, v: K.v };
  }

  /** What each bird must know (sim/flock-move.js). */
  function scene(s, dt, home) {
    return {
      mode: K.st.mode,
      hero: pace(s, dt),
      hold: heldByScene(s),
      hidden: G.Home.state.inside,
      calm: G.Settings.reduced(),
      gate: home && home.gate,
      zones: G.PrayerPlaces.mosques().map((m) => m.box),
      people: K.people,
      clear,
      solid: (pos, r) => G.Collide.settle(K.walls, pos, r),
    };
  }

  /** The place the first rooster stares from: in the picture, some way off. */
  function lookout(now) {
    const ahead = G.Camera.state.yaw;
    for (const r of STARE)
      for (const turn of [0.25, -0.25, 0, 0.5, -0.5, 0.9, -0.9]) {
        const at = {
          x: now.hero.x + Math.sin(ahead + turn) * r,
          z: now.hero.z + Math.cos(ahead + turn) * r,
        };
        if (free(at.x, at.z) && clear(at, now.hero))
          return Object.assign(at, { h: ahead + turn + Math.PI });
      }
    return Move().entrance(K.W, 0, 1, now, free);
  }

  /** Where number i of the gang comes from now. */
  function comesFrom(i, now) {
    if (now.mode === "wait" && now.gate) {
      const { x, z, h } = now.gate;
      const [s, c] = [Math.sin(h), Math.cos(h)];
      const [out, along] = [2 + (i % 8) * 0.5, (Math.floor(i / 8) - 1) * 0.9]; // three files before it
      return { x: x + s * out + c * along, z: z + c * out - s * along, h: h + Math.PI };
    }
    if (now.mode === "warn") return lookout(now);
    return Move().entrance(K.W, i, most(), now, free);
  }

  /** Bring the gang up to its number; whoever lost the hero is set down near him again, one at a time. */
  function gangUp(now, dt) {
    const { birds } = K.W;
    K.againT -= dt;
    if (birds.length > most()) birds.length = most(); // "less motion" was chosen in the middle of it
    if (now.hold && now.mode === "chase") return;
    if (now.mode !== "leave" && birds.length < K.st.count && K.againT <= 0) {
      const i = GANG.findIndex((g, k) => !birds.some((b) => b.id === k));
      const at = comesFrom(i, now);
      if (at) birds.push(Move().bird(i, GANG[i][0], GANG[i][1], at, (0.3 + i * 0.618) % 1));
      K.againT = at ? 0.15 : AGAIN;
    }
    const lost = K.againT <= 0 && birds.find((b) => b.lost);
    if (!lost) return;
    const at = comesFrom(lost.id, now);
    if (at) Object.assign(lost, at, { fit: null, v: 0, turn: 0, blind: 0, y: undefined });
    K.againT = AGAIN;
  }

  /** The birds' feet on the ground, their bodies one frame on; one that waits pecks now and then. */
  function bodies(s, dt) {
    K.W.birds.forEach(function (b) {
      const y = s.world.heightAt(b.x, b.z);
      b.y = b.y === undefined ? y : b.y + (y - b.y) * Math.min(1, dt * 14);
      if (K.st.mode !== "chase" && Math.random() < dt * 0.12) b.peck = 0.9;
      KQ.Figures.FlockPose.animate(b, dt);
    });
  }

  /** Is the hero beside himself? Only on foot, in the chase, with one of them near. */
  function frighten(s, now) {
    const near = K.W.birds.reduce(
      (m, b) => Math.min(m, Math.hypot(b.x - now.hero.x, b.z - now.hero.z)),
      Infinity,
    );
    K.near = near;
    K.panic = now.mode === "chase" && !now.hold && !mounted() && near < (K.panic ? CALM : SCARED);
    s.player.panic = K.panic && !G.Settings.reduced(); // with less motion only the face shows it
    s.root.classList.toggle("kq-chased", now.mode === "chase");
    if (K.panic) G.Expr.flash("surprised", 0.25);
  }

  /** The line on the screen for this moment ("" = none). */
  function line(mode, name, home) {
    if (!name || G.PrayerFlow.screenOpen()) return ""; // praying already
    if (mode === "warn") return "Somebody is staring at you... " + name + " is waiting!";
    if (mode === "chase")
      return "You haven't prayed " + name + " yet! Go to the mosque or go home to pray.";
    if (mode !== "wait" || !home) return "";
    if (home.id === "home" && !G.Home.state.inside)
      return /^up/.test(G.HomeSeq.name() || "") ? "Quick, into the lift!" : "";
    if (home.id === "home")
      return "Safe at home. They wait at the lift! Pray " + name + " and they will go.";
    return "Safe at the mosque. Pray " + name + " and they will go.";
  }

  /** The places that line speaks of, as pictures. */
  function picturesOf(mode, home) {
    if (mode === "chase") return ["mosque", "home"];
    return [home && home.id === "home" ? "home" : "mosque"];
  }

  /** Say it in the chip, and lead the way with the footprints when a chase begins. */
  function tell(due, home, went) {
    const text = line(K.st.mode, due && KQ.Sim.Prayer.DISPLAY[due.name], home);
    if (text !== K.told) {
      K.told = text;
      if (text) G.LifeChip.set("flock", text, picturesOf(K.st.mode, home));
      else G.LifeChip.clear("flock");
    }
    if (went === "chase") G.PrayerFlow.lead();
    if (went !== "leave") return;
    G.PrayerFlow.unlead();
    G.UI.toast("Off they go! The roosters and geese wander home.", "good", 3600);
  }

  /** Draw them (not while the hero is in the flat: the street is not in the picture). */
  function draw(s) {
    const F = KQ.Figures;
    if (!F.Flock.ready()) return;
    const birds = G.Home.state.inside ? [] : K.W.birds;
    if (!K.kit && !birds.length) return;
    if (!K.kit) K.kit = F.Flock.create(s.scene, GANG.length, F.humanEnv);
    K.kit.mat.envMapIntensity = 0.25 * (1 - 0.6 * s.world.night());
    F.Flock.draw(K.kit, birds, { shadows: s.quality !== "low", fine: s.quality === "high" });
  }

  /** One step of the game for the flock. */
  function update(dt) {
    const s = S();
    if (!K.st) reset();
    const due = current(s);
    if (!due && K.st.mode === "off" && !K.W.birds.length) return;
    const home = G.PrayerPlaces.shelter();
    K.sheltered = home && home.id;
    if (K.st.mode === "chase") K.st.count = Math.min(most(), Math.max(K.st.count, K.more));
    const went = KQ.Sim.Flock.step(K.st, dt, moment(s, due, home));
    if (K.st.mode === "off" && !K.W.birds.length) {
      K.last = null; // nobody is here: no more work
      s.root.classList.remove("kq-chased");
      return tell(due, home, went);
    }
    const now = scene(s, dt, home);
    gather(s, dt, now.hidden && now.gate ? now.gate : now.hero);
    gangUp(now, dt);
    Move().step(K.W, dt, now);
    if (K.st.mode === "off") K.W.birds = [];
    bodies(s, dt);
    frighten(s, now);
    tell(due, home, went);
    sound(dt, now);
    draw(s);
  }

  /** Their voices; none while a menu is open. */
  function sound(dt, now) {
    if (G.UI.modalOpen()) return;
    const girl = G.Hero.isGirl();
    G.FlockSound.update(dt, {
      mode: now.mode,
      birds: K.W.birds,
      hero: now.hero,
      upstairs: now.hidden,
      panic: K.panic,
      girl,
    });
  }

  /** What a test can see. */
  function debug() {
    const st = K.st || {};
    const round = (v) => Number(v.toFixed(2));
    return {
      mode: st.mode || "off",
      had: round(st.had || 0),
      count: st.count || 0,
      panic: K.panic,
      near: Number.isFinite(K.near) ? round(K.near) : null,
      sheltered: K.sheltered,
      birds: K.W
        ? K.W.birds.map((b) => ({
            id: b.id,
            kind: b.kind,
            x: round(b.x),
            y: round(b.y || 0),
            z: round(b.z),
            v: round(b.v),
            h: round(b.h),
            lost: b.lost,
            up: round(b.up || 0),
            fit: b.fit ? b.fit.name : "",
          }))
        : [],
      drawn: K.kit
        ? Object.values(K.kit.meshes).reduce((n, m) => n + (m.visible ? m.count : 0), 0)
        : 0,
      sound: G.FlockSound.debug(),
    };
  }

  /** For tests and pictures: the time they give the player is up; with `many`, that many come at once. */
  function hurry(many) {
    if (!K.st) reset();
    K.more = many || 0;
    K.st.had = KQ.Sim.Flock.AFTER;
  }

  G.Flock = { update, debug, hurry };
})((window.KQ = window.KQ || {}));
