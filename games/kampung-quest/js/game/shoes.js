/* ============================================================================
 * FILE: shoes.js
 * PURPOSE: Where shoes come off (G.Shoes): inside the prayer hall of the mosque, for the hero, the neighbours and the
 *          people of the crowd.
 * BUSINESS CONTEXT: features/kampung-quest-town-life/requirements.md (AC-M2)
 * DEPENDENCIES: shoes-off.js (F.shoesOff). Classic script; called by npc-manager.js and crowd.js.
 * HOW TO TEST: tests/kampung-quest-mosque.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  /** The carpet of the hall, wall to wall (m). */
  const HALL = { x0: -53, x1: -32.6, z0: -46, z1: -19.5 };

  /** Is this place inside the prayer hall? */
  const inHall = (p) =>
    KQ.region !== "haramain" && p.x > HALL.x0 && p.x < HALL.x1 && p.z > HALL.z0 && p.z < HALL.z1;

  /** The hero and the neighbours (cast agents), once a frame. */
  function step(agents) {
    const P = G.S && G.S.player;
    if (P) KQ.Figures.shoesOff(P.rig, inHall(P.pos));
    agents.forEach((A) => A.group.visible && KQ.Figures.shoesOff(A.rig, inHall(A)));
  }

  G.Shoes = { inHall, step };
})((window.KQ = window.KQ || {}));
