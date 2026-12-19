// Kampung Quest — every neighbour is humanoid. Only the Lego boy and girl heroes keep the toy body; the
// 16 cast neighbours, the two Haramain guides and the world-event actors are built from the humanoid
// kit (humanoid-parts.js) in the same rounded cartoon style as Dani and Iqbal, with natural
// proportions for grown-ups and the "kid" proportion for children. The cast specs keep their identity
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
  };
  /** Level of detail of a neighbour's body (the heroes are 1): about 2k triangles each. */
  const NPC_DETAIL = 0.8;
  /** The elderly are a little shorter than the other grown-ups. */
  const ELDERS = { nenek: 0.93, atuk: 0.94 };

  /** Swap a toy hair head spec for the humanoid hair and mark every piece `human` (fewer segments; hoods are cut for the humanoid face). */
  F.humanizeHead = function (head) {
    if (!head || head.human) return head;
    const out = Object.assign({}, head, { human: true }); // human: low-poly build, hoods cut for the face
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
    spec.head = F.humanizeHead(spec.head); // a derived spec may have brought its own toy hair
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

  /** Make every neighbour humanoid (the toy heroes are not in CAST except "hero", which stays). */
  F.humanizeCast = function () {
    Object.keys(F.CAST).forEach((id) => {
      if (id !== "hero") F.humanizeSpec(F.CAST[id]);
    });
  };
  F.humanizeCast();
})((window.KQ = window.KQ || {}));
