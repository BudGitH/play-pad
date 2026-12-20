// Kampung Quest — the families who live in the two homes (humanoid, modest, natural proportions): Ibu, Ayah and
// little Adik in the kampung flat, Umm and Abu in the Makkah flat. Each spec is a copy of an existing neighbour
// with its own name and clothes, so they use the same body kit (F.build(id)); built by game/home-family.js the
// first time the hero steps inside, never in the street.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});

  /** A deep copy of a cast spec with changes laid over it (a missing source gives null). */
  function variant(from, over) {
    const src = F.CAST[from];
    if (!src) return null;
    const copy = JSON.parse(JSON.stringify(src));
    return Object.assign(copy, over);
  }

  /** Adik is a little one (about 1.12 m): the kid body at 0.85 of a ten-year-old. */
  const LITTLE = 0.85;

  const FAMILY = {
    home_ibu: variant("makcik_siti", {
      id: "home_ibu",
      name: "Ibu",
      torso: "#b05a8a",
      arms: "#b05a8a",
      legs: "#b05a8a",
      skirt: { top: "#b05a8a", upper: "#b05a8a", lower: "#8a3f6a" },
      head: { type: "tudung", colour: "#efe4f2", accent: "#ffffff" },
    }),
    home_ayah: variant("pakcik_rahman", {
      id: "home_ayah",
      name: "Ayah",
      head: { type: "songkok", colour: "#1c1c22", hair: "#2a1c14" },
    }),
    home_adik: variant("kid_aisyah", { id: "home_adik", name: "Adik", scale: LITTLE }),
    home_umm: variant("makcik_siti", {
      id: "home_umm",
      name: "Umm",
      torso: "#2b3a4a",
      arms: "#2b3a4a",
      legs: "#2b3a4a",
      skirt: { top: "#2b3a4a", upper: "#2b3a4a", lower: "#222d3a" },
      head: { type: "tudung", colour: "#2b3a4a", accent: "#d9b04a" },
    }),
    home_abu: variant("imam_hakim", { id: "home_abu", name: "Abu" }),
  };
  Object.keys(FAMILY).forEach((id) => {
    if (FAMILY[id]) F.CAST[id] = FAMILY[id];
  });
  F.HOME_FAMILY = {
    hdb: ["home_ibu", "home_ayah", "home_adik"],
    makkah: ["home_umm", "home_abu"],
  };
  F.humanizeCast(); // the family is humanoid too (idempotent)
})((window.KQ = window.KQ || {}));
