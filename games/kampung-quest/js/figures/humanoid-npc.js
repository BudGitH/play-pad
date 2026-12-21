// Kampung Quest — every neighbour is humanoid. Only the Lego boy and girl heroes keep the toy body; the
// 16 cast neighbours, the two Haramain guides and the world-event actors are built from the humanoid
// kit (humanoid-parts.js) in the same rounded cartoon style as Dani and Iqbal, with natural
// proportions for grown-ups and the "kid" proportion for children. The two default heroes (the boy
// "Adam" and the girl "Aina") are humanoid too (PLAY-018): same kid body, a touch taller than the
// neighbours' children, and their own colours, face and clothes. The cast specs keep their identity
// (skin, clothes, colours, print, hijab / tudung / songkok, glasses, beard, wrinkles); this file only
// flips the body kind and swaps the toy hair for the humanoid hair, in place, once at load.
//   F.humanizeSpec(spec)  -> the same spec object, now a humanoid (idempotent)
//   F.humanizeCast()      -> every CAST entry except the toy heroes
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  /** Toy hair head types and their humanoid twins (hats, tudung, songkok and kopiah are shared). */
  const HAIR = {
    hair_short: "human_short",
    hair_bun: "human_bun",
    hair_quiff: "human_quiff",
    hair_buzz: "human_buzz",
    hair_bald: "human_bald",
    girl_ponytail: "human_ponytail",
    girl_braids: "human_braids",
    girl_bun: "human_gbun",
    girl_bob: "human_bob",
  };
  /** Level of detail of a neighbour's body (the heroes are 1): about 2k triangles each. */
  const NPC_DETAIL = 0.8;
  /** The elderly are a little shorter than the other grown-ups. */
  const ELDERS = { nenek: 0.97, atuk: 0.94 };

  /** Swap a toy hair head spec for the humanoid hair and mark every piece `human` (fewer segments; hoods are cut for the humanoid face). */
  F.humanizeHead = function (head, hero) {
    if (!head || (head.human && (!hero || head.hero))) return head;
    const out = Object.assign({}, head, { human: true }); // human: low-poly build, hoods cut for the face
    if (hero) out.hero = true; // the hero's own Blender head: hats and hair are refitted to it (hero-body.js)
    if (HAIR[head.type]) out.type = HAIR[head.type];
    return out;
  };

  /** A man's beard and moustache (face flags) become real hair on his head piece (humanoid-beard.js). */
  function attachFacialHair(spec) {
    const f = spec.face;
    const head = spec.head;
    if (!f || !head || !head.human || (!f.beard && !f.moustache)) return;
    const style = f.beard === true ? "full" : f.beard || false;
    head.facial = {
      beard: style,
      moustache: Boolean(f.moustache),
      colour: f.hairColour || "#2a1c14",
      skin: spec.skin,
    };
  }

  /** Make a cast spec humanoid, in place. */
  F.humanizeSpec = function (spec) {
    if (!spec) return spec;
    const real = Boolean(F.heroHeadRadius && F.heroHead) && !spec.heroBody;
    if (real) spec.heroLook = true; // the heroes' own skull, shoulders and limbs (hero-body.js, PLAY-022)
    spec.head = F.humanizeHead(spec.head, real); // a derived spec may have brought its own toy hair
    if (real && spec.head) spec.head = Object.assign({}, spec.head, { nape: true }); // the neighbours' hems clear the scalp (hero-body.js)
    attachFacialHair(spec);
    if (spec.body === "human") return spec;
    spec.body = "human";
    spec.proportion = spec.kid ? "kid" : "adult";
    if (ELDERS[spec.id]) spec.scale = ELDERS[spec.id];
    spec.footwear = "shoe";
    spec.shorts = false;
    spec.detail = NPC_DETAIL;
    spec.hands = null;
    spec.band = null;
    return spec;
  };

  /** The heroes are a little older (taller) than the neighbours' children: the kid build, 3 % taller (about 1.38 m). */
  const HERO_SCALE = 1.03;

  /**
   * Make a hero spec humanoid, in place: the kid body at the hero's height, a closed shoe, the hero's own head
   * and face kept. The boy keeps his white gloves (`spec.hands`, the colour-family rule in the game CLAUDE.md);
   * the toy's shoe bands do not exist on a body.
   */
  F.humanizeHero = function (spec) {
    if (!spec || spec.body === "human") return spec;
    spec.head = F.humanizeHead(spec.head, true);
    Object.assign(spec, {
      body: "human",
      proportion: "kid",
      scale: HERO_SCALE,
      footwear: "shoe",
      shorts: false,
      detail: 1,
      band: null,
      heroBody: true, // the Blender-modelled body of hero-body.js (PLAY-020)
    });
    if (spec.sleeves === "bare") Object.assign(spec, { sleeves: "short", arms: spec.torso }); // a jacket has sleeves
    if (spec.face) spec.face = Object.assign({}, spec.face, { mouth: "smile", focused: false }); // a calm smile, no toy grin
    return spec;
  };

  /** Make every neighbour and both default heroes humanoid (Dani and Iqbal are humanoid by their own sheet). */
  F.humanizeCast = function () {
    Object.keys(F.CAST).forEach((id) => {
      if (id === "hero") F.humanizeHero(F.CAST.hero);
      else F.humanizeSpec(F.CAST[id]);
    });
    F.humanizeHero(F.HERO_GIRL);
  };
  F.humanizeCast();
})((window.KQ = window.KQ || {}));
