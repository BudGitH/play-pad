/* ============================================================================
 * FILE: draw-list.js
 * PURPOSE: What one frame draws (G.DrawList). three.js walks every part of everything that is switched on, twice (the
 *          picture and the shadows). Around a rendering, `trim` switches off the neighbours and vehicles that cannot be
 *          in the picture, neither they nor their shadow (world/sight.js), and the joints of those that can: a
 *          neighbour is drawn as one mesh, the joints only move it (unless food or a bag hangs on them). `restore` puts everything back, so the rest of the
 *          game never sees a difference.
 * BUSINESS CONTEXT: AC-14: the hawker centre stays smooth on a slow phone (PLAY-045).
 * DEPENDENCIES: KQ.WorldParts.Sight, the neighbours (npc-manager.js), vehicles as top-level "vehicle-*" groups.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  /** Around a neighbour (m), from the middle of the body: arms, a bicycle, the food on the table. */
  const PERSON = 2.2;
  /** Around a vehicle (m), by kind: its longest half and whoever rides or gets off. */
  const VEHICLE = { bus: 10, lorry: 6 };
  const ANY_VEHICLE = 5;
  const off = [];

  /** Switch an object off until `restore`. */
  function leaveOut(o) {
    o.visible = false;
    off.push(o);
  }

  /** Leave out one neighbour, or the joints. */
  function trimPerson(A) {
    if (!A.group.visible) return;
    const at = A.group.position;
    if (!KQ.WorldParts.Sight.sphere(at.x, at.y + 0.9, at.z, PERSON)) {
      A.rig.unsent = true; // villager-rig.js: the joints are sent when the figure is drawn again
      leaveOut(A.group);
      return;
    }
    if (A.rig.bareJoints && A.rig.bareJoints()) leaveOut(A.rig.root);
  }

  /** Before a rendering: leave out what the picture cannot show. */
  function trim(s) {
    const { Sight, ShadowCast } = KQ.WorldParts;
    Sight.aim(
      s.camera,
      s.scene.children.find((o) => o.isDirectionalLight),
    );
    ShadowCast.forOneView = true;
    s.npcs.agents.forEach(trimPerson);
    s.scene.children.forEach(function (o) {
      if (!o.visible || !o.name.startsWith("vehicle-")) return;
      const r = VEHICLE[o.name.slice(8)] || ANY_VEHICLE;
      if (!Sight.sphere(o.position.x, o.position.y + 1, o.position.z, r)) leaveOut(o);
    });
  }

  /** After it: everything is switched on again. */
  function restore() {
    off.forEach((o) => (o.visible = true));
    off.length = 0;
    KQ.WorldParts.ShadowCast.forOneView = false;
  }

  G.DrawList = { trim, restore };
})((window.KQ = window.KQ || {}));
