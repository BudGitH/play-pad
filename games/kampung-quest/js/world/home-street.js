/* ============================================================================
 * FILE: home-street.js
 * PURPOSE: The street end of the hero's lift (KQ.WorldParts.HomeStreet): the sliding doors of the lobby
 *          lift (real meshes that open and close) and the three spots the trip uses - the doorstep the
 *          hero stands on to call the lift, the spot inside the lift cavity, and the arrival spot.
 * BUSINESS CONTEXT: PLAY-016 H1 / H2 / H4 (call the lift, doors open, walk in, doors close; and back).
 * DEPENDENCIES: home-kit.js (liftDoors).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});

  /** A sign mesh on the core face at (x, y), facing out of the building. */
  function sign(scene, spec, mk, x, y, w, h) {
    const m = P.HomeKit.signMesh(mk, w, h);
    m.position.set(x, y, spec.fz + spec.s * 0.07);
    m.rotation.y = spec.s > 0 ? 0 : Math.PI;
    scene.add(m);
    return m;
  }

  /** The steel frame, the call-button panel, a notice board: one small batch of boxes on the core face. */
  function frameBatch(scene, mats, spec) {
    const B = new P.Batch(P.Materials.UV_SCALES, null);
    const y = spec.y || 0.12;
    const z = spec.fz + spec.s * 0.045;
    const hw = spec.w / 2;
    const steel = 0x8f98a0;
    [-1, 1].forEach((k) =>
      B.box(
        "plastic",
        spec.x + k * (hw + 0.07),
        y + spec.h / 2,
        z,
        0.14,
        spec.h + 0.1,
        0.09,
        steel,
      ),
    );
    B.box("plastic", spec.x, y + spec.h + 0.07, z, spec.w + 0.28, 0.14, 0.09, steel);
    B.box("plastic", spec.x + hw + 0.5, y + 1.05, z, 0.17, 0.36, 0.05, 0x2b2f35);
    B.box("lamp", spec.x + hw + 0.5, y + 1.13, z + spec.s * 0.03, 0.07, 0.07, 0.02, 0xffd28a);
    B.box("lamp", spec.x + hw + 0.5, y + 0.97, z + spec.s * 0.03, 0.07, 0.07, 0.02, 0xffd28a);
    if (!spec.noBoard) B.box("wood", spec.x + hw + 1.5, y + 1.55, z, 0.85, 0.6, 0.04, 0x8b6a45);
    B.build(mats, scene).forEach((m) => {
      m.castShadow = false;
      m.name = "streetLiftFrame";
    });
  }

  /** The up / down call arrows (drawn on the call panel). */
  function drawArrows(c) {
    c.fillStyle = "#ffcf5a";
    c.beginPath();
    c.moveTo(32, 12);
    c.lineTo(52, 56);
    c.lineTo(12, 56);
    c.fill();
    c.beginPath();
    c.moveTo(32, 116);
    c.lineTo(52, 72);
    c.lineTo(12, 72);
    c.fill();
  }

  /** A notice board: four pinned papers with lines of text. */
  function drawBoard(c) {
    ["#fff6c8", "#cfe9ff", "#ffd9d9", "#e2ffd9"].forEach((col, i) => {
      const x = 18 + (i % 2) * 118;
      const y = 18 + Math.floor(i / 2) * 68;
      c.fillStyle = col;
      c.fillRect(x, y, 100, 56);
      c.fillStyle = "#555";
      for (let l = 0; l < 4; l++) c.fillRect(x + 8, y + 12 + l * 11, 70 + (l % 2) * 14, 3);
    });
  }

  /** The block-and-lift name plate beside the doors. */
  function namePlate(scene, spec, y) {
    const Kit = P.HomeKit;
    const base = { text: "BLK A", sub: "Lift 1", w: 256, h: 112, px: 54, edge: "#1f6fb5" };
    const mk = Kit.plate(Object.assign(base, spec.sign || {}));
    sign(scene, spec, mk, spec.x - spec.w / 2 - 0.55, y + 1.9, 0.62, 0.27);
  }

  /** Everything beside the lift doors: block sign, floor display, call arrows, notice board with papers. */
  function lobbyDress(scene, mats, spec) {
    frameBatch(scene, mats, spec);
    const y = spec.y || 0.12;
    const hw = spec.w / 2;
    const Kit = P.HomeKit;
    const at = { x: spec.x, y: y + spec.h + 0.42, z: spec.fz + spec.s * 0.1 };
    const dsp = Kit.floorDisplay(
      scene,
      { ox: 0, oz: 0 },
      at.x,
      at.y,
      at.z,
      spec.s > 0 ? 0 : Math.PI,
    );
    dsp.show(1, 1);
    namePlate(scene, spec, y);
    const arrows = Kit.signCanvas(64, 128, drawArrows);
    sign(scene, spec, arrows, spec.x + hw + 0.5, y + 1.05, 0.1, 0.24).position.z += spec.s * 0.03;
    if (!spec.noBoard) {
      sign(
        scene,
        spec,
        Kit.signCanvas(256, 160, drawBoard),
        spec.x + hw + 1.5,
        y + 1.55,
        0.78,
        0.52,
      );
    }
    return dsp;
  }

  /**
   * The street lift. `spec`: { x, fz, s, w, h, y, depth } = the doorway's centre x, the z of the door
   * plane, the direction `s` (+1 / -1 along z) the doors face OUT of the building, the opening size and
   * floor height, and how deep the cavity runs. Adds the door meshes to `scene`.
   */
  function create(scene, mats, spec) {
    const rot = spec.s > 0 ? 0 : Math.PI;
    const doors = P.HomeKit.liftDoors(mats, {
      x: spec.x,
      y: spec.y || 0.12,
      z: spec.fz,
      rot,
      w: spec.w,
      h: spec.h,
    });
    doors.group.name = "streetLiftDoors";
    scene.add(doors.group);
    const display = lobbyDress(scene, mats, spec);
    const face = spec.s > 0 ? Math.PI : 0; // the hero faces the doors (into the building)
    return {
      doors,
      display,
      stand: { x: spec.x, z: spec.fz + spec.s * 0.95, heading: face },
      cavity: { x: spec.x, z: spec.fz - spec.s * (spec.depth * 0.5), heading: face },
      out: { x: spec.x, z: spec.fz + spec.s * 1.3, heading: face + Math.PI },
      s: spec.s,
    };
  }

  P.HomeStreet = { create };
})((window.KQ = window.KQ || {}));
