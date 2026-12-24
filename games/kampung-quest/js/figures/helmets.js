/* ============================================================================
 * FILE: helmets.js
 * PURPOSE: The four helmets of the dress-up suits (fire chief, fire dragon, space explorer, space cat) for every
 *          hero, and the one list of which head pieces are hats, have a brim or are helmets (F.Hats).
 * BUSINESS CONTEXT: features/kampung-quest-helmets/requirements.md (PLAY-031): a firefighter and an astronaut
 *   without a helmet are half dressed; for children it should be a funny one.
 * HOW IT WORKS: one Blender model each (helmet-data.js), in metres round the middle of the head all heroes share.
 *   A point names a colour slot; "main" and "trim" come from the clothes, the rest are the helmet's own.
 *   Three users: the wardrobe's pictures (F.helmetPiece), Dani (F.helmetGeometry on his skull, dani-look.js) and
 *   the boy's and girl's kit (F.helmetKitPiece, villager-mesh.js). Hair or a hijab is worn inside.
 * DEPENDENCIES: THREE (r147), helmet-data.js, geometry.js, materials.js, wardrobe-catalog.js (shade).
 *   Must load before headpieces.js. Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});

  // ---------- which head pieces are what ----------
  const HAT = /^(songkok|kopiah|kufi|cap|sunhat|beanie|bucket)$/;
  const WIDE = /^(sunhat|bucket)$/;
  const HELMET = /^helm_/;
  const isHelmet = (type) => HELMET.test(type || "");
  F.Hats = {
    /** Any hat or helmet worn over hair. */
    is: (type) => HAT.test(type || "") || isHelmet(type),
    /** Comes off for the prayer and under a rider's helmet: it would meet the floor or the shell. */
    brimmed: (type) => type === "cap" || WIDE.test(type || "") || isHelmet(type),
    /** A brim all round. */
    wide: (type) => WIDE.test(type || ""),
    isHelmet,
    /** A helmet all round the head: ears and the back of the skull are inside it. */
    isGlobe: (type) => /^helm_(space|cat)$/.test(type || ""),
  };

  /**
   * Is this head piece off in a posture? Brims and helmets in the prayer (F.capBack poses); a helmet in bed too; any hat
   * at the wheel under a car's or the lorry's roof (rig.hatOff, vehicles.js): real cabins have no room over a hat; any
   * hat in the barber's chair (rig.hatOff = "chair", visit-stage.js).
   * @param {string} type the head piece  @param {Function} [pose] the pose function (F.POSES)  @param {object} [rig] who
   */
  F.Hats.offIn = function (type, pose, rig) {
    if (rig && (rig.hatOff === "chair" || (rig.hatOff && pose === F.POSES.drive))) return F.Hats.is(type); // prettier-ignore
    if (!pose || !(pose.capBack || pose === F.POSES.lie)) return false; // the common case: this runs each frame for each figure
    return pose.capBack ? F.Hats.brimmed(type) : isHelmet(type);
  };

  // ---------- colours ----------
  /** Slots with the same colour on every helmet. */
  const OWN = {
    ...{ white: "#fffdf6", ink: "#2a2024", gold: "#f0b92c", hot: "#e2481f", glow: "#ffe27a" },
    ...{ cream: "#f3dfae", steel: "#b9c0c9", pink: "#fbd3e2", paw: "#d9518c", lining: "#3a3038" },
  };
  /** Colour of every slot for a head spec { colour, accent }. */
  function colours(hd) {
    const { shade } = KQ.Sim.Catalog;
    const made = { main: hd.colour, trim: hd.accent };
    return Object.assign(
      made,
      { deep: shade(hd.colour, -0.28), lite: shade(hd.colour, 0.22) },
      OWN,
    );
  }

  // ---------- the models ----------
  const TO_M = 1e-4;
  const opened = {};
  /** Base64 to a typed array. */
  function unpack(text, Type) {
    return new Type(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer);
  }
  /** One helmet as typed arrays: points (m, from the middle of the head), triangles, slot of each point. */
  function model(type) {
    if (opened[type]) return opened[type];
    const d = F.HelmetData.pieces[type];
    if (!d) throw new Error("no helmet " + type);
    const p = Float32Array.from(unpack(d.p, Int16Array), (v) => v * TO_M);
    return (opened[type] = { p, t: unpack(d.t, Uint16Array), s: unpack(d.s, Uint8Array) });
  }

  /**
   * A helmet as a plain geometry with its colours on the points.
   * @param {object} hd the head spec { type, colour, accent }
   * @param {object} at { k, x, y, z }: scale from metres and where the middle of the head is
   * @returns {THREE.BufferGeometry}
   */
  F.helmetGeometry = function (hd, at) {
    const m = model(hd.type);
    const g = new THREE.BufferGeometry();
    const p = m.p.map((v, i) => v * at.k + [0, at.y, at.z][i % 3]);
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setIndex(Array.from(m.t));
    g.computeVertexNormals();
    F.Geo.paint(g, "#ffffff");
    const hex = colours(hd);
    const lin = F.HelmetData.slots.map((s) => F.lin(hex[s]));
    m.s.forEach((s, i) => g.attributes.color.setXYZ(i, lin[s].r, lin[s].g, lin[s].b));
    return g;
  };

  /** The toy head of the wardrobe's pictures (head units): its middle, and head units to a metre. */
  const TOY = { k: 0.105 / 0.2422, y: 0.097, z: 0 };
  /** What is worn inside: the hijab, her hair, or short hair. */
  function inside(hd) {
    if (hd.hood) return Object.assign({ human: hd.human }, hd.hood);
    if (hd.style)
      return { type: hd.style === "braids" ? "girl_braids" : "girl_bob", colour: hd.hair };
    return { type: hd.human ? "human_crop" : "hair_short", human: hd.human, colour: hd.hair };
  }
  /** A helmet on the plain head, with the hair or hijab under it (headpieces.js caches it). */
  F.helmetPiece = function (hd) {
    const under = F.headPieceGeometry(inside(hd)).clone();
    return F.Geo.merge([under, F.helmetGeometry(hd, TOY)]);
  };

  // ---------- the kit of the boy and the girl ----------
  /** Middle of the kit's head (m), and its bone. */
  const HEAD_Y = 1.1242;
  const HEAD_BONE = 8;
  const zoneOf = (slot) => "helm_" + slot;
  /** The first of the helmets' own colour zones in the kit (added at the first helmet: the kit loads after this file). */
  function firstZone() {
    const { zones } = F.VillagerKit;
    if (!zones.includes("helm_main")) zones.push(...F.HelmetData.slots.map(zoneOf));
    return zones.indexOf(zoneOf(F.HelmetData.slots[0]));
  }

  /** The colours of a helmet as hues of the kit's zones (hero-look.js). */
  F.helmetHues = function (hd) {
    const hex = colours(hd);
    return Object.fromEntries(F.HelmetData.slots.map((s) => [zoneOf(s), hex[s]]));
  };

  /** Bits of the body's triangles nobody sees in a space helmet: the ears and the back of the skull. */
  function insideGlobe() {
    const q = F.VillagerMesh.piece("body");
    const bits = new Uint8Array(Math.ceil(q.t.length / 24));
    const inside = (i) => q.p[i * 3 + 1] > 0.93 && q.p[i * 3 + 2] < 0.03;
    for (let k = 0; k < q.t.length; k += 3)
      if ([0, 1, 2].every((e) => inside(q.from[q.t[k + e]])))
        bits[(k / 3) >> 3] |= 1 << ((k / 3) & 7);
    return bits;
  }

  /** A helmet as a piece of the villager kit (the arrays of villager-mesh.js), all of it on the head's bone. */
  F.helmetKitPiece = function (type) {
    const m = model(type);
    const n = m.s.length;
    const zone0 = firstZone();
    const each = (Type, f) => Type.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : f));
    return {
      n,
      p: m.p.map((v, i) => (i % 3 === 1 ? v + HEAD_Y : v)),
      bones: each(Uint8Array, HEAD_BONE),
      shares: each(Uint8Array, 255),
      light: new Uint8Array(n).fill(255),
      from: Uint16Array.from({ length: n }, (_, i) => i),
      zone: m.s.map((s) => s + zone0),
      uv: new Uint16Array(n * 2).fill(32768),
      t: m.t,
      hide: F.Hats.isGlobe(type) ? insideGlobe() : null,
      ear: null,
    };
  };
})((window.KQ = window.KQ || {}));
