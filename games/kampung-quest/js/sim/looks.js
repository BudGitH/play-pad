/* ============================================================================
 * FILE: looks.js
 * PURPOSE: Whole looks as pure data: a "look" is { hero, wardrobe } (who, and what they wear). Gives
 *          the wardrobe's "Surprise me" (a random look that is always valid and modest) and the three
 *          saved looks (presets), cleaned like the rest of the save.
 * BUSINESS CONTEXT: owner request "add variety when changing clothes, hairstyles": try something
 *   new in one tap, and keep three favourites to put on again.
 * DEPENDENCIES: KQ.Sim.Wardrobe, KQ.Sim.Hero (load them first). Pure: no THREE, no DOM.
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/wardrobe-looks.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};
  const Hero = () => KQ.Sim.Hero;
  const C = () => KQ.Sim.Catalog;
  /** How many looks the player can keep. */
  const SLOTS = 3;

  /** A random pick from a list (rng gives 0 <= n < 1). */
  const pickFrom = (list, rng) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];

  /** One valid look for a gender. rng is any function returning 0 <= n < 1 (Math.random in the game). */
  function random(gender, rng) {
    const H = Hero();
    const base = H.start(gender, H.DEFAULT);
    const rules = H.wardrobeFor(base.hero.gender);
    const o = pickFrom(rules.OUTFITS, rng);
    const w = { wear: o.id, tone: pickFrom(o.palette, rng).id };
    w.pattern = pickFrom(rules.patternsOf(w), rng);
    w.hairTone = pickFrom(C().ids(C().HAIR_TONES), rng);
    w.hat = pickFrom(rules.hatsOf(), rng);
    if (!rules.girl) w.hair = pickFrom(C().ids(C().HAIRS), rng);
    if (rng() < 0.4) w.shoes = pickFrom(C().ids(C().SHOES), rng);
    w.extras = C()
      .ids(C().EXTRAS)
      .filter(() => rng() < 0.22);
    const hero = Object.assign({}, base.hero);
    if (rules.girl) {
      hero.style = pickFrom(H.STYLES, rng).id;
      hero.scarf = pickFrom(H.SCARVES, rng).id;
    }
    return clean({ hero, wardrobe: w });
  }

  /** A hijab is her headwear and her scarf: a hat (a helmet fits over it) or a second scarf comes off. */
  function uncover(wardrobe) {
    if (!C().isHelmet(wardrobe.hat)) delete wardrobe.hat;
    if (!wardrobe.extras) return;
    wardrobe.extras = wardrobe.extras.filter((x) => x !== "scarf");
    if (!wardrobe.extras.length) delete wardrobe.extras;
  }

  /** Clean one look: the hero through Sim.Hero, the clothes through that hero's own rules. */
  function clean(raw) {
    const ok = raw !== null && typeof raw === "object" && !Array.isArray(raw);
    const hero = Hero().sanitize(ok ? raw.hero : null);
    const wardrobe = Hero()
      .wardrobeFor(hero.gender)
      .sanitize(ok ? raw.wardrobe : null);
    const girl = hero.gender === "girl";
    if (girl && Hero().isCovered(hero)) uncover(wardrobe);
    return { hero, wardrobe };
  }

  /** The saved looks as a list of SLOTS entries, each null or a clean look (anything else is empty). */
  function sanitizePresets(raw) {
    const list = Array.isArray(raw) ? raw : [];
    const out = [];
    for (let i = 0; i < SLOTS; i += 1)
      out.push(
        list[i] && typeof list[i] === "object" && !Array.isArray(list[i]) ? clean(list[i]) : null,
      );
    return out;
  }

  KQ.Sim.Looks = { SLOTS, random, clean, sanitizePresets };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
