/* ============================================================================
 * FILE: flock-sound.js
 * PURPOSE: What the roosters, the geese and the frightened hero sound like (G.FlockSound), all synthesised: a crow,
 *          clucks, a two-part honk, and the hero's soft "aah!".
 * BUSINESS CONTEXT: features/kampung-quest-flock/requirements.md (AC-F12). Nothing sounds under the azan, in wudu or
 *   prayer, muted, paused or in a hidden tab (MountSound.quietReason, the one rule for animals). The hero is always
 *   quieter than the animals.
 * HOW IT WORKS: a voice is a buzzing tone through two or three band filters (the beak or the mouth), which makes it honk
 *   or call instead of beep. Loudness falls with the distance, left and right follow the camera; upstairs in the flat it
 *   is dull and faint. The bird that sounds opens its beak (`call`).
 * DEPENDENCIES: audio.js (bus), mount-sound.js, camera.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const E = { crow: 0, cluck: 0, honk: 0, yelp: 0, refused: 0, last: "", level: 0 };
  /** Loudness of each at 1 m; the hero's is well under theirs. */
  const LOUD = { crow: 0.15, cluck: 0.1, honk: 0.17, yelp: 0.045 };
  /** Metres at which a call is half as loud, and how dull and faint it is upstairs. */
  const HALF = 5;
  const UPSTAIRS = { gain: 0.13, tone: 420 };
  /** Seconds between two calls of the gang: in the chase, waiting, staring or going. */
  const PAUSE = { chase: [0.35, 0.9], wait: [1.6, 4], warn: [2.5, 3.5], leave: [1.2, 2.6] };
  const Y = { next: 0, yelp: 1 };

  /** The way out for one call: loudness, side, and a wall in between when `dull`. */
  function outlet(bus, t, o) {
    const { ctx } = bus;
    const gain = ctx.createGain();
    gain.gain.value = o.level;
    let end = gain;
    if (o.dull) {
      const wall = ctx.createBiquadFilter();
      wall.type = "lowpass";
      wall.frequency.value = UPSTAIRS.tone;
      end.connect(wall);
      end = wall;
    }
    if (ctx.createStereoPanner) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = o.pan;
      end.connect(pan);
      end = pan;
    }
    end.connect(bus.master);
    return gain;
  }

  /**
   * One sounding syllable: path [[s, hz], ...] through the bands [[hz, width, share], ...], `rough` = how much it rasps.
   */
  function syllable(bus, out, t0, o) {
    const { ctx } = bus;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    o.path.forEach(([t, hz], i) =>
      osc.frequency[i ? "linearRampToValueAtTime" : "setValueAtTime"](hz * o.pitch, t0 + t),
    );
    const env = ctx.createGain();
    const end = o.path[o.path.length - 1][0];
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(1, t0 + 0.025);
    env.gain.setValueAtTime(1, t0 + end * 0.7);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + end);
    o.bands.forEach(function ([hz, q, share]) {
      const band = ctx.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.value = hz;
      band.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = share;
      osc.connect(band).connect(g).connect(env);
    });
    if (o.rough) rasp(ctx, osc, o.rough, t0, end);
    env.connect(out);
    osc.start(t0);
    osc.stop(t0 + end + 0.03);
  }

  /** A fast tremble of the pitch. */
  function rasp(ctx, osc, by, t0, end) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 58;
    depth.gain.value = by;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t0);
    lfo.stop(t0 + end);
  }

  const COCK = [[1150, 3, 1], [2300, 4, 0.8], [3400, 5, 0.3]]; // prettier-ignore
  const GOOSE = [[620, 3, 0.7], [1250, 4, 1], [2500, 5, 0.35]]; // prettier-ignore
  const MOUTH = [[780, 5, 1], [1180, 7, 0.7], [2700, 8, 0.2]]; // prettier-ignore

  /** Each call: what it plays from t on; returns how long the beak is open (s). */
  const CALLS = {
    crow(bus, out, t, pitch) {
      const say = (at, path) => syllable(bus, out, t + at, { path, bands: COCK, pitch, rough: 22 });
      say(0, [[0, 420], [0.06, 560], [0.14, 540]]); // prettier-ignore
      say(0.19, [[0, 560], [0.05, 680], [0.13, 640]]); // prettier-ignore
      say(0.36, [[0, 640], [0.07, 800], [0.2, 760]]); // prettier-ignore
      say(0.6, [[0, 700], [0.12, 930], [0.4, 880], [0.85, 520]]); // prettier-ignore
      return 1.45;
    },
    cluck(bus, out, t, pitch) {
      const n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i += 1) {
        const path = [[0, 520 + 30 * i], [0.03, 640], [0.075, 330]]; // prettier-ignore
        syllable(bus, out, t + i * 0.14, { path, bands: COCK, pitch, rough: 0 });
      }
      return n * 0.14;
    },
    honk(bus, out, t, pitch) {
      const say = (at, path) =>
        syllable(bus, out, t + at, { path, bands: GOOSE, pitch, rough: 34 });
      say(0, [[0, 300], [0.04, 400], [0.13, 360]]); // prettier-ignore
      say(0.16, [[0, 420], [0.06, 520], [0.2, 470], [0.27, 330]]); // prettier-ignore
      return 0.44;
    },
    yelp(bus, out, t, pitch) {
      const path = [[0, 430], [0.07, 640], [0.2, 590], [0.34, 400]]; // prettier-ignore
      syllable(bus, out, t, { path, bands: MOUTH, pitch, rough: 9 });
      return 0.3;
    },
  };

  /** Sound one call at a distance and side; returns how long the beak is open, 0 when nothing may sound now or the browser refuses. */
  function call(what, at) {
    if (G.MountSound.quietReason()) {
      E.refused += 1;
      return 0;
    }
    const bus = G.Audio.bus();
    const level = (LOUD[what] * (at.dull ? UPSTAIRS.gain : 1)) / (1 + (at.d / HALF) ** 2);
    let open = 0;
    try {
      const t = bus.ctx.currentTime + 0.01;
      open = CALLS[what](bus, outlet(bus, t, { level, pan: at.pan, dull: at.dull }), t, at.pitch);
    } catch (err) {
      E.refused += 1;
      return 0;
    }
    E[what] += 1;
    Object.assign(E, { last: what, level });
    return open;
  }

  /** How long until the next call. */
  const pause = ([a, b]) => a + (b - a) * Math.random();

  /** The more there are, the more calls: up to 2.4 times as many. */
  const din = (n) => 1 + 1.4 * Math.min(1, Math.max(0, n - 2) / 22);

  /** One bird of the gang calls: a goose honks, a rooster mostly clucks and sometimes crows. */
  function birdCalls(now) {
    const b = now.birds[Math.floor(Math.random() * now.birds.length)];
    const d = Math.hypot(b.x - now.hero.x, b.z - now.hero.z);
    const side = Math.atan2(b.x - now.hero.x, b.z - now.hero.z) - G.Camera.state.yaw;
    const at = now.upstairs
      ? { d: 0, pan: 0, dull: true }
      : { d, pan: -0.7 * Math.sin(side) * Math.min(1, d / 3), dull: false };
    const crows = now.mode === "warn" || Math.random() < 0.28;
    const voice = crows ? "crow" : "cluck";
    at.pitch = (0.72 / b.size) * (0.96 + 0.1 * b.seed);
    b.call = call(b.kind === "goose" ? "honk" : voice, at);
  }

  /**
   * Once a frame. now = { mode, birds, hero: {x, z}, upstairs, panic: the hero is running for dear life, girl }.
   */
  function update(dt, now) {
    if (!now.birds.length || !PAUSE[now.mode]) return;
    Y.next -= dt;
    Y.yelp -= dt;
    if (Y.next <= 0) {
      Y.next = (pause(PAUSE[now.mode]) * (now.upstairs ? 1.6 : 1)) / din(now.birds.length);
      birdCalls(now);
    }
    if (now.panic && Y.yelp <= 0) {
      Y.yelp = 1.5 + 2 * Math.random();
      call("yelp", {
        d: 0,
        pan: 0,
        dull: false,
        pitch: (now.girl ? 1.25 : 1.05) + 0.15 * Math.random(),
      });
    }
  }

  G.FlockSound = { LOUD, update, debug: () => Object.assign({}, E) };
})((window.KQ = window.KQ || {}));
