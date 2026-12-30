/* ============================================================================
 * FILE: vehicle-ebike.js
 * PURPOSE: Kampung Quest: the MOBOT folding e-bike (F.VehicleEbike). A traced two-wheeler (vehicle-build.js) that is
 *          pedalled and that fits its rider the way a real folding bike does: the saddle post and the bar's stem slide
 *          in, so that a small hero reaches the pedals and the grips. The pedals stay level while the crank turns.
 *            build(colour, opts) -> the vehicle record; it has besides
 *              rig.pedals(phase)   0 = the left pedal is at the bottom
 *              fitTo(rider)        "child" | "dani" | "block": sets saddle, bar and cranks and returns `v.fit`
 *              fit                 { size, hip: [y, z], grip: [x, y, z], pedal: { x, r, bbY, bbZ } } in its own frame
 * BUSINESS CONTEXT: PLAY-046, features/kampung-quest-new-rides/requirements.md (AC-B1 to AC-B4).
 * DEPENDENCIES: KQ.Figures.VehicleBuild, VehicleMoving, VehicleSpecs, VehicleTraced; THREE. Read by ride-fit.js.
 * HOW TO TEST: npx playwright test tests/kampung-quest-new-rides.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const BLUE = 0x0d57a4;
  /**
   * Where a tube slides into the next one: below `low` nothing moves, above `top` all of it does, between them the
   * tube gets shorter. `lean` = metres back for each metre up. `from` = the saddle post stands in front of this z;
   * what is behind it (the rack) stays, unless it is higher than `over` (the saddle's own tail).
   */
  const POST = { low: 0.4745, top: 0.594, lean: -0.261, from: -0.269, over: 0.566 };
  const STEM = { low: 0.519, top: 0.7604, lean: -0.082 };
  /** The crank's turns for each turn of the wheels (as F.Vehicles.animate and ride-fit.js have it). */
  const CADENCE = 0.55;
  /** The crank arms lie this far out; the chain ring between them keeps its size. */
  const ARM_X = 0.045;
  /**
   * How it is set for each body: `size` of the whole bike, `saddle` and `bars` = metres pushed in, `crank` = length of
   * the crank arms, `wide` = the handlebar's width, `hold` = how much nearer the middle
   * his hands take the grips, `sit` = the hip joints [above, ahead of] the middle of the saddle's top (m).
   */
  const RIDERS = {
    child: {
      size: 1,
      saddle: 0.2,
      bars: 0.12,
      crank: 0.72,
      wide: 1,
      hold: 0.025,
      sit: [0.045, 0.06],
    },
    dani: {
      size: 0.8,
      saddle: 0.17,
      bars: 0.12,
      crank: 0.62,
      wide: 1,
      hold: 0.015,
      sit: [0.06, 0.06],
    },
    block: {
      size: 0.8,
      saddle: 0.2,
      bars: 0.02,
      crank: 0.3,
      wide: 1.36,
      hold: 0,
      sit: [0.06, 0.08],
    },
  };

  /** Push everything over a joint down along its tube. */
  function slide(p, joint, by) {
    const t = Math.max(0, Math.min(1, (p[1] - joint.low) / (joint.top - joint.low)));
    return [p[0], p[1] - by * t, p[2] - joint.lean * by * t];
  }

  /** A wider handlebar on the same stem; `y` = the point's height before the stem slid in. */
  function widen(p, y, wide) {
    const t = Math.max(0, Math.min(1, (y - STEM.low) / (STEM.top - STEM.low)));
    return [p[0] * (1 + (wide - 1) * t), p[1], p[2]];
  }

  /** The move of a point of the bike for a rider's settings. */
  function mover(set) {
    const { BIT } = F.VehicleTraced;
    const [, bbZ] = F.VehicleSpecs.mobot.bb;
    return function (p, bit) {
      if (bit === BIT.fork) return widen(slide(p, STEM, set.bars), p[1], set.wide);
      if (bit === BIT.crank)
        return Math.abs(p[0]) < ARM_X ? p : [p[0], p[1], bbZ + (p[2] - bbZ) * set.crank];
      if (bit) return p;
      return p[2] > POST.from || p[1] > POST.over ? slide(p, POST, set.saddle) : p;
    };
  }

  /** Where hips, hands and feet go on a bike set like that. */
  function places(set) {
    const { grip, saddle, bb, pedal } = F.VehicleSpecs.mobot;
    const seat = slide([0, saddle[0], saddle[1]], POST, set.saddle);
    return {
      size: set.size,
      hip: [seat[1] + set.sit[0], seat[2] + set.sit[1]],
      grip: slide([grip[0] * set.wide - set.hold, grip[1], grip[2]], STEM, set.bars),
      pedal: { x: pedal.x, r: pedal.r * set.crank, bbY: bb[0], bbZ: bb[1] },
    };
  }

  /** Set the bike for a rider (nothing to do when it already is); the crank goes to where his feet will be. */
  function fitTo(v, plain, rider) {
    if (v.rider === rider) return v.fit;
    const set = RIDERS[rider] || RIDERS.child;
    v.rider = rider;
    v.fit = places(set);
    v.geoSet = plain.bent(rider, mover(set));
    v.group.traverse(function (m) {
      const { layer, part } = m.userData;
      if (layer) m.geometry = v.geoSet[part ? "part" : "variant"](layer, part || v.mask);
    });
    v.rig.pedals(v.rolled * CADENCE);
    return v.fit;
  }

  /** Give the crank and both pedals meshes of their own (the first time somebody pedals). */
  function splitCrank(v) {
    const { BIT } = F.VehicleTraced;
    const { cut, pivotAt } = F.VehicleMoving;
    const { bb, pedal } = F.VehicleSpecs.mobot;
    const part = function (bit, at, name) {
      const pivot = pivotAt(v, at, name);
      cut(v, bit, pivot, at, { name });
      return pivot;
    };
    v.crank = part(BIT.crank, [0, bb[0], bb[1]], "crank");
    v.treads = [
      [part(BIT.pedalL, [0, bb[0], bb[1] - pedal.r], "pedal"), -1],
      [part(BIT.pedalR, [0, bb[0], bb[1] + pedal.r], "pedal"), 1],
    ];
  }

  /** Turn the crank; the model has its right pedal ahead. */
  function pedals(v, phase) {
    if (!v.crank) splitCrank(v);
    const { r, bbY, bbZ } = v.fit.pedal;
    v.crank.rotation.x = phase - Math.PI / 2;
    v.treads.forEach(([tread, way]) =>
      tread.position.set(0, bbY + way * r * Math.cos(phase), bbZ + way * r * Math.sin(phase)),
    );
  }

  /** Build the e-bike in a colour (the reference sheet's blue when left out). */
  function build(color, opts) {
    const B = F.VehicleBuild;
    const v = B.record("bike", "mobot");
    B.twoWheels(v, "mobot", color === undefined ? BLUE : color, opts);
    v.rig.exhaust = null; // quiet and clean, as a bicycle
    const plain = v.geoSet;
    v.fit = places({ size: 1, saddle: 0, bars: 0, crank: 1, wide: 1, hold: 0, sit: [0.05, 0.06] });
    v.fitTo = (rider) => fitTo(v, plain, rider);
    v.rig.pedals = (phase) => pedals(v, phase);
    return v;
  }

  F.VehicleEbike = { build, RIDERS };
})((window.KQ = window.KQ || {}));
