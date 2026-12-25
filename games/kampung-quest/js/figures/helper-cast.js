// Kampung Quest, PLAY-019: the faces of the mission helpers (a kiosk keeper, a station officer, a bazaar friend,
// a lost child and its mother in Singapore; a water volunteer, a shuttle helper, a mother, a lost child, a
// volunteer and a little boy in Makkah and Madinah). Copies of existing cast specs with new colours, all modest,
// so the figure builder needs nothing new (same pattern as life-cast.js).
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const C = F.CAST;

  /** A copy of a cast spec with some fields replaced (id and name are always new). */
  function like(base, id, name, over) {
    return Object.assign({}, C[base], { id, name }, over || {});
  }

  /** Clothes in one colour, with a skirt (or a plain robe) to match. */
  function dressed(tone, lower) {
    return {
      torso: tone,
      arms: tone,
      legs: lower || tone,
      skirt: { top: tone, upper: tone, lower: lower || tone },
    };
  }

  const tudung = (colour) => ({ type: "tudung", colour, accent: "#ffffff" });
  const EXTRA = {
    cik_dewi: like(
      "librarian_farah",
      "cik_dewi",
      "Cik Dewi",
      Object.assign(dressed("#b5477a", "#8f3a63"), { head: tudung("#f6e4ee") }),
    ),
    aunty_rose: like("aunty_mei", "aunty_rose", "Aunty Rose", {
      torso: "#3d8f7a",
      arms: "#3d8f7a",
      legs: "#34495e",
    }),
    mr_tan: like("uncle_lim", "mr_tan", "Mr Tan", {
      torso: "#2f5fa8",
      arms: "#2f5fa8",
      legs: "#2b2f3a",
      head: { type: "cap", colour: "#1f3f78", peak: "#162f5c", badge: "#f6c945", hair: "#2a1c14" },
    }),
    pakcik_ghani: like("atuk", "pakcik_ghani", "Pakcik Ghani", {
      torso: "#7a5a2c",
      arms: "#7a5a2c",
      legs: "#4a3a22",
    }),
    kid_aina: like(
      "kid_aisyah",
      "kid_aina",
      "Aina",
      Object.assign(dressed("#f2b13c", "#d9922a"), { head: tudung("#fff3d6") }),
    ),
    puan_zainab: like(
      "makcik_siti",
      "puan_zainab",
      "Puan Zainab",
      Object.assign(dressed("#2f7466", "#25594f"), { head: tudung("#e8f1ee") }),
    ),
    kak_lina: like(
      "librarian_farah",
      "kak_lina",
      "Kak Lina",
      Object.assign(dressed("#e86a8a", "#b8496a"), { head: tudung("#fbe3ea") }),
    ),
    ranger_mei: like("uncle_lim", "ranger_mei", "Ranger Mei", {
      torso: "#5f7a3a",
      arms: "#5f7a3a",
      legs: "#6b5a3f",
      head: { type: "cap", colour: "#6b5a3f", peak: "#54462f", badge: "#f6c945", hair: "#1c1512" },
    }),
    abang_hafiz: like("hawker_ali", "abang_hafiz", "Abang Hafiz", {
      torso: "#e23b2e",
      arms: "#e23b2e",
      legs: "#f4c430",
    }),
    pakcik_man: like("pakcik_rahman", "pakcik_man", "Pakcik Man", {
      torso: "#7a8f6a",
      arms: "#7a8f6a",
      legs: "#4a4338",
    }),
    kid_priya: like("kid_wei", "kid_priya", "Priya", {
      torso: "#f2a23c",
      arms: "#f2a23c",
      legs: "#7b3f9e",
    }),
    pakcik_salleh: like("pakcik_rahman", "pakcik_salleh", "Pakcik Salleh", {
      torso: "#1f6f8f",
      arms: "#1f6f8f",
      legs: "#3a3f4a",
    }),
    cik_melati: like(
      "librarian_farah",
      "cik_melati",
      "Cik Melati",
      Object.assign(dressed("#d9a22b", "#b5831d"), { head: tudung("#5a3a1a") }),
    ),
    abang_faris: like("hawker_ali", "abang_faris", "Abang Faris", {
      torso: "#e2683a",
      arms: "#e2683a",
      legs: "#2f4a6a",
    }),
    pakcik_hamzah: like("imam_hakim", "pakcik_hamzah", "Pakcik Hamzah", {
      torso: "#f3f1ea",
      arms: "#f3f1ea",
      legs: "#f3f1ea",
      skirt: { top: "#f3f1ea", upper: "#f3f1ea", lower: "#f3f1ea" },
      head: { type: "kopiah", colour: "#fbfaf5", accent: "#2f8f5a" },
    }),
    brother_yusuf: like("pakcik_rahman", "brother_yusuf", "Brother Yusuf", {
      torso: "#f2a93c",
      arms: "#f3f1ea",
      legs: "#3a3f4a",
    }),
    hajjah_ruqayyah: like(
      "dr_nurul",
      "hajjah_ruqayyah",
      "Hajjah Ruqayyah",
      Object.assign(dressed("#5a4890", "#473a75"), { head: tudung("#efe9f7") }),
    ),
    kid_ilyas: like("kid_irfan", "kid_ilyas", "Ilyas", {
      torso: "#3f74e8",
      arms: "#3f74e8",
      legs: "#f3f1ea",
    }),
    uncle_idris: like("imam_hakim", "uncle_idris", "Uncle Idris", {
      torso: "#a9784a",
      arms: "#a9784a",
      legs: "#a9784a",
      skirt: { top: "#a9784a", upper: "#a9784a", lower: "#a9784a" },
      head: { type: "kopiah", colour: "#f7f2e2", accent: "#7a4a1f" },
    }),
    khalah_maryam: like(
      "dr_nurul",
      "khalah_maryam",
      "Khalah Maryam",
      Object.assign(dressed("#1f5f52", "#184a40"), { head: tudung("#e9d9b0") }),
    ),
    brother_tariq: like("pakcik_rahman", "brother_tariq", "Brother Tariq", {
      torso: "#1f6f52",
      arms: "#f3f1ea",
      legs: "#2c3138",
    }),
    pakcik_anwar: like("imam_hakim", "pakcik_anwar", "Pakcik Anwar", {
      torso: "#d9cfae",
      arms: "#d9cfae",
      legs: "#d9cfae",
      skirt: { top: "#d9cfae", upper: "#d9cfae", lower: "#d9cfae" },
      head: { type: "kopiah", colour: "#f7f2e2", accent: "#2f8f5a" },
    }),
    amm_salim: like("imam_hakim", "amm_salim", "Amm Salim", {
      torso: "#8a5a6a",
      arms: "#8a5a6a",
      legs: "#8a5a6a",
      skirt: { top: "#8a5a6a", upper: "#8a5a6a", lower: "#8a5a6a" },
      head: { type: "kopiah", colour: "#f7f2e2", accent: "#8a2f4a" },
    }),
    khalah_huda: like(
      "dr_nurul",
      "khalah_huda",
      "Khalah Huda",
      Object.assign(dressed("#2f4a7a", "#24385c"), { head: tudung("#f2e3c6") }),
    ),
    abu_faris: like("pakcik_rahman", "abu_faris", "Abu Faris", {
      torso: "#7a5a38",
      arms: "#f3f1ea",
      legs: "#4a3b2a",
    }),
    kid_zayd: like("kid_irfan", "kid_zayd", "Zayd", {
      torso: "#4bb36a",
      arms: "#4bb36a",
      legs: "#f3f1ea",
    }),
  };
  Object.keys(EXTRA).forEach((id) => (C[id] = EXTRA[id]));
  F.HELPER_CAST = Object.keys(EXTRA);
  F.humanizeCast(); // the helpers are humanoid too (idempotent)
})((window.KQ = window.KQ || {}));
