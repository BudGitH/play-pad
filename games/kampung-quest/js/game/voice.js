/* ============================================================================
 * FILE: voice.js
 * PURPOSE: Spoken NPC voices: every dialogue line and every speech bubble a neighbour says is also
 *          read aloud through the browser's speechSynthesis, each character in their own natural
 *          pitch, rate and (when the device has one) their own built-in voice.
 * BUSINESS CONTEXT: AC-H7 (every NPC speech bubble / dialogue line is also spoken, per-character
 *   pitch / rate, the mute setting respected, a silent fallback when speech is unavailable, never
 *   during the azan). Owner request "improve the speech voice, make it natural": only built-in
 *   voices (no network speech, no new assets); the ranking, prosody and sentence splitting are pure
 *   and live in js/sim/voice-rank.js. Arabic du'a and azan are never spoken here (the azan is a
 *   recording; prayer captions do not go through this file). Malay sentences use an ms-MY voice
 *   when the device has one.
 * RULES: nothing speaks while muted, paused, in a hidden tab, under the azan (the recording or its
 *   captions) or while a prayer screen / flow is open, or when "Character voices" is off. A dialogue
 *   line always wins and replaces whatever was being said; a bubble speaks only when it is within
 *   earshot, never over a dialogue, and when several bubbles overlap only the nearest / most recent
 *   one speaks (one waits its turn, the rest are dropped). Closing a dialogue stops its voice. A
 *   line is one utterance per sentence, all queued at once and cancelled together. With no
 *   speechSynthesis (headless, old browsers) every call is a silent no-op that only counts.
 * DEPENDENCIES: settings.js (prefs.voices), audio.js (mute / pause / hidden gates), prayer-flow.js,
 *   util.js, js/sim/voice-rank.js (KQ.Sim.VoiceRank), KQ.Sim.NPC_PROFILE (who is who). Never throws.
 * HOW TO TEST: Voice.debug() / __kq.voice() count what was spoken and what was refused, and
 *   __kq.voices() lists the voice and prosody chosen for each role (tests/kampung-quest-voice.spec.mjs
 *   stubs window.speechSynthesis). Rules: tests/kampung-quest/voice-rank.test.mjs.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const VR = KQ.Sim.VoiceRank;
  /** A bubble further than this from the hero (m) is out of earshot. */
  const EARSHOT = 14;
  /** A nearer bubble may cut off a speaking one when it is this much closer (m). */
  const NEARER = 2.5;
  /** A waiting bubble older than this (game seconds) is dropped. */
  const STALE = 2.5;
  /** Longest line read aloud (characters). */
  const MAX_CHARS = 400;
  /** After this many failed utterances and no success the device is treated as having no voice. */
  const MAX_ERRORS = 3;
  const VOLUME = 0.9;
  /**
   * How each cast member sounds: pitch and rate (kept natural by VoiceRank.prosody), "f" / "m"
   * (a matching device voice when one exists), and kid: true for a child's range (a slight lift).
   */
  const GIRL_HERO = { pitch: 1.16, rate: 0.98, sex: "f", kid: true };
  const PROFILES = {
    guide: { pitch: 1.12, rate: 0.95, sex: "f", kid: true }, // the gentle voice of a spoken hint (G.Say)
    hero: { pitch: 1.1, rate: 0.98, sex: "m", kid: true },
    nenek: { pitch: 1.0, rate: 0.94, sex: "f" },
    atuk: { pitch: 0.97, rate: 0.93, sex: "m" },
    imam_hakim: { pitch: 1.0, rate: 0.94, sex: "m" },
    makcik_siti: { pitch: 1.03, rate: 0.96, sex: "f" },
    pakcik_rahman: { pitch: 0.96, rate: 0.93, sex: "m" },
    uncle_lim: { pitch: 1.02, rate: 0.96, sex: "m" },
    aunty_mei: { pitch: 1.04, rate: 0.97, sex: "f" },
    hawker_ali: { pitch: 1.0, rate: 0.98, sex: "m" },
    hawker_aminah: { pitch: 1.02, rate: 0.97, sex: "f" },
    barber_raju: { pitch: 0.98, rate: 0.96, sex: "m" },
    dr_nurul: { pitch: 1.01, rate: 0.95, sex: "f" },
    librarian_farah: { pitch: 1.03, rate: 0.94, sex: "f" },
    kid_irfan: { pitch: 1.16, rate: 0.98, sex: "m", kid: true },
    kid_aisyah: { pitch: 1.18, rate: 0.98, sex: "f", kid: true },
    kid_wei: { pitch: 1.12, rate: 0.99, sex: "m", kid: true },
    postman_dan: { pitch: 1.02, rate: 0.97, sex: "m" },
  };

  const VILLAGERS = KQ.Sim.Villagers;
  VILLAGERS.IDS.forEach((id) => (PROFILES[id] = VILLAGERS.PEOPLE[id].voice));

  const V = {
    voices: [],
    now: 0,
    busyUntil: 0,
    cur: null,
    pending: null,
    keep: null,
    spoken: 0,
    errors: 0,
    refused: {},
    last: null,
    log: [],
    unlocked: false,
  };

  /** The browser's speech synthesiser, or null when it is not supported. */
  function synth() {
    return window.speechSynthesis && "SpeechSynthesisUtterance" in window
      ? window.speechSynthesis
      : null;
  }

  /** Re-read the device's English and Malay voices (they load late on some browsers). */
  function readVoices() {
    const s = synth();
    const list = s && s.getVoices ? s.getVoices() : [];
    V.voices = list.filter((v) => /^(en|ms)([-_]|$)/i.test(String(v.lang || "")));
  }

  /** Start listening for the device's voices (safe without speech support; counted once). */
  function init() {
    const s = synth();
    if (!s) return;
    readVoices();
    if (s.addEventListener) s.addEventListener("voiceschanged", readVoices);
  }

  /**
   * Called on the first user gesture (Start): iOS Safari only lets speech begin inside a gesture,
   * so one silent utterance is said then. Later speech works from the game loop.
   */
  function unlock() {
    const s = synth();
    if (!s || V.unlocked) return;
    V.unlocked = true;
    init();
    try {
      const u = new window.SpeechSynthesisUtterance(" ");
      u.volume = 0;
      s.speak(u);
    } catch (err) {
      V.errors += 1;
    }
  }

  /** Count a refusal and return its reason. */
  function refuse(reason) {
    V.refused[reason] = (V.refused[reason] || 0) + 1;
    return reason;
  }

  /** Is anything stopping speech right now? "" = free to speak, else the reason. */
  function closedBy() {
    const a = G.Audio.debug();
    if (a.muted) return "muted";
    if (a.paused || (G.S && G.S.paused)) return "paused";
    if (a.hidden) return "hidden";
    const pf = G.PrayerFlow;
    if (a.azanActive || (pf && pf.state && pf.state.azanLive)) return "azan";
    if (pf && (pf.screenOpen() || (G.S && G.S.sim && G.S.sim.prayer.state().flow))) return "prayer";
    return "";
  }

  let started = false;

  /** The reason a line may not be spoken at all, or "". */
  function blocked(text) {
    if (!started) {
      started = true;
      init();
    }
    if (!text) return refuse("empty");
    if (!synth()) return refuse("unsupported");
    if (!G.Settings.prefs.voices) return refuse("off");
    if (V.errors >= MAX_ERRORS && V.spoken === 0) return refuse("failed");
    const shut = closedBy();
    return shut ? refuse(shut) : "";
  }

  /* ------------------------------ who sounds like what ------------------------------ */

  /** A cast id for an id or a display name ("Nenek"), or null. */
  function castId(key) {
    if (PROFILES[key]) return key;
    const ids = (KQ.Sim.NPC_IDS || []).concat(VILLAGERS.IDS);
    return (
      ids.find((id) => KQ.Sim.NPC_PROFILE[id].name === key) ||
      (key === "Adam" || key === "Aina" ? "hero" : null)
    );
  }

  /** The profile of a crowd extra by id: a child's range for a child, an adult's otherwise. */
  function crowdProfile(id) {
    const m = G.S && G.S.crowd && G.S.crowd.byId ? G.S.crowd.byId.get(id) : null;
    const h = U.hash(String(id));
    const kid = Boolean(m && m.kid);
    return {
      pitch: kid ? 1.08 + (h % 13) / 100 : 0.95 + (h % 11) / 100,
      rate: 0.92 + ((h >> 4) % 9) / 100,
      sex: h % 2 ? "f" : "m",
      kid,
    };
  }

  /** How `who` (a cast id, a name, or a crowd id) sounds. */
  function profileOf(who) {
    const id = castId(who);
    if (id === "hero" && G.Hero && G.Hero.isGirl()) return GIRL_HERO;
    return id ? PROFILES[id] : crowdProfile(String(who));
  }

  /* ------------------------------ speaking ------------------------------ */

  /** Refresh the voice list when the first lookup found none (Chrome loads them late). */
  function ensureVoices() {
    if (!V.voices.length) readVoices();
  }

  /** One utterance per sentence: a Malay sentence in a Malay voice when the device has one. */
  function utterancesFor(who, text) {
    ensureVoices();
    const p = profileOf(who);
    const pr = VR.prosody(p, who);
    return VR.splitSentences(text, MAX_CHARS).map((part) => {
      const malay = VR.isMalay(part);
      const voice = VR.pick(V.voices, { sex: p.sex, malay, seed: who });
      const u = new window.SpeechSynthesisUtterance(part);
      if (voice) u.voice = voice;
      u.lang = voice ? voice.lang : malay ? "ms-MY" : "en-GB";
      u.pitch = U.clamp(pr.pitch, 0, 2);
      u.rate = U.clamp(pr.rate, 0.5, 1.6);
      u.volume = VOLUME;
      u.onerror = () => (V.errors += 1);
      return { u, voice: voice ? voice.name : null };
    });
  }

  /** Stop whatever is being said (synth only; the voice state is cleared by the caller). */
  function stopSynth() {
    const s = synth();
    if (!s) return;
    try {
      s.cancel();
    } catch (err) {
      V.errors += 1;
    }
  }

  /** Speak one line now (cancelling whatever was said); returns whether it was handed over. */
  function speakNow(req) {
    const s = synth();
    try {
      stopSynth();
      const made = utterancesFor(req.who, req.text);
      if (!made.length) return refuse("empty");
      made.forEach((m) => s.speak(m.u));
      V.keep = made; // keeps the utterances referenced until they have been said
      V.spoken += 1;
      V.cur = req;
      const first = made[0];
      V.busyUntil =
        V.now +
        VR.durationOf(
          made.map((m) => m.u.text),
          first.u.rate,
        );
      V.last = {
        who: req.who,
        text: req.text,
        kind: req.kind,
        pitch: first.u.pitch,
        rate: first.u.rate,
        voice: first.voice,
        sentences: made.length,
      };
      V.log.push(V.last);
      if (V.log.length > 12) V.log.shift();
      return true;
    } catch (err) {
      V.errors += 1;
      refuse("error");
      return false;
    }
  }

  /** Is a line being said at the moment (by our own clock)? */
  function busy() {
    return Boolean(V.cur) && V.now < V.busyUntil;
  }

  /**
   * A dialogue line: always spoken (replacing what was being said), by the speaker's own voice.
   * @param {{id?:string, name?:string, text:string}} o
   * @returns {boolean} whether it was spoken
   */
  function line(o) {
    const text = o && o.text;
    if (blocked(text)) return false;
    V.pending = null;
    return speakNow({ who: o.id || o.name || "hero", text, kind: "dialogue", dist: 0 });
  }

  /**
   * A short spoken hint for a child who cannot read yet (G.Say): the same gates as every other line
   * (mute, pause, hidden, azan, a prayer screen, the "Character voices" switch), but it never cuts
   * off a line that is being said. Returns whether it was handed to the synthesiser.
   */
  function hint(text) {
    if (blocked(text)) return false;
    if (busy()) {
      refuse("busy");
      return false;
    }
    return speakNow({ who: "guide", text, kind: "hint", dist: 0 });
  }

  /** The bubble currently being said, as a more distant one than `d` allows to be cut off. */
  function cutsOff(d) {
    return V.cur && V.cur.kind === "bubble" && V.cur.dist - d > NEARER;
  }

  /**
   * A speech bubble over `who` that appeared at `dist` metres from the hero. Speaks when it is in
   * earshot and nothing is being said; a much nearer one cuts a far one off; otherwise the latest
   * waits for its turn (one slot) and older ones are dropped.
   * @param {{who:string, text:string, dist:number}} o
   * @returns {boolean} whether it spoke right away
   */
  function bubble(o) {
    if (blocked(o && o.text)) return false;
    if (o.dist > EARSHOT) {
      refuse("range");
      return false;
    }
    const req = { who: o.who, text: o.text, kind: "bubble", dist: o.dist, at: V.now };
    if (busy() && V.cur.kind === "dialogue") {
      refuse("dialogue");
      return false;
    }
    if (busy() && V.cur.kind !== "hint" && !cutsOff(o.dist)) return wait(req); // a spoken hint gives way
    return speakNow(req);
  }

  /** Keep a bubble as the one waiting request (the latest wins; the replaced one counts as dropped). */
  function wait(req) {
    if (V.pending) refuse("dropped");
    V.pending = req;
    return false;
  }

  /** Stop speaking and forget any waiting bubble (a dialogue closed, a pause, a mute, the azan...). */
  function cancel(reason) {
    if (V.cur || V.pending) stopSynth();
    V.cur = null;
    V.pending = null;
    V.busyUntil = 0;
    if (reason) V.lastCancel = reason;
  }

  /**
   * Per sim step: keep the clock, stop speech the moment a gate closes (mute, azan, a prayer
   * screen), and let the waiting bubble speak once the current line is done.
   */
  function update(dt) {
    V.now += dt;
    if ((V.cur || V.pending) && closedBy()) return cancel(closedBy());
    if (V.cur && !busy()) V.cur = null;
    const p = V.pending;
    if (!p || busy()) return;
    V.pending = null;
    if (V.now - p.at > STALE) refuse("stale");
    else if (!blocked(p.text)) speakNow(p);
  }

  /** Is speech possible and switched on (the Pause menu toggle shows it)? */
  function available() {
    return Boolean(synth()) && G.Settings.prefs.voices;
  }

  /**
   * The voice chosen for each role, for tests and probes: the device voice (or null), its
   * language, the pitch and rate after prosody, and the Malay voice for that role.
   */
  function voices() {
    ensureVoices();
    const roles = {};
    Object.keys(PROFILES).forEach((id) => {
      const p = PROFILES[id];
      const v = VR.pick(V.voices, { sex: p.sex, seed: id });
      const m = VR.pick(V.voices, { sex: p.sex, malay: true, seed: id });
      roles[id] = Object.assign(VR.prosody(p, id), {
        voice: v ? v.name : null,
        lang: v ? v.lang : null,
        malay: m ? m.name : null,
      });
    });
    return { count: V.voices.length, roles };
  }

  G.Voice = {
    init,
    unlock,
    line,
    bubble,
    hint,
    cancel,
    update,
    available,
    voices,
    PROFILES,
    debug: () => ({
      supported: Boolean(synth()),
      enabled: G.Settings.prefs.voices,
      voices: V.voices.length,
      spoken: V.spoken,
      errors: V.errors,
      refused: Object.assign({}, V.refused),
      speaking: busy(),
      waiting: Boolean(V.pending),
      last: V.last,
      log: V.log.slice(),
    }),
  };
})((window.KQ = window.KQ || {}));
