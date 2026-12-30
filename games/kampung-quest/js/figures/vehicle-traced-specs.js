/* ============================================================================
 * FILE: vehicle-traced-specs.js
 * PURPOSE: Kampung Quest: the numbers that go with the traced vehicles' meshes (F.VehicleSpecs): where the wheels,
 *          seats, hinges and the driver's hands and feet are, and how far every part moves. One table for the rig
 *          (vehicle-build.js, vehicle-rig.js), the rider's fit (js/game/ride-fit.js) and the tests.
 *          Metres in the vehicle's frame (left is +x, up y, forward z, the origin on the ground mid-wheelbase);
 *          angles in degrees. Side-dependent places are given for the left and mirrored to the driver's side.
 *            hip     the middle of the driver's hip joints; feet / hands: the ankles and grips from there (left side)
 *            lean    how far the back leans back; wheel: rim radius, tilt from upright, its hub from the hip
 *            doors   per game door number: which seat it serves, hinge [x, z], angle, or slide [out, back]
 *            rows    the other seats [x, cushion top, z, kind]
 *            step    where the bus's door is [x, z]; poles: its aisle poles, `x` to each side at every z
 * BUSINESS CONTEXT: PLAY-032 (AC-3, AC-4). The same numbers as models/rig.py and models/poses.json in
 *   features/kampung-quest-vehicle-models/, where the heroes were first tried in the seats (fit.py).
 * DEPENDENCIES: none (data). HOW TO TEST: npx playwright test tests/kampung-quest-vehicle-models.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});

  /** The steering wheel's hub from the middle of the driver's hips. */
  const HUB = [0.32, 0.21];
  /** The bus's passenger seats: a row at each z in the front and the rear section, and the bench at the back. */
  const BUS_ROWS = [2.287, 1.513, 0.739, -0.035, -0.809];
  const BUS_REAR = [-3.647, -4.421];
  const BUS_TOP = 0.855;

  /** The bus's seats: two on each side of the aisle, five along the back. */
  function busSeats() {
    const out = [];
    BUS_ROWS.concat(BUS_REAR).forEach((z) =>
      [0.52, -0.52, 0.98, -0.98].forEach((x) => out.push([x, BUS_TOP, z, "bus"])),
    );
    [0, 0.45, -0.45, 0.9, -0.9].forEach((x) => out.push([x, BUS_TOP, -5.015, "bus"]));
    return out;
  }

  const SPECS = {
    seal: {
      hip: [0.37, 0.385, -0.02],
      lean: 21,
      feet: [0.12, -0.03, 0.36],
      hands: [0.155, 0.32, 0.2],
      wheel: { r: 0.165, tilt: 14, hub: HUB },
      lock: 34,
      doors: {
        front: { hinge: [0.88, 0.88], angle: 62 },
        rear: { hinge: [0.9, -0.29], angle: 58 },
      },
      rows: [
        [0.37, 0.566, -0.838, "rear"],
        [-0.37, 0.566, -0.838, "rear"],
      ],
      roof: 1.4,
      fuel: "electric",
      exhaust: null,
      foot: { mid: -0.041, hl: 2.35, hw: 0.94 },
    },
    alphard: {
      hip: [0.42, 0.65, 0.38],
      lean: 14,
      feet: [0.12, -0.03, 0.35],
      hands: [0.155, 0.32, 0.2],
      wheel: { r: 0.17, tilt: 16, hub: HUB },
      lock: 34,
      doors: { front: { hinge: [0.9, 1.03], angle: 60 }, rear: { slide: [0.085, 1.02] } },
      rows: [
        [0.4, 0.67, -0.478, "rear"],
        [-0.4, 0.67, -0.478, "rear"],
        [0.4, 0.687, -1.406, "rear"],
        [-0.4, 0.687, -1.406, "rear"],
      ],
      roof: 1.8,
      fuel: "petrol",
      exhaust: [-0.55, 0.26, -2.4],
      foot: { mid: -0.039, hl: 2.472, hw: 0.94 },
    },
    buzz: {
      hip: [0.43, 0.8, 0.36],
      lean: 12,
      feet: [0.12, -0.03, 0.35],
      hands: [0.155, 0.32, 0.2],
      wheel: { r: 0.18, tilt: 18, hub: HUB },
      lock: 34,
      doors: { front: { hinge: [0.93, 1.03], angle: 60 }, rear: { slide: [0.085, 0.98] } },
      rows: [
        [0.42, 0.84, -0.59, "rear"],
        [-0.42, 0.84, -0.59, "rear"],
        [0.42, 0.86, -1.54, "rear"],
        [-0.42, 0.86, -1.54, "rear"],
      ],
      roof: 1.95,
      fuel: "electric",
      exhaust: null,
      foot: { mid: -0.009, hl: 2.32, hw: 1.0 },
    },
    dyna: {
      hip: [0.41, 0.985, 1.3],
      lean: 10,
      feet: [0.12, -0.04, 0.34],
      hands: [0.155, 0.32, 0.2],
      wheel: { r: 0.165, tilt: 16, hub: HUB },
      lock: 36,
      doors: { front: { hinge: [0.8, 2.02], angle: 62 } },
      gates: { gate1: [-0.83, 0.885], gate0: [0.83, 0.885], gate2: [-2.19, 0.885], angle: 172 },
      rows: [[0, 0.885, 1.3, "front"]],
      roof: 2.02,
      fuel: "diesel",
      exhaust: [-0.6, 0.34, -1.9],
      foot: { mid: 0.031, hl: 2.243, hw: 0.88 },
    },
    bus: {
      hip: [0.66, 1.06, 4.44],
      lean: 6,
      feet: [0.12, -0.03, 0.35],
      hands: [0.18, 0.32, 0.2],
      wheel: { r: 0.18, tilt: 18, hub: HUB },
      lock: 38,
      leaves: {
        door1: { hinge: [1.2, 5.02], angle: -86 },
        door3: { hinge: [1.2, 3.92], angle: 86 },
      },
      joint: { from: -1.18, to: -2.08, most: 34 },
      rows: busSeats(),
      floor: 0.373,
      step: [1.2, 4.47],
      poles: { x: 0.3, z: [3.835, 2.674, 1.126, -0.422, -2.279, -3.363] },
      roof: 2.75,
      fuel: "diesel",
      exhaust: [-0.95, 0.4, -5.4],
      foot: { mid: 0.005, hl: 5.475, hw: 1.29 },
    },
    vstrom: {
      hip: [0, 0.72, -0.2175],
      lean: -24,
      feet: [0.21, -0.325, 0.01],
      hands: [0.26, 0.137, 0.342],
      knees: 2.2,
      lock: 30,
      head: [0.7875, 0.225],
      rake: 27,
      stand: { at: [0.0975, 0.18375, -0.075], angle: -78 },
      rows: [],
      fuel: "petrol",
      exhaust: [-0.17, 0.42, -0.72],
      foot: { mid: -0.004, hl: 0.773, hw: 0.26 },
    },
    // the folding e-bike: its rider sits as on the bicycle, on a saddle and at a bar set for him (vehicle-ebike.js)
    mobot: {
      hip: [0, 0.72, -0.236],
      lock: 30,
      head: [0.4218, 0.2983],
      rake: 15,
      stand: { at: [0.0525, 0.186, -0.258], angle: 105 },
      rows: [],
      exhaust: null,
      foot: { mid: 0, hl: 0.58, hw: 0.2 },
      grip: [0.189, 0.834, 0.226],
      saddle: [0.708, -0.236],
      bb: [0.1943, -0.0472],
      pedal: { x: 0.101, r: 0.1388 },
    },
  };

  /** How far below the cushion's top a seated figure's origin is in every seat list of the game (game/vehicle-rig.js). */
  const DROP = 0.27;
  /** The cushion's top below the hip joints. */
  const CUSHION = 0.1;

  /** The seat list of a vehicle, [driver, front passenger, the rest], for a driver on side `s` (+1 left, -1 right). */
  function seats(name, s) {
    const spec = SPECS[name];
    const [x, y, z] = spec.hip;
    const at = (px, top, pz, kind) => ({ pos: [px, top - DROP, pz], kind });
    const list = [at(x * s, y - CUSHION, z, "driver")];
    if (spec.rake) return list; // two-wheelers
    if (name !== "bus") list.push(at(-x * s, y - CUSHION, z, "front"));
    return list.concat(spec.rows.map((r) => at(r[0], r[1], r[2], r[3])));
  }

  F.VehicleSpecs = Object.assign(SPECS, { seats });
  Object.defineProperty(SPECS, "seats", { enumerable: false }); // listing SPECS gives the vehicles only
})((window.KQ = window.KQ || {}));
