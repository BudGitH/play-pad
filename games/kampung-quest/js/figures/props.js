// Kampung Quest — little hand-held and table props for eating and drinking: a plate of nasi lemak, a bowl of
// mee soto, a roti prata plate, satay, kuih, a glass of teh tarik, plus a spoon and a morsel for the hand.
// Every prop is ONE merged, vertex-coloured mesh (one draw call, no shadow) built on first use and pooled, so a
// meal costs a handful of calls only while it lasts. F.Props.acquire(kind) -> Mesh (origin: bottom centre of
// the dish / the grip of the spoon), F.Props.release(mesh) puts it back; F.Props.kindFor(itemId) maps a menu id.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const G = () => F.Geo;
  const cache = {};
  const pool = {};
  let material = null;

  /** One painted piece: a geometry placed at p (and scaled / rotated) and tinted. */
  function piece(geo, hex, p, s, r) {
    G().place(geo, p, r, s);
    return G().paint(geo, hex);
  }
  const disc = (rt, rb, h, hex, p, s) =>
    piece(new THREE.CylinderGeometry(rt, rb, h, 16), hex, p, s);
  const blob = (r, hex, p, s) => piece(new THREE.SphereGeometry(r, 10, 7), hex, p, s);
  const box = (w, h, d, hex, p, r) => piece(new THREE.BoxGeometry(w, h, d), hex, p, null, r);

  /** A shallow round dish: a rim ring and a slightly lower well. */
  function dish(radius, rim, well) {
    return [
      disc(radius, radius * 0.78, 0.016, rim, [0, 0.008, 0]),
      disc(radius * 0.8, radius * 0.74, 0.004, well, [0, 0.016, 0]),
    ];
  }

  /** Nasi lemak: a mound of rice, half an egg, cucumber, sambal and a few anchovies. */
  function rice() {
    const list = dish(0.14, "#f7f4ea", "#eef3f0");
    list.push(blob(0.07, "#fbf8ef", [-0.015, 0.02, 0], [1, 0.6, 1]));
    list.push(blob(0.035, "#f6c945", [0.07, 0.03, 0.03], [1.2, 0.45, 1]));
    list.push(disc(0.022, 0.022, 0.008, "#7cb35a", [0.045, 0.024, -0.07]));
    list.push(disc(0.022, 0.022, 0.008, "#8fc46a", [0.075, 0.024, -0.05]));
    list.push(blob(0.03, "#c4341e", [-0.09, 0.026, 0.05], [1, 0.5, 1]));
    list.push(blob(0.012, "#6b4a2a", [-0.06, 0.024, -0.07], [1.4, 0.5, 1]));
    return list;
  }

  /** Mee soto / mee rebus: a deep bowl of golden broth with noodles and a sprig of herb. */
  function bowl() {
    const prof = [
      0, 0, 0.045, 0, 0.1, 0.045, 0.115, 0.075, 0.108, 0.078, 0.092, 0.05, 0.04, 0.012, 0, 0.012,
    ];
    const body = G().lathe(prof, 18, 0, Math.PI * 2);
    G().paint(body, "#f4f1e8");
    return [
      body,
      disc(0.098, 0.098, 0.004, "#d9a233", [0, 0.066, 0]),
      blob(0.06, "#f1dfa6", [0, 0.07, 0], [1, 0.4, 1]),
      blob(0.024, "#5fa34a", [0.035, 0.082, 0.02], [1, 0.5, 1]),
      blob(0.018, "#e8c36a", [-0.04, 0.078, -0.03], [1, 0.5, 1]),
    ];
  }

  /** Roti prata: two folded golden pieces and a little dish of curry. */
  function prata() {
    const list = dish(0.15, "#f7f4ea", "#eef3f0");
    list.push(box(0.14, 0.022, 0.09, "#e3a850", [-0.015, 0.03, 0.02], [0, 0.2, 0]));
    list.push(box(0.12, 0.02, 0.08, "#d9983f", [-0.01, 0.05, 0.02], [0, -0.3, 0]));
    list.push(disc(0.04, 0.034, 0.03, "#8a3d12", [0.09, 0.03, -0.07]));
    list.push(disc(0.034, 0.034, 0.004, "#c9702a", [0.09, 0.047, -0.07]));
    return list;
  }

  /** Chicken satay: four skewers of browned meat with a spoon of peanut sauce. */
  function satay() {
    const list = dish(0.15, "#f7f4ea", "#eef3f0");
    [-0.045, -0.015, 0.015, 0.045].forEach(function (z) {
      list.push(box(0.2, 0.005, 0.005, "#d8b46a", [0, 0.026, z]));
      [-0.04, 0, 0.04].forEach((x) =>
        list.push(blob(0.014, "#a96a2c", [x - 0.02, 0.034, z], [1.3, 0.8, 1])),
      );
    });
    list.push(disc(0.03, 0.026, 0.026, "#8a5a2c", [0.1, 0.028, 0.07]));
    return list;
  }

  /** Kuih lapis: a small plate with three coloured pieces. */
  function kuih() {
    const list = dish(0.1, "#fbf7ee", "#f1efe6");
    list.push(box(0.045, 0.022, 0.045, "#e87fa0", [-0.04, 0.03, 0.01], [0, 0.3, 0]));
    list.push(box(0.045, 0.022, 0.045, "#74b857", [0.03, 0.03, 0.03], [0, -0.2, 0]));
    list.push(box(0.045, 0.022, 0.045, "#f4d9a0", [0.0, 0.03, -0.04], [0, 0.1, 0]));
    return list;
  }

  /** A tall glass of teh tarik: a frothy top, milky tea below, a thin base. */
  function cup() {
    return [
      disc(0.037, 0.03, 0.095, "#c98a4b", [0, 0.05, 0]),
      disc(0.039, 0.039, 0.012, "#f4e8d2", [0, 0.1, 0]),
      disc(0.03, 0.03, 0.006, "#e8e4da", [0, 0.003, 0]),
    ];
  }

  /** A spoon seen from the grip: the handle runs down -y, the bowl sits at its far end. */
  function spoon() {
    return [
      box(0.01, 0.15, 0.006, "#c9ccd2", [0, -0.075, 0]),
      blob(0.026, "#d4d7dc", [0, -0.16, 0.004], [0.7, 1.1, 0.35]),
    ];
  }

  /** A pinch of food held in the fingers (rice, a torn piece of prata). */
  function morsel() {
    return [blob(0.024, "#ecc27a", [0, -0.03, 0.006], [1, 0.7, 0.9])];
  }

  /** The big shared platter of kabsa: a wide dish, a hill of spiced rice and golden chicken pieces on top. */
  function kabsa() {
    const list = dish(0.3, "#e9e2d2", "#f2ede0");
    list.push(blob(0.2, "#e6bf6a", [0, 0.03, 0], [1, 0.45, 1]));
    [0, 1, 2, 3, 4].forEach(function (i) {
      const a = (i / 5) * Math.PI * 2;
      list.push(
        blob(0.05, "#b8702c", [Math.cos(a) * 0.1, 0.075, Math.sin(a) * 0.1], [1.3, 0.7, 1]),
      );
    });
    list.push(blob(0.04, "#8a3d12", [0, 0.09, 0], [1.2, 0.8, 1.2]));
    list.push(blob(0.02, "#5fa34a", [0.12, 0.05, 0.1], [1, 0.5, 1]));
    return list;
  }

  /** A little bowl of dates. */
  function dates() {
    const list = [disc(0.07, 0.05, 0.035, "#e9e2d2", [0, 0.018, 0])];
    [0, 1, 2, 3, 4, 5].forEach(function (i) {
      const a = (i / 6) * Math.PI * 2;
      list.push(
        blob(0.019, "#4a2a16", [Math.cos(a) * 0.035, 0.045, Math.sin(a) * 0.035], [1.3, 0.8, 1]),
      );
    });
    list.push(blob(0.02, "#5a331c", [0, 0.055, 0], [1.3, 0.8, 1]));
    return list;
  }

  /** A small handle-less cup of Arabic coffee (a finjan): pale, with a thin dark drink. */
  function coffee() {
    return [
      disc(0.03, 0.02, 0.045, "#f4efe2", [0, 0.026, 0]),
      disc(0.027, 0.027, 0.004, "#b8863c", [0, 0.046, 0]),
      disc(0.024, 0.024, 0.006, "#e8e0cc", [0, 0.003, 0]),
    ];
  }

  /** A dallah (Arabic coffee pot): a brass bell body, a long curved spout and a lid. */
  function dallah() {
    const prof = [0, 0, 0.07, 0, 0.09, 0.05, 0.05, 0.15, 0.035, 0.2, 0, 0.2];
    const body = G().lathe(prof, 14, 0, Math.PI * 2);
    G().paint(body, "#c9a24a");
    return [
      body,
      box(0.02, 0.02, 0.15, "#b98f3a", [0, 0.13, 0.12], [0.5, 0, 0]),
      blob(0.022, "#d9b45a", [0, 0.215, 0], [1, 0.8, 1]),
      box(0.012, 0.1, 0.02, "#b98f3a", [0, 0.11, -0.07]),
    ];
  }

  /** The sufra: a cream floor cloth with a thin red band at each end. */
  function sufra() {
    return [
      box(1.9, 0.008, 1.3, "#f1e6c8", [0, 0.004, 0]),
      box(1.9, 0.009, 0.05, "#a83a2a", [0, 0.005, 0.6]),
      box(1.9, 0.009, 0.05, "#a83a2a", [0, 0.005, -0.6]),
    ];
  }

  /** A closed book (the Qur'an): a green cover with a gold band, lying flat. */
  function book() {
    return [
      box(0.17, 0.035, 0.23, "#1f6b4a", [0, 0.018, 0]),
      box(0.15, 0.03, 0.21, "#f6f1e4", [0.005, 0.018, 0]),
      box(0.1, 0.037, 0.04, "#d9b04a", [-0.0, 0.019, 0.05]),
    ];
  }

  /** A paper carrier bag with two handles (hangs from the hand: origin at the top of the handles). */
  function bag() {
    return [
      box(0.15, 0.17, 0.08, "#d9b27a", [0, -0.17, 0]),
      box(0.15, 0.02, 0.082, "#c49a60", [0, -0.09, 0]),
      box(0.012, 0.07, 0.012, "#a8803f", [-0.04, -0.035, 0]),
      box(0.012, 0.07, 0.012, "#a8803f", [0.04, -0.035, 0]),
      box(0.09, 0.012, 0.012, "#a8803f", [0, 0, 0]),
    ];
  }

  /** A small gift box with a red ribbon (held in the hand, origin at its base). */
  function giftbox() {
    return [
      box(0.14, 0.09, 0.1, "#f3ede0", [0, 0.045, 0]),
      box(0.145, 0.092, 0.02, "#d7452f", [0, 0.045, 0]),
      box(0.02, 0.092, 0.105, "#d7452f", [0, 0.045, 0]),
    ];
  }

  const BUILD = {
    bag,
    giftbox,
    rice,
    bowl,
    prata,
    satay,
    kuih,
    cup,
    spoon,
    morsel,
    kabsa,
    dates,
    coffee,
    dallah,
    sufra,
    book,
  };
  /** Menu item -> the dish on the table and whether it is eaten with a spoon, by hand or drunk. */
  const ITEMS = {
    roti_prata: ["prata", "hand"],
    murtabak: ["prata", "hand"],
    nasi_lemak: ["rice", "spoon"],
    nasi_goreng: ["rice", "spoon"],
    mee_soto: ["bowl", "spoon"],
    mee_rebus: ["bowl", "spoon"],
    satay_ayam: ["satay", "hand"],
    teh_tarik: ["cup", "drink"],
    choc_malt_ais: ["cup", "drink"],
    bottled_water: ["cup", "drink"],
    kuih_lapis: ["kuih", "hand"],
    home_nasi: ["rice", "spoon"],
    home_kabsa: ["rice", "hand"],
  };

  /** The shared vertex-colour material (soft, matt, no shadows). */
  function mat() {
    if (!material)
      material = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.62,
        metalness: 0,
      });
    return material;
  }

  /** Dish kind and eating style for a menu item id: { kind, how } (a plate to eat by hand for unknown food). */
  function kindFor(itemId) {
    const row = ITEMS[itemId] || ["kuih", "hand"];
    return { kind: row[0], how: row[1] };
  }

  /** Take a prop of a kind from the pool (or build it); the mesh is visible, unparented and not shadowed. */
  function acquire(kind) {
    const free = pool[kind] || (pool[kind] = []);
    let m = free.pop();
    if (!m) {
      if (!cache[kind]) cache[kind] = G().merge(BUILD[kind]());
      m = new THREE.Mesh(cache[kind], mat());
      m.name = "prop-" + kind;
      m.userData.propKind = kind;
      m.castShadow = false;
      m.receiveShadow = false;
    }
    m.visible = true;
    m.position.set(0, 0, 0);
    m.rotation.set(0, 0, 0);
    m.scale.setScalar(1);
    return m;
  }

  /** Give a prop back: off the scene, hidden, ready for the next meal. */
  function release(m) {
    if (!m) return;
    if (m.parent) m.parent.remove(m);
    m.visible = false;
    (pool[m.userData.propKind] = pool[m.userData.propKind] || []).push(m);
  }

  /** More dishes and which menu items are served on them (props-more.js). */
  function learn(builds, items) {
    Object.assign(BUILD, builds);
    Object.assign(ITEMS, items);
    F.Props.KINDS = Object.keys(BUILD);
  }

  const make = { disc, blob, box, dish };
  F.Props = { acquire, release, kindFor, learn, make, KINDS: Object.keys(BUILD) };
})((window.KQ = window.KQ || {}));
