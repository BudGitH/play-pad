/* ============================================================================
 * FILE: audio.js
 * PURPOSE: All sound for Kampung Quest: soft synthesised UI / footstep / splash sounds
 *          (Web Audio), the licensed azan recording (an <audio> element, so it also works from
 *          file://) and a synth bell fallback when the recording cannot load. The atmosphere
 *          (birds, traffic, crickets ...) lives in ambience.js and plays through bus() / ambient().
 * BUSINESS CONTEXT: AC-7 (the azan plays once, only when the tab is visible and unmuted; captions
 *   otherwise), AC-16 (a hidden tab or the pause dialog silences everything), business rule 1
 *   (NO music during the azan; there is no music at all).
 * LIFECYCLE RULES (docs/LEARNINGS.md, 2026-11-21 audio rows): the gate lives where the sound is
 *   made (voice()), setMuted never restarts anything while paused or hidden, and debug() counts
 *   every trigger so a probe can assert the lifecycle, not just the trigger.
 * DEPENDENCIES: util.js. AudioContext is created on the first user gesture (unlock()).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const A = {
    ctx: null,
    master: null,
    muted: false,
    paused: false,
    hidden: false,
    played: 0,
    refused: 0,
    ambient: 0,
    vehicle: 0,
    surface: "paving",
    foot: false,
    lastStep: -1,
  };
  const azan = { el: null, active: false, ended: false, failed: false, fallback: false };
  let noiseBuf = null;

  /** Can any sound play right now? Needs a context, and not muted, paused or in a hidden tab. */
  function canSound() {
    return Boolean(A.ctx) && !A.muted && !A.paused && !A.hidden && A.ctx.state !== "closed";
  }

  /** Create / resume the audio context. Call from a user gesture (Start). */
  function unlock() {
    if (!A.ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      try {
        A.ctx = new Ctor();
      } catch (err) {
        return false;
      }
      A.master = A.ctx.createGain();
      A.master.gain.value = 0.55;
      const comp = A.ctx.createDynamicsCompressor();
      A.master.connect(comp);
      comp.connect(A.ctx.destination);
    }
    if (A.ctx.state === "suspended" && !A.muted && !A.paused && !A.hidden) A.ctx.resume();
    return true;
  }

  /** The one gate every synthesised sound goes through. */
  function voice(make) {
    if (!canSound()) {
      A.refused += 1;
      return false;
    }
    try {
      make(A.ctx, A.ctx.currentTime);
      A.played += 1;
      return true;
    } catch (err) {
      return false;
    }
  }

  /**
   * The ambience's gate: like voice(), but counted apart (`ambient`) so the atmosphere never
   * disguises a lifecycle bug in the UI sounds. Returns whether it was scheduled.
   */
  function ambient(make) {
    if (!canSound()) return false;
    try {
      make(A.ctx, A.ctx.currentTime);
      A.ambient += 1;
      return true;
    } catch (err) {
      return false;
    }
  }

  /**
   * The vehicles' gate (vehicle-sound.js): like ambient(), counted apart (`vehicle`) so engine, door and horn
   * sounds never disguise a lifecycle bug in the UI sounds. Returns whether it was scheduled.
   */
  function vehicle(make) {
    if (!canSound()) return false;
    try {
      make(A.ctx, A.ctx.currentTime);
      A.vehicle += 1;
      return true;
    } catch (err) {
      return false;
    }
  }

  /** The shared output for ambience.js: the context and master gain, plus whether sound is allowed now. */
  function bus() {
    return A.ctx && A.master ? { ctx: A.ctx, master: A.master, ok: canSound() } : null;
  }

  /**
   * Schedule one synth tone (an oscillator with a quick attack and exponential fade) at time t on
   * the master gain.
   */
  function tone(ctx, t, o) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type || "sine";
    osc.frequency.setValueAtTime(o.f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + o.d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.g, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.d);
    osc.connect(g);
    g.connect(A.master);
    osc.start(t);
    osc.stop(t + o.d + 0.05);
  }

  /**
   * Schedule a burst of filtered white noise (splashes, footsteps) at time t, reusing one shared
   * noise buffer.
   */
  function noise(ctx, t, o) {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filt = ctx.createBiquadFilter();
    filt.type = o.type || "lowpass";
    filt.frequency.value = o.f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(o.g, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.d);
    src.connect(filt);
    filt.connect(g);
    g.connect(A.master);
    src.start(t, Math.random() * 0.25); // a different slice each time, so no two footfalls match
    src.stop(t + o.d + 0.02);
  }

  /** Footfall shapes: a filtered-noise scuff plus a low body thump. */
  const FOOT = {
    walk: { f: 420, d: 0.06, g: 0.05, thump: 95, tg: 0.03 },
    run: { f: 520, d: 0.07, g: 0.07, thump: 115, tg: 0.045 },
    land: { f: 300, d: 0.12, g: 0.09, thump: 70, tg: 0.09 },
  };
  /** What the ground does to a footfall: duller and softer on grass and on the mosque carpet. */
  const SURFACE = {
    paving: { f: 1, g: 1 },
    grass: { f: 0.6, g: 0.75 },
    carpet: { f: 0.45, g: 0.55 },
  };
  /** Footstep kinds the player code may ask for; `true` (the old "running" flag) means run. */
  const STEP_SOUND = { walk: "step", step: "step", run: "run", land: "land", jump: "jump" };
  /** Two walk / run footfalls closer than this (seconds of audio time) are one step called twice. */
  const MIN_STEP_GAP = 0.1;

  /** One footfall of a kind on the current surface; each differs a little and the feet alternate. */
  function footfall(c, t, kind) {
    const p = FOOT[kind];
    const s = SURFACE[A.surface] || SURFACE.paving;
    const v = 0.92 + Math.random() * 0.16;
    A.foot = !A.foot;
    noise(c, t, { f: p.f * s.f * v * (A.foot ? 1 : 0.9), d: p.d, g: p.g * s.g });
    tone(c, t, { f: p.thump * v, to: p.thump * 0.6, d: p.d + 0.04, g: p.tg * s.g });
    if (A.surface === "grass") noise(c, t, { type: "bandpass", f: 2400, d: 0.09, g: 0.02 });
  }

  /**
   * Hero footstep sound: kind is "walk", "run", "land" (soft thud after a jump) or "jump"; a
   * boolean is the old "running?" flag. Goes through the same gate as every sound; returns
   * whether it sounded.
   */
  function footstep(kind) {
    const name = kind === true ? "run" : STEP_SOUND[kind] || "step";
    const cadence = name === "step" || name === "run";
    if (cadence && A.ctx && A.ctx.currentTime - A.lastStep < MIN_STEP_GAP) return false;
    if (cadence && A.ctx) A.lastStep = A.ctx.currentTime;
    return voice(SOUNDS[name]);
  }

  /** Half a second or so of oil frying: a high hiss and three pops. */
  function frying(c, t, g) {
    noise(c, t, { type: "bandpass", f: 5200, d: 0.75, g });
    [0.08, 0.27, 0.49].forEach((at) =>
      noise(c, t + at + Math.random() * 0.06, { type: "bandpass", f: 2600, d: 0.03, g: g * 1.2 }),
    );
  }

  /** The kitchen one stands near (0..1 = how near), through the ambience's gate. */
  const sizzle = (near) => ambient((c, t) => frying(c, t, 0.006 + 0.03 * near * near));

  const SOUNDS = {
    tap: (c, t) => tone(c, t, { f: 660, to: 520, d: 0.08, g: 0.1 }),
    good: (c, t) => {
      [523, 659, 784].forEach((f, i) => tone(c, t + i * 0.09, { f, d: 0.22, g: 0.12 }));
    },
    coin: (c, t) => {
      tone(c, t, { f: 988, d: 0.16, g: 0.09 });
      tone(c, t + 0.07, { f: 1319, d: 0.22, g: 0.09 });
    },
    splash: (c, t) => {
      noise(c, t, { type: "bandpass", f: 1400, d: 0.2, g: 0.13 });
      tone(c, t, { f: 520, to: 300, d: 0.18, g: 0.05 });
    },
    // a mission done: a short brass call; children who hide
    fanfare: (c, t) => {
      const call = [[0, 523], [0.13, 523], [0.26, 659], [0.39, 784], [0.62, 659], [0.75, 1047]]; // prettier-ignore
      call.forEach(([dt, f], i) => {
        const d = i === call.length - 1 ? 0.7 : 0.16;
        tone(c, t + dt, { f, d, g: 0.1 });
        tone(c, t + dt, { f: f / 2, d, g: 0.05 });
      });
    },
    giggle: (c, t) => {
      [880, 990, 880, 1046].forEach((f, i) => tone(c, t + i * 0.11, { f, to: f * 1.2, d: 0.08, g: 0.05 })); // prettier-ignore
    },
    hint: (c, t) => tone(c, t, { f: 330, d: 0.18, g: 0.07 }),
    ding: (c, t) => {
      tone(c, t, { f: 1175, d: 0.5, g: 0.06 });
      tone(c, t + 0.02, { f: 1760, d: 0.4, g: 0.03 });
    },
    // world events: a soft kompang beat and the patter of a rain shower
    drum: (c, t) => {
      tone(c, t, { f: 170, to: 95, d: 0.16, g: 0.12 });
      noise(c, t, { type: "bandpass", f: 700, d: 0.05, g: 0.05 });
    },
    patter: (c, t) => noise(c, t, { type: "bandpass", f: 3200, d: 0.9, g: 0.05 }),
    bell: (c, t) => {
      [784, 988, 1175].forEach(function (f, i) {
        tone(c, t + i * 0.55, { f, d: 1.6, g: 0.1 });
        tone(c, t + i * 0.55, { f: f * 2, d: 0.9, g: 0.03 });
      });
    },
    pose: (c, t) => noise(c, t, { type: "bandpass", f: 500, d: 0.18, g: 0.04 }),
    // sitting down: a soft low "fwump" with a tiny wooden creak; eating: a quiet clink, a slurp for a drink
    /** A child's "whee" on the slide or at the top of a swing. */
    whee: (c, t) => {
      tone(c, t, { f: 520, to: 1180, d: 0.38, g: 0.06 });
      tone(c, t + 0.34, { f: 1180, to: 760, d: 0.4, g: 0.05 });
    },
    sit: (c, t) => {
      noise(c, t, { type: "lowpass", f: 380, d: 0.16, g: 0.07 });
      tone(c, t + 0.05, { f: 210, to: 170, d: 0.14, g: 0.018, type: "triangle" });
    },
    bite: (c, t) => {
      tone(c, t, { f: 1500, to: 1200, d: 0.05, g: 0.025 });
      noise(c, t + 0.02, { type: "bandpass", f: 900, d: 0.06, g: 0.02 });
    },
    // a kitchen: oil in a hot pan with a few pops, tea poured from high up, a scoop on a plate
    sizzle: (c, t) => {
      frying(c, t, 0.05);
      frying(c, t + 0.5, 0.045);
    },
    pour: (c, t) => {
      noise(c, t, { type: "bandpass", f: 1500, d: 0.8, g: 0.045 });
      tone(c, t, { f: 420, to: 900, d: 0.7, g: 0.012 });
    },
    scoop: (c, t) => {
      noise(c, t, { type: "bandpass", f: 1100, d: 0.12, g: 0.04 });
      tone(c, t + 0.16, { f: 1700, to: 1500, d: 0.07, g: 0.03 });
    },
    // the barber: two quick blades, a puff of water
    snip: (c, t) =>
      [0, 0.11].forEach((d) => {
        noise(c, t + d, { type: "highpass", f: 4200, d: 0.035, g: 0.05 });
        tone(c, t + d, { f: 2900, to: 2300, d: 0.03, g: 0.012 });
      }),
    spray: (c, t) => noise(c, t, { type: "highpass", f: 3000, d: 0.22, g: 0.03 }),
    // the clinic: a heartbeat (lub-dub), a slow breath in and out, a long "aaah"
    heart: (c, t) => {
      tone(c, t, { f: 78, to: 52, d: 0.16, g: 0.2 });
      tone(c, t + 0.2, { f: 98, to: 64, d: 0.12, g: 0.13 });
    },
    breath: (c, t) => {
      noise(c, t, { type: "bandpass", f: 900, d: 0.5, g: 0.03 });
      noise(c, t + 0.55, { type: "bandpass", f: 520, d: 0.7, g: 0.035 });
    },
    aaah: (c, t) => {
      tone(c, t, { f: 392, to: 370, d: 0.7, g: 0.05, type: "triangle" });
      tone(c, t, { f: 1108, to: 1040, d: 0.6, g: 0.014 });
    },
    sip: (c, t) => noise(c, t, { type: "bandpass", f: 1800, d: 0.22, g: 0.03 }),
    step: (c, t) => footfall(c, t, "walk"),
    run: (c, t) => footfall(c, t, "run"),
    jump: (c, t) => {
      tone(c, t, { f: 300, to: 620, d: 0.14, g: 0.05 });
      noise(c, t, { type: "bandpass", f: 900, d: 0.1, g: 0.025 });
    },
    land: (c, t) => footfall(c, t, "land"),
    // vehicles: a soft toy "pip-pip" for the car and a bright "ting-ting" for the bicycle bell
    honk: (c, t) => {
      tone(c, t, { f: 392, d: 0.12, g: 0.08, type: "triangle" });
      tone(c, t + 0.16, { f: 440, d: 0.16, g: 0.08, type: "triangle" });
    },
    ring: (c, t) => {
      [0, 0.13].forEach((dt) => {
        tone(c, t + dt, { f: 2093, d: 0.5, g: 0.06 });
        tone(c, t + dt, { f: 3136, d: 0.3, g: 0.025 });
      });
    },
  };

  /** "gate0" ... "gate7": a checkpoint's bell, a step higher each time (one major scale over a course). */
  [523, 587, 659, 698, 784, 880, 988, 1047].forEach(function (f, i) {
    SOUNDS["gate" + i] = (c, t) => {
      tone(c, t, { f, d: 0.3, g: 0.11 });
      tone(c, t + 0.06, { f: f * 1.5, d: 0.28, g: 0.06 });
    };
  });

  /**
   * Play a named UI sound (tap, good, coin, ...); returns whether it actually sounded (false when
   * gated).
   */
  function play(name) {
    return voice(SOUNDS[name]);
  }

  /** Choose the azan file the browser can play: OGG Vorbis when supported, otherwise MP3. */
  function pickAzanSource() {
    const probe = document.createElement("audio");
    const ogg = probe.canPlayType && probe.canPlayType('audio/ogg; codecs="vorbis"');
    return KQ.ASSET_BASE + "audio/" + (ogg ? "azan.ogg" : "azan.mp3");
  }

  /**
   * Check the recording is there without opening a media connection (an idle <audio> request stays
   * pending and would keep the page from ever being "network idle"). On file:// there is no cheap
   * check, so it is assumed present; a failure at play time falls back to the chime.
   */
  async function probeAzan() {
    if (location.protocol === "file:" || !window.fetch) return true;
    try {
      const res = await fetch(pickAzanSource(), { method: "HEAD" });
      azan.failed = !res.ok;
    } catch (err) {
      azan.failed = true;
    }
    return !azan.failed;
  }

  /** Create the azan element and start fetching it (called when the game starts). Safe twice. */
  function loadAzan() {
    if (azan.el) return azan.el;
    const el = new Audio();
    el.preload = "auto";
    el.src = pickAzanSource();
    el.addEventListener("error", function () {
      azan.failed = true;
    });
    el.addEventListener("ended", function () {
      azan.ended = true;
      azan.active = false;
    });
    azan.el = el;
    primeAzan(el);
    return el;
  }

  /** iOS only lets an element play later if it was started inside a gesture: do a silent play + pause. */
  function primeAzan(el) {
    try {
      el.muted = true;
      const p = el.play();
      const done = () => {
        el.pause();
        el.currentTime = 0;
        el.muted = false;
      };
      if (p && p.then) p.then(done).catch(done);
      else done();
    } catch (err) {
      el.muted = false;
    }
  }

  /**
   * Make the azan element match the gates: play when allowed, pause when muted, paused or hidden.
   */
  function syncAzan() {
    const el = azan.el;
    if (!el || !azan.active || azan.ended) return;
    if (canSound() && el.paused) el.play().catch(() => (azan.failed = true));
    else if (!canSound() && !el.paused) el.pause();
  }

  /**
   * Start the azan. Returns "audio" (the recording plays), "chime" (fallback bell) or "silent"
   * (muted / hidden / paused: captions only).
   */
  function startAzan() {
    azan.ended = false;
    if (G.Ambience) G.Ambience.silence(); // nothing else sounds under the azan
    azan.active = canSound();
    if (!azan.active) return "silent";
    const el = loadAzan();
    if (azan.failed) return playChime();
    try {
      el.currentTime = 0;
    } catch (err) {
      azan.failed = true;
    }
    const p = el.play();
    if (p && p.catch) p.catch(() => (azan.failed = true));
    azan.fallback = false;
    return "audio";
  }

  /**
   * Fallback when the recording cannot load: ring the synth bell instead and report 'chime' or
   * 'silent'.
   */
  function playChime() {
    azan.fallback = true;
    azan.active = false;
    return voice(SOUNDS.bell) ? "chime" : "silent";
  }

  /** Stop the azan (audio paused, no longer active); captions are handled by the prayer flow. */
  function stopAzan() {
    azan.active = false;
    if (azan.el && !azan.el.paused) azan.el.pause();
  }

  /**
   * Set a lifecycle gate (paused, hidden, muted): suspend or resume the audio context and re-sync
   * the azan to it.
   */
  function setGate(key, value) {
    A[key] = value;
    if (value && G.Ambience) G.Ambience.silence(); // no tail of the atmosphere while the context stops
    if (value && A.ctx && A.ctx.state === "running") A.ctx.suspend();
    const open = !A.muted && !A.paused && !A.hidden;
    if (open && A.ctx && A.ctx.state !== "closed") A.ctx.resume(); // also queues behind a pending suspend()
    syncAzan();
  }

  G.Audio = {
    unlock,
    play,
    footstep,
    sizzle,
    ambient,
    vehicle,
    synth: { tone, noise },
    bus,
    setSurface(kind) {
      A.surface = SURFACE[kind] ? kind : "paving";
    },
    loadAzan,
    probeAzan,
    startAzan,
    stopAzan,
    azanTime: () => (azan.el && azan.active && !azan.el.paused ? azan.el.currentTime : null),
    azanPlaying: () => Boolean(azan.el && azan.active && !azan.el.paused),
    azanActive: () => azan.active,
    azanEnded: () => azan.ended,
    setMuted(v) {
      setGate("muted", Boolean(v));
    },
    setPaused(v) {
      setGate("paused", Boolean(v));
    },
    setHidden(v) {
      setGate("hidden", Boolean(v));
    },
    isMuted: () => A.muted,
    debug: () => ({
      played: A.played,
      refused: A.refused,
      ambient: A.ambient,
      vehicle: A.vehicle,
      vehicleSound: G.VehicleSound ? G.VehicleSound.debug() : null,
      surface: A.surface,
      ambience: G.Ambience ? G.Ambience.debug() : null,
      ctx: A.ctx ? A.ctx.state : "none",
      azanActive: azan.active,
      azanPlaying: Boolean(azan.el && !azan.el.paused && azan.active),
      azanFailed: azan.failed,
      muted: A.muted,
      paused: A.paused,
      hidden: A.hidden,
    }),
  };
})((window.KQ = window.KQ || {}));
