/* ============================================================================
 * FILE: effects-mood.js
 * PURPOSE: How strong each extra effect is at a time of day and a place (KQ.Sim.EffectsMood; no THREE, no DOM): blends
 *          the rows of data/effects-looks.js.
 * BUSINESS CONTEXT: PLAY-047. All numbers of the look are data; this file only knows how to read them.
 * DEPENDENCIES: KQ.EFFECTS_LOOKS (data/effects-looks.js).
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/effects-mood.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};
  const T = () => KQ.EFFECTS_LOOKS;

  /** The row at which the picture is the game's own. */
  function neutral() {
    return Object.fromEntries(
      Object.entries(T().controls).map(([id, control]) => [id, control.off]),
    );
  }

  /** The complete row of a place at a part of the day; without one of its own a place looks like the street. */
  function row(place, part) {
    const { always } = T().places[place] || {};
    const own = T().rows[place + "." + (always ? "always" : part)];
    return Object.assign({}, T().base, own || T().rows["street." + part]);
  }

  /** `a` where t is 0, `b` where t is 1, slider by slider. */
  function blend(a, b, t) {
    return Object.fromEntries(Object.keys(a).map((id) => [id, a[id] + (b[id] - a[id]) * t]));
  }

  /** The part of the day before and after `minute`, and how far it is from one to the other (0..1). */
  function between(minute, sun) {
    const m = ((minute % 1440) + 1440) % 1440;
    const marks = T().marks.map(([part, from, after]) => ({ part, at: sun[from] + after }));
    const next = marks.findIndex((mark) => mark.at > m);
    if (next <= 0) {
      const { part } = marks[marks.length - 1]; // after the last mark, and before the first
      return { from: part, to: part, t: 0 };
    }
    const [a, b] = [marks[next - 1], marks[next]];
    return { from: a.part, to: b.part, t: (m - a.at) / (b.at - a.at) };
  }

  /**
   * The strength of every effect now.
   * @param minute game minute of the day; `sun` = { rise, set } of the region, in minutes.
   * @param where { base, near }: the place the hero is in, and { place: 0..1 } for the places it blends into.
   * Returns: a new row, one value per slider.
   */
  function at(minute, sun, where) {
    const now = between(minute, sun);
    const here = (place) => blend(row(place, now.from), row(place, now.to), now.t);
    return Object.entries(where.near).reduce(
      (look, [place, share]) => (share > 0 ? blend(look, here(place), share) : look),
      here(where.base),
    );
  }

  /** How much (0..1) a point is in a box { x0, x1, z0, z1 }: 1 inside, falling to 0 at the margin outside. */
  function share(x, z, box) {
    const dx = Math.max(box.x0 - x, 0, x - box.x1);
    const dz = Math.max(box.z0 - z, 0, z - box.z1);
    return Math.max(0, 1 - Math.hypot(dx, dz) / T().margin);
  }

  KQ.Sim.EffectsMood = { at, share, neutral };
})((globalThis.KQ = globalThis.KQ || {}));
