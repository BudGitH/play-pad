/* ============================================================================
 * FILE: shop-visit.js
 * PURPOSE: The rules of a visit one card at a time (KQ.Sim.Visit): look at three things of a shop, then make or try one
 *          with one's own hands; also a visit to the clinic (the same cards). Pure: which card is on, what a tap does,
 *          what the thing in the hands looks like now, the closing line, and the list of shops explored so far.
 * BUSINESS CONTEXT: PLAY-033 ("every shop has an experience", "a clinic with doctor visits"). No fail state: a wrong
 *   answer gets "nearly" and another try, Back always works, leaving early loses nothing.
 * DEPENDENCIES: KQ.SHOP_VISITS (js/data/shop-visits.js). No THREE, no DOM.
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/shop-visit.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};
  /** Coins for the first visit to a shop. */
  const REWARD = 2;

  /* ------------------------------------------------------------------------------- the words ------------------------------------------------------------------------------- */

  const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  /** The closing line with the names chosen: "{0} rug" -> "Blue rug"; "a {1} sky" -> "an orange sky". */
  function fill(text, names, proper) {
    const word = (i) => (proper ? names[i] || "" : lower(names[i] || ""));
    const said = text
      .replace(
        /\b([Aa]) \{(\d)\}/g,
        (m, a, i) => a + (/^[aeiou]/i.test(word(i)) ? "n " : " ") + word(i),
      ) // prettier-ignore
      .replace(/\{(\d)\}/g, (m, i) => word(i));
    return upper(said);
  }

  /* ------------------------------------------------------------------------------- colours ------------------------------------------------------------------------------- */

  const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

  /** Two colours stirred together (the mean of their squares, which keeps a mixture bright). */
  function mix(a, b) {
    const [p, q] = [channels(a), channels(b)];
    const c = p.map((v, i) => Math.round(Math.sqrt((v * v + q[i] * q[i]) / 2)));
    return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
  }

  /* ------------------------------------------------------------------------------- a visit ------------------------------------------------------------------------------- */

  /** The options of a card that asks for one: a choice, or a question with one right answer. */
  const optionsOf = (st) => st.pick || st.quiz || null;

  /** What the thing in the hands looks like after the steps so far: model, colours, how far it has grown. */
  function look(v) {
    const out = { model: null, hold: "tray", colours: {}, art: {}, grow: 0, full: false, pose: null, spin: 0, shine: 0, glow: 0, count: 0 }; // prettier-ignore
    v.steps.slice(0, v.at + 1).forEach((st, i) => {
      if (st.show === "none") out.model = null;
      else if (st.show && st.show !== out.model)
        Object.assign(out, { model: st.show, grow: 0, spin: 0 });
      if (st.hold) out.hold = st.hold;
      else if (st.show && out.hold === "floor") out.hold = "tray";
      const k = st.tap ? v.taps[i] / st.tap : 0;
      if (st.grow) out.grow = Math.max(out.grow, k);
      if (st.clean) out.grow = 1 - k; // what has grown is brushed away again
      if (st.shine) out.shine = k;
      if (st.glow) out.glow = k;
      out.beat = Boolean(st.beat);
      if (st.spin) out.spin = i === v.at && (v.taps[i] || st.tap > 1) ? st.spin : 0;
      out.full = out.full || Boolean(st.full);
      if (v.picks[i]) paint(out, st, v.picks[i]);
      out.count = v.taps[i];
      out.pose = st.pose || null;
    });
    return out;
  }

  /** A choice colours a part of the model (twice the same part = a mixture), or a part of the picture. */
  function paint(out, st, choice) {
    const [id, , , hex] = choice;
    if (st.into) out.colours[st.into] = out.colours[st.into] ? mix(out.colours[st.into], hex) : hex;
    if (st.art) out.art[st.art] = { id, hex };
  }

  /** The place of the step that is on: its own, or that of the last step before it that names one (null = the shop's). */
  function placeOf(v) {
    const named = v.steps.slice(0, v.at + 1).filter((st) => st.at);
    return named.length ? named[named.length - 1].at : null;
  }

  /** The steps of a visit once the first choice is known: a step may differ by it (`by`). */
  const stepsFor = (def, first) => def.make.steps.map((st) => (st.by && st.by[first] ? { ...st, ...st.by[first] } : st)); // prettier-ignore

  /** The card that is on now: what the stepper shows (js/game/shop-visit.js) and what the scene does. */
  function card(v) {
    const { def, page } = v;
    const base = { page, total: v.see.length + v.steps.length + 1, back: page > 0 };
    if (page < v.see.length) {
      const [where, emoji, title, words] = v.see[page];
      return { ...base, kind: "see", where, emoji, title, lines: [words], ready: true };
    }
    const { make } = def;
    if (v.at >= v.steps.length) {
      const names = v.picks.filter(Boolean).map((p) => p[2]);
      const lines = [fill(make.end, names, make.proper)];
      const where = placeOf(v);
      return {
        ...base,
        kind: "end",
        where,
        emoji: make.emoji,
        title: make.title,
        lines,
        ready: true,
      };
    }
    const st = v.steps[v.at];
    return { ...base, ...stepCard(v, st), title: st.title || make.title };
  }

  /** The part of a card that belongs to one step of the making. */
  function stepCard(v, st) {
    const mine = v.picks[v.at];
    const options = optionsOf(st);
    const emoji = st.emoji || v.def.make.emoji;
    const out = {
      emoji,
      lines: [st.say],
      step: st,
      where: placeOf(v),
      kind: "say",
      ready: true,
    };
    if (options) {
      out.kind = st.quiz ? "quiz" : "pick";
      out.ready = Boolean(mine);
      out.choices = options.map(([id, e, name, hex]) => ({ id, emoji: e, name, hex, on: Boolean(mine) && mine[0] === id })); // prettier-ignore
      out.note = mine && st.yes ? st.yes : v.hint;
    } else if (st.tap) {
      const count = v.taps[v.at];
      Object.assign(out, { kind: "tap", act: st.act, unit: st.unit, count, target: st.tap });
      if (st.done && count >= st.tap) out.lines = [st.done];
      const story = v.pages && v.pages[Math.min(count, v.pages.length) - 1];
      if (story) out.lines = [story];
    }
    return out;
  }

  /** Go to a page: the step under it is the one of the making (-1 while still looking round). */
  function turn(v, page) {
    v.page = page;
    v.at = page - v.see.length;
    v.hint = "";
    const st = v.steps[v.at];
    const first = v.picks.find(Boolean);
    v.pages = st && st.pages && first ? st.pages[first[0]] || null : null;
  }

  /**
   * The big button: a tap of the work, or on to the next card.
   * @returns {"tap"|"page"|"wait"|"end"} what happened; "wait" = a choice is needed first, "end" = the visit is over
   */
  function next(v) {
    const st = v.steps[v.at];
    if (v.at >= v.steps.length) return "end";
    if (st && optionsOf(st) && !v.picks[v.at]) return "wait";
    if (st && st.tap && v.taps[v.at] < st.tap) {
      v.taps[v.at] += 1;
      return "tap";
    }
    turn(v, v.page + 1);
    return "page";
  }

  /**
   * Tap a picture of the card.
   * @returns {"chosen"|"nearly"|null} null = there is no such picture on this card
   */
  function choose(v, id) {
    const st = v.steps[v.at];
    const hit = st && (optionsOf(st) || []).find((o) => o[0] === id);
    if (!hit) return null;
    const wrong = st.quiz && st.right !== id;
    v.picks[v.at] = wrong ? null : hit;
    if (v.at === v.picks.findIndex(Boolean)) v.steps = stepsFor(v.def, id); // the first choice may change what follows
    v.hint = wrong ? "Nearly! Try another picture." : "";
    return wrong ? "nearly" : "chosen";
  }

  /** One card back; what was tapped or chosen there can be done again. */
  function back(v) {
    if (v.page === 0) return false;
    if (v.steps[v.at]) reset(v, v.at);
    turn(v, v.page - 1);
    if (v.steps[v.at]) reset(v, v.at);
    return true;
  }
  /** Forget what was done at a step. */
  function reset(v, i) {
    v.taps[i] = 0;
    v.picks[i] = null;
  }

  /** Start a visit. def: { see, make } of js/data/shop-visits.js (or of clinic-visit.js, which has nothing to look at first). */
  function open(def) {
    const steps = def.make.steps;
    const v = { def, see: def.see || [], steps, page: 0, at: 0, picks: steps.map(() => null), taps: steps.map(() => 0), hint: "", pages: null }; // prettier-ignore
    turn(v, 0);
    return {
      card: () => card(v),
      look: () => look(v),
      next: () => next(v),
      back: () => back(v),
      choose: (id) => choose(v, id),
      /** On to the making, past the things to look at. */
      jump: () => turn(v, Math.max(v.page, v.see.length)),
      /** The first choice made (the clinic asks why one has come). */
      first: () => (v.picks.find(Boolean) || [null])[0],
    };
  }

  /* ------------------------------------------------------------------------------- shops explored ------------------------------------------------------------------------------- */

  const slug = (sign) => sign.toLowerCase().replace(/[^a-z]+/g, "-");
  const signs = (region) => (KQ.SHOP_VISITS || {})[region] || {};
  /** "kampung:batik-kain". */
  const idOf = (region, sign) => region + ":" + slug(sign);
  /** The visit of a shop by the words on its board, or null. */
  const of = (region, sign) => signs(region)[sign] || null;
  /** The visit as this hero has it: a shop may have something else to do for a girl (`girl`, in place of `make`). */
  const suited = (def, girl) =>
    girl && def.girl ? { ...def, make: def.girl, more: undefined } : def;
  /** Every shop of a region with a visit: [{ id, sign, emoji }]. */
  const all = (region) =>
    Object.keys(signs(region)).map((sign) => ({
      id: idOf(region, sign),
      sign,
      emoji: signs(region)[sign].make.emoji,
    }));

  /**
   * The saved list of explored shops: known shops only, each once.
   * TRUST_BOUNDARY: localStorage -> list of ids (untrusted)
   */
  function sanitize(raw) {
    if (!Array.isArray(raw)) return [];
    const known = Object.keys(KQ.SHOP_VISITS || {}).flatMap((r) => all(r).map((s) => s.id));
    return known.filter((id) => raw.indexOf(id) !== -1);
  }

  /** The shops the hero has explored. `add` says true the first time (that is when the coins are given). */
  function create() {
    let seen = [];
    return {
      has: (id) => seen.indexOf(id) !== -1,
      add(id) {
        if (seen.indexOf(id) !== -1 || !sanitize([id]).length) return false;
        seen = seen.concat(id);
        return true;
      },
      snapshot: () => seen.slice(),
      restore(raw) {
        seen = sanitize(raw);
      },
    };
  }

  KQ.Sim.Visit = { REWARD, open, of, suited, all, idOf, fill, mix, placeOf, stepsFor, sanitize, create }; // prettier-ignore
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
