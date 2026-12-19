/* ============================================================================
 * FILE: voice-rank.js
 * PURPOSE: The pure rules behind the NPC voices (js/game/voice.js, js/game/speech.js): which
 *          device voice sounds most natural, how a line is cleaned and split into sentences, which
 *          sentence is Malay, and how pitch / rate stay inside a natural range.
 * BUSINESS CONTEXT: owner request "improve the speech voice, make it natural". Only the browser's
 *   built-in voices are used (no network text-to-speech, no new assets). Novelty / robotic voices
 *   are never picked; "Natural / Neural / Online", "Enhanced / Premium", Siri and Google voices are
 *   preferred; locales en-SG, en-MY, ms-MY (Malay sentences), en-GB, en-AU, en-US in that order.
 *   Adults: pitch 0.95-1.05. Children: pitch 1.08-1.20 (a slight lift, never above 1.25).
 *   Rate 0.92-1.00 for everyone, with only a small per-speaker variation.
 * DEPENDENCIES: none (no DOM, no speechSynthesis, no THREE). Pure; unit-tested with fixtures.
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/voice-rank.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};

  /** The pitch range for adults and for children (the synthesiser's 1.0 is the natural middle). */
  const PITCH = { adult: [0.95, 1.05], kid: [1.08, 1.2] };
  /** The speaking-rate range for everyone. */
  const RATE = [0.92, 1.0];
  /** Guess of the speaking time: base + per character at rate 1, and a short gap between sentences (s). */
  const BASE_S = 0.4;
  const PER_CHAR_S = 0.07;
  const PAUSE_S = 0.2;

  /** Robotic and novelty voices by name: never used for speech. */
  const ROBOTIC =
    /espeak|\bfred\b|albert|zarvox|bad news|bahh|\bbells\b|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|deranged|hysterical|ralph|princess|kathy|junior|grandma|grandpa|\beddy\b|\bflo\b|\breed\b|\bsandy\b|shelley|rocko/i;
  /** A name that says the voice is a network or "more human" one, and how much that is worth (points). */
  const NATURAL = [
    [/natural|neural|online/i, 40],
    [/enhanced|premium/i, 35],
    [/siri/i, 30],
    [/google/i, 25],
  ];
  /** How much each locale is preferred (points). Not listed = not used. */
  const LOCALE = [
    [/^en[-_]SG$/i, 30],
    [/^en[-_]MY$/i, 26],
    [/^ms[-_]MY$/i, 26],
    [/^en[-_]GB$/i, 22],
    [/^en[-_]AU$/i, 18],
    [/^en[-_]US$/i, 14],
    [/^en([-_]|$)/i, 8],
    [/^ms([-_]|$)/i, 8],
  ];
  const FEMALE =
    /\b(female|woman|samantha|karen|moira|tessa|fiona|victoria|zira|susan|hazel|libby|sonia|aria|jenny|serena|kate|luna|yasmin|nicky|ava|zoe|isla|catherine|natasha)\b/i;
  const MALE =
    /\b(male|daniel|alex|fred|george|david|mark|ryan|guy|thomas|oliver|james|ravi|wayne|osman|aaron|evan|jamie|lee|rishi|mitchell|william|liam)\b/i;
  /** Words that mark a sentence as Malay (greetings, particles and everyday words). */
  const MALAY = new Set(
    (
      "terima kasih selamat salam assalamualaikum waalaikumsalam jom mari sini sedap boleh makan " +
      "lah kawan abang kakak adik bagus cantik jangan tidak sudah saya awak kamu mana apa ya tak " +
      "nak kampung pasar minum cepat besar kecil rumah jalan hari"
    ).split(" "),
  );
  /** Written-out forms of the abbreviations a line may carry (spoken as words, not letters). */
  const ABBREV = [
    [/&/g, " and "],
    [/\be\.g\./gi, "for example"],
    [/\bi\.e\./gi, "that is"],
    [/\betc\./gi, "et cetera."],
    [/\bMr\./g, "Mister"],
    [/\bMrs\./g, "Missus"],
    [/\bMs\./g, "Miss"],
    [/\bDr\./g, "Doctor"],
    [/\bSt\./g, "Street"],
    [/\bRd\./g, "Road"],
    [/\bJln\.?(?=\s)/g, "Jalan"],
    [/\bNo\.(?=\s*\d)/g, "Number"],
    [/(\d)\s?km\b/gi, "$1 kilometres"],
    [/(\d)\s?kg\b/gi, "$1 kilograms"],
    [/(\d)\s?%/g, "$1 percent"],
    [/\.{2,}|\u2026/g, ","],
  ];

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const finite = (v, dflt) => (Number.isFinite(v) ? v : dflt);
  const round3 = (v) => Math.round(v * 1000) / 1000;

  /** A small, stable 32-bit hash of a string (djb2): one speaker always gets the same voice and tweak. */
  function hashStr(s) {
    const str = String(s);
    let h = 5381;
    for (let i = 0; i < str.length; i += 1) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return h;
  }

  /** The language of a voice with a dash ("en-SG"), or "". */
  function langOf(v) {
    return String((v && v.lang) || "").replace("_", "-");
  }

  /** "f" / "m" when the voice's name says its sex, else "". */
  function sexOf(name) {
    const n = String(name || "");
    if (FEMALE.test(n)) return "f";
    if (MALE.test(n)) return "m";
    return "";
  }

  /** Is this a robotic or novelty voice (never used)? */
  function isRobotic(name) {
    return ROBOTIC.test(String(name || ""));
  }

  /** How natural a voice's name sounds (0..40): the best matching tag wins. */
  function naturalness(name) {
    const n = String(name || "");
    const hit = NATURAL.find((tag) => tag[0].test(n));
    return hit ? hit[1] : 0;
  }

  /** How preferred a locale is (points), or -1 when the game does not use it. */
  function localeScore(lang) {
    const hit = LOCALE.find((tag) => tag[0].test(String(lang || "")));
    return hit ? hit[1] : -1;
  }

  /** A voice's ranking score (higher is better), or -1 when it must not be used at all. */
  function score(v) {
    if (!v || isRobotic(v.name)) return -1;
    const loc = localeScore(langOf(v));
    if (loc < 0) return -1;
    return naturalness(v.name) + loc + (v.localService ? 0.5 : 0);
  }

  /** Is this a Malay sentence? Malay words are at least half of its words. */
  function isMalay(text) {
    const words = String(text || "")
      .toLowerCase()
      .match(/[a-z]+/g);
    if (!words) return false;
    const hits = words.filter((w) => MALAY.has(w)).length;
    return hits > 0 && hits * 2 >= words.length;
  }

  /** The usable voices for a language: Malay (ms) for Malay sentences, else English; Malay falls back to English. */
  function poolFor(list, malay) {
    const lang = malay ? /^ms/i : /^en/i;
    const ok = list.filter((v) => lang.test(langOf(v)) && score(v) >= 0);
    return ok.length || !malay ? ok : poolFor(list, false);
  }

  /** The voices of the wanted sex when there are any; else the neutral ones; never the other sex if avoidable. */
  function narrow(pool, sex) {
    if (!sex) return pool;
    const same = pool.filter((v) => sexOf(v.name) === sex);
    if (same.length) return same;
    const neutral = pool.filter((v) => sexOf(v.name) === "");
    return neutral.length ? neutral : pool;
  }

  /**
   * The best device voice for one speaker. Malay sentences use a ms voice when there is one; a
   * sex match is preferred; among the best voices the speaker's own hash picks one (stable).
   * @param {object[]} voices device voices (SpeechSynthesisVoice-like: name, lang, localService)
   * @param {{sex?:string, malay?:boolean, seed?:string}} o
   * @returns {object|null} the voice, or null when the list has nothing usable
   */
  function pick(voices, o) {
    const opts = o || {};
    const list = Array.isArray(voices) ? voices : [];
    const pool = narrow(poolFor(list, Boolean(opts.malay)), opts.sex || "");
    if (!pool.length) return null;
    const best = Math.max(...pool.map(score));
    const top = pool.filter((v) => score(v) === best);
    return top[hashStr(opts.seed === undefined ? "" : opts.seed) % top.length];
  }

  /**
   * Pitch and rate kept inside the natural range, with a tiny per-speaker variation (at most a
   * couple of hundredths). `p` is {pitch, rate, kid?}; `seed` is the speaker.
   * @returns {{pitch:number, rate:number}}
   */
  function prosody(p, seed) {
    const prof = p || {};
    const range = prof.kid ? PITCH.kid : PITCH.adult;
    const j = (hashStr(seed === undefined ? "" : seed) % 5) - 2; // -2..2
    const pitch = clamp(
      clamp(finite(prof.pitch, 1), range[0], range[1]) + j * 0.01,
      range[0],
      range[1],
    );
    const rate = clamp(clamp(finite(prof.rate, 1), RATE[0], RATE[1]) + j * 0.005, RATE[0], RATE[1]);
    return { pitch: round3(pitch), rate: round3(rate) };
  }

  /**
   * Make a line speakable: bracketed hints dropped, abbreviations and units written out, the
   * ellipsis turned into a pause, symbols and emoji removed, spaces tidied.
   * @param {string} text
   * @returns {string}
   */
  function cleanText(text) {
    let s = String(text || "").replace(/\([^()]*\)|\[[^[\]]*\]|\{[^{}]*\}/g, " ");
    ABBREV.forEach(([re, to]) => (s = s.replace(re, to)));
    s = s
      .replace(/[\p{Extended_Pictographic}\p{S}\p{Cf}\p{Cc}\uFE0E\uFE0F]/gu, " ")
      .replace(/[#*_/\\|@~^]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return s.replace(/\s+([,.!?;:])/g, "$1");
  }

  /**
   * A line as sentences, each spoken as its own utterance (a short natural pause between them).
   * `max` caps the total length; the first sentence is cut if it alone is longer.
   * @returns {string[]}
   */
  function splitSentences(text, max) {
    const cap = finite(max, Infinity);
    const out = [];
    let used = 0;
    cleanText(text)
      .split(/(?<=[.!?])\s+/)
      .filter(Boolean)
      .every((part) => {
        if (used + part.length > cap) {
          if (!out.length) out.push(part.slice(0, cap));
          return false;
        }
        out.push(part);
        used += part.length + 1;
        return true;
      });
    return out;
  }

  /**
   * About how long the sentences take to say (seconds), at a rate: base + per character, plus the
   * pauses between sentences. Used so a speaker's line is not talked over by the next bubble.
   */
  function durationOf(parts, rate) {
    const r = clamp(finite(rate, 1), 0.5, 1.6);
    const list = Array.isArray(parts) ? parts : [];
    const say = list.reduce((t, s) => t + BASE_S + (String(s).length * PER_CHAR_S) / r, 0);
    return say + PAUSE_S * Math.max(0, list.length - 1);
  }

  KQ.Sim.VoiceRank = {
    PITCH,
    RATE,
    hashStr,
    langOf,
    sexOf,
    isRobotic,
    naturalness,
    localeScore,
    score,
    isMalay,
    pick,
    prosody,
    cleanText,
    splitSentences,
    durationOf,
  };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
