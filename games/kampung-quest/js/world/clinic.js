/* ============================================================================
 * FILE: clinic.js
 * PURPOSE: The family clinic of the kampung (KQ.WorldParts.Clinic): the hall with its desk, waiting seats, a corner of
 *          toys and the number board, and the doctor's room behind a glazed partition: couch and curtain, scale and
 *          measuring rod, the light box for the eye test, the doctor's table and the washbasin. Also the places a visit
 *          goes through (KQ.ShopSpots "clinic").
 * BUSINESS CONTEXT: PLAY-033 ("add a clinic too so users can interact as well, and doctor visits"). Bright, friendly and
 *   gentle: no needles, no pain, no frightening pictures.
 * DEPENDENCIES: corner-shops.js (a unit of the row), env-data-clinic.js (the models: models/clinic_set.py), shop-spots.js.
 *   The visit itself: js/data/clinic-visit.js, js/game/shop-visit.js.
 * HOW TO TEST: tests/kampung-quest-clinic.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const C = P.CornerShops;
  const PI = Math.PI;
  const { FLOOR } = C;
  /** The doctor's room: its left side, its front, and the opening in the front. */
  const ROOM = { a: -0.2, d: 5, open: [0.3, 1.45] };
  /** `seat`: where the visitor sits on the couch, over the step. */
  const COUCH = { a: 3.3, d: 8.94, top: 0.725, seat: 2.8 };
  const SCALE = { a: 0.28, d: 8.95, plate: 0.076 };
  /** Where the doctor on duty stands. */
  const DUTY = { a: 3.3, d: 5.75 };
  const WHITE = { c: { shelf: 0xf2f5f4 } };
  const LOOK = { floor: "floor|plain|#eef3f0", floorTint: 0xe4ece8, border: 0x7fc4b6, dado: 0xffffff, dadoArt: "wtile|#e6f2ee", wallArt: "paper|stripe|#f8f8f2|#eff5ee|#dcebe4", wood: 0x2a9484, trim: 0xf8f8f4, ceil: 0xffffff, ceilArt: "wtile|#f3f6f3", beams: 0 }; // prettier-ignore

  /** The glass front toward the five-foot way, with the doorway at its right end. */
  function glassFront(R) {
    const { B, F, half } = R;
    const [a0, a1] = [-half, 1.75];
    const p = F.at((a0 + a1) / 2, 0);
    B.plane("glass", p.x, 1.62, p.z, a1 - a0, 2.9, 0);
    const bar = (a, w, y0, y1) => {
      const q = F.at(a, 0);
      B.aabb("chrome", q.x - w / 2, y0, q.z - 0.035, q.x + w / 2, y1, q.z + 0.035, 0xf4f7f6);
    };
    [a0 + 0.03, -2.3, -0.28, a1].forEach((a) => bar(a, 0.06, FLOOR, 3.1));
    [
      [FLOOR, FLOOR + 0.1],
      [2.45, 2.5],
    ].forEach(([y0, y1]) => bar((a0 + a1) / 2, a1 - a0, y0, y1));
    F.box(a0, a1, -0.08, 0.08, "clinic-glass");
  }

  /** The desk with its low part for children, the white shelves behind it, the number board over it. */
  function desk(R) {
    const { F, rec, deep } = R;
    F.put("clinic_desk", -2.4, 6.55);
    F.box(-3.87, -0.93, 6.15, 6.9, "desk");
    rec.piece("desk", ...Object.values(F.rect(-3.84, -0.96, 6.19, 6.89)));
    ["shelf_boxes", "shelf_bottles", "shelf_boxes", "shelf_jars"].forEach((name, i) =>
      C.stand(R, name, -3.82 + i, deep, 0, [1, 0.36], WHITE),
    );
    F.put("clinic_number", -2.4, 6.5, 2.5);
    [-0.3, 0.3].forEach((o) => {
      const p = F.at(-2.4 + o, 6.5);
      R.B.aabb("chrome", p.x - 0.01, 2.8, p.z - 0.01, p.x + 0.01, C.CEILING, p.z + 0.01, 0xffffff);
    });
  }

  /** Where one waits: two rows of seats, the toy corner, water, a plant, and pictures that teach. */
  function hall(R) {
    const { F, half } = R;
    const left = C.seats(R, -1, 3.75, 4, "clinic");
    const right = C.seats(R, 1, 2.6, 3, "clinic");
    F.put("clinic_toys", -half + 1.1, 1.95);
    F.box(-half + 0.75, -half + 1.4, 0.95, 1.6, "toys");
    C.stand(R, "clinic_water", half, 4.45, -PI / 2, [0.4, 0.4]);
    F.put("clinic_plant", 2.05, 4.6);
    F.box(1.85, 2.25, 4.4, 4.8, "plant");
    [
      ["clinic_poster_wash", -half, 3.1, PI / 2],
      ["clinic_poster_teeth", -half, 4.4, PI / 2],
      ["clinic_poster_plate", half, 2.6, -PI / 2],
    ].forEach(([name, a, d, turn]) => F.put(name, a, d, FLOOR + 1.2, turn));
    return { left, right };
  }

  /** The partition of the doctor's room: glazed in front with a sliding door, plain at the side. */
  function partition(R) {
    const { F, half, deep } = R;
    F.put("clinic_front", 2.05, ROOM.d);
    F.put("clinic_side", ROOM.a, (ROOM.d + deep) / 2, FLOOR, PI / 2);
    const [o0, o1] = ROOM.open;
    F.box(ROOM.a - 0.05, o0, ROOM.d - 0.06, ROOM.d + 0.06, "shop-wall");
    F.box(o1, half, ROOM.d - 0.1, ROOM.d + 0.06, "shop-wall");
    F.box(ROOM.a - 0.06, ROOM.a + 0.06, ROOM.d, deep, "shop-wall");
  }

  /** What the doctor needs, along the walls, the middle of the room free. */
  function doctorsRoom(R) {
    const { F, rec, half, deep, B } = R;
    F.put("clinic_couch", COUCH.a, COUCH.d);
    F.box(COUCH.a - 0.95, COUCH.a + 0.95, COUCH.d - 0.34, COUCH.d + 0.34, "couch");
    rec.piece("couch", ...Object.values(F.rect(COUCH.a - 0.92, COUCH.a + 0.92, COUCH.d - 0.33, COUCH.d + 0.33))); // prettier-ignore
    F.put("clinic_curtain", 3.36, 8.05);
    F.put("clinic_table", half, 6.55, FLOOR, -PI / 2);
    F.box(half - 0.66, half, 5.85, 7.25, "desk");
    F.put("clinic_stool", 3.3, 6.95);
    F.box(3.1, 3.5, 6.75, 7.15, "stool");
    F.put("clinic_scale", SCALE.a, SCALE.d);
    F.box(SCALE.a - 0.22, SCALE.a + 0.22, SCALE.d + 0.12, deep, "scale");
    const plate = F.rect(SCALE.a - 0.2, SCALE.a + 0.2, SCALE.d - 0.24, SCALE.d + 0.16);
    B.floors.push({ minX: plate.x0, maxX: plate.x1, minZ: plate.z0, maxZ: plate.z1, y: FLOOR + SCALE.plate }); // prettier-ignore
    F.put("clinic_chart", 1.35, deep, FLOOR + 1.12);
    C.stand(R, "clinic_sink", ROOM.a + 0.07, 7.1, PI / 2, [0.55, 0.45]);
  }

  /** The nurse at the desk, one at the shelves, one who helps the doctor; people who wait. */
  function people(R, { left, right }) {
    const { F, rec } = R;
    rec.worker({ ...F.at(-1.9, 7.2), heading: 0, role: "clinic", poses: ["cashier", "serve"], every: 13, desk: true }); // prettier-ignore
    rec.worker({ ...F.at(-3.2, 8.3), heading: PI, role: "clinic", poses: ["stack"], female: true });
    rec.worker({ ...F.at(DUTY.a, DUTY.d), heading: PI / 2 + 0.7, role: "doctor", poses: ["wipe", "wait"], every: 17, female: true, p: 1 }); // prettier-ignore
    const wait = (s, poses, p) => rec.guest({ x: s.x, z: s.z, y: s.y, heading: s.heading, sit: true, poses, p }); // prettier-ignore
    wait(left[3], ["sitphone", "sit"], 0.8);
    wait(left[1], ["sit", "sitphone"], 0.5);
    wait(right[1], ["sit"], 0.6);
  }

  /** Where the doctor stands at each place of the doctor's room, turned to the visitor, and what he or she does there. */
  function helpers(F) {
    const spot = (a, d, ta, td, pose) => {
      const { x, z, heading } = P.ShopSpots.spot(F, a, d, ta, td, 1);
      return { x, z, heading, pose };
    };
    return {
      scale: spot(1.6, 8.85, SCALE.a, SCALE.d, "talk"),
      couch: spot(2, 8.5, COUCH.seat, COUCH.d - 0.1, "serve"),
      eyes: spot(0.76, 8.72, 1.35, 6.35, "talk"),
      room: spot(1.16, 7.75, 2, 7.6, "talk"),
    };
  }

  /** The places of a visit; a place with a seat is sat on (js/game/visit-stage.js). */
  function places(R, { left, right }) {
    const { F, rec } = R;
    const spot = (a, d, ta, td, y) => P.ShopSpots.spot(F, a, d, ta, td, y);
    const couch = { ...F.at(COUCH.seat, COUCH.d - 0.06), y: FLOOR + COUCH.top, heading: 0, front: 0.27, approach: F.at(COUCH.seat, 7.95), pose: "sit" }; // prettier-ignore
    const spots = {
      desk: spot(-3.2, 5.6, -2.75, 7.2, 1.15),
      wait: { ...spot(-3, 2.9, 0, 2.9, 1.1), seats: [left[2], left[0], right[0], right[2]] },
      scale: spot(SCALE.a, SCALE.d - 0.04, SCALE.a, 5, 1.2),
      couch: { ...spot(COUCH.seat, 7.95, COUCH.seat, 5, 1.1), seats: [couch] },
      eyes: spot(1.35, 6.35, 1.35, 9.2, 1.6),
      room: spot(2, 7.6, 1.9, 5, 1.2),
    };
    const at = F.at(-2.4, 5.45);
    const crew = { desk: F.at(-1.9, 7.2), duty: F.at(DUTY.a, DUTY.d), cast: "dr_nurul", room: F.at(1.7, 7.2) }; // prettier-ignore
    const screens = [P.ShopSpots.box(F, -3, 6.2, -0.96, 6.6)]; // the high part of the desk
    const rod = { ...F.at(SCALE.a, SCALE.d), y: FLOOR + SCALE.plate, turn: 0 };
    P.ShopSpots.add({ id: "clinic", sign: "KLINIK", region: "kampung", spots, make: spots.desk, at, middle: F.at(0, 4.9), beside: helpers(F), crew, rod, screens }); // prettier-ignore
    return { rec, desk: { ...at, facing: PI } };
  }

  /** The clinic. Returns where one checks in. */
  function build(B, u, S, ctx) {
    const R = C.unit(B, ctx, u, S, { id: "clinic", type: "klinik", name: "Klinik", door: 3, hours: [8, 20] }); // prettier-ignore
    glassFront(R);
    desk(R);
    const seats = hall(R);
    partition(R);
    doctorsRoom(R);
    people(R, seats);
    [
      [-2.3, 2.6],
      [2, 2.6],
      [-2.4, 7.6],
      [2.2, 7],
    ].forEach(([a, d]) => C.lamp(R, a, d));
    C.finish(R, LOOK);
    return places(R, seats);
  }

  P.Clinic = { build, SCALE, COUCH };
})((window.KQ = window.KQ || {}));
