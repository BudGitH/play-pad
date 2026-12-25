/* ============================================================================
 * FILE: hero-wear.js
 * PURPOSE: Puts the boy's or the girl's body and clothes (hero-look.js) on the hero's rig, in place, and takes them off
 *          when the player changes to Dani.
 * BUSINESS CONTEXT: features/kampung-quest-villagers/requirements.md (AC-12). Dani's own files are not touched.
 * HOW IT WORKS: the hero keeps one rig for the whole game. F.dressHumanHero, F.setHeadPiece and F.setIhram, which the
 *   wardrobe, the barber and the rites already call, only note what is wanted here; the body is put together once,
 *   at the next F.refreshRig, F.pose or F.setExpression. Any call to F.dressHuman (Dani) takes it off first.
 * DEPENDENCIES: THREE (r147), hero-look.js, villager-rig.js, humanoid-dress.js, dani-body.js. Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const HIDDEN_LAYER = 31;
  const PARTS =
    "hips legL legR kneeL kneeR torso head armL armR foreL foreR handL handR accessory".split(" ");
  const isHero = (rig) => Boolean(rig && rig.kit);
  F.isKitHero = isHero;

  /** Note what the hero should wear; settle() makes it. */
  function want(rig, change) {
    rig.kit = Object.assign({ base: null, over: null, head: null, ihram: null }, rig.kit, change);
    rig.kit.stale = true;
  }

  /** Make the noted look, if it is not on yet. */
  function settle(rig) {
    if (!isHero(rig) || !rig.kit.stale) return;
    const k = rig.kit;
    k.stale = false;
    const spec = F.heroLook(rig.faceSpec, k.head || k.base.head, k.ihram);
    F.wearKit(rig, spec);
    PARTS.forEach((p) => rig[p].layers.set(HIDDEN_LAYER));
    if (rig.drape && rig.drape.parent) rig.drape.parent.remove(rig.drape);
  }

  /** Take the kit body off the rig (the caller dresses it as Dani). */
  function takeOff(rig) {
    if (!isHero(rig)) return;
    F.takeKitOff(rig);
    rig.kit = null;
    if (!rig.merged) PARTS.forEach((p) => rig[p].layers.set(0));
  }

  const plainDressHuman = F.dressHuman;
  F.dressHuman = function (rig, base, over) {
    takeOff(rig);
    return plainDressHuman.call(F, rig, base, over);
  };

  const plainHumanHero = F.dressHumanHero;
  /** The boy or the girl in a tailor outfit (`over`), or in their own clothes (null). */
  F.dressHumanHero = function (rig, over, base) {
    if (!base.heroBody) return plainHumanHero(rig, over, base);
    F.restoreToy(rig); // back from Dani (a no-op otherwise)
    rig.faceSpec = over ? F.humanLook(base, over) : base;
    rig.dressId = over ? "hero-kit" : null;
    rig.humanId = null;
    rig.ihram = null;
    want(rig, { base, over, ihram: null });
  };

  const plainSetHeadPiece = F.setHeadPiece;
  F.setHeadPiece = function (rig, headSpec) {
    if (!isHero(rig)) return plainSetHeadPiece(rig, headSpec);
    rig.headSpec = headSpec;
    rig.capPeak = false; // a cap comes off for the prayer (villager-rig.js), it does not turn
    want(rig, { head: headSpec });
  };

  const plainSetIhram = F.setIhram;
  /**
   * The men's two cloths are one of the looks: there are no separate meshes. `bare` = the right shoulder is
   * uncovered (idtiba), as the men do for the tawaf only.
   */
  F.setIhram = function (rig, on, bare) {
    if (!isHero(rig)) return plainSetIhram(rig, on);
    rig.ihram = on ? { parts: [], on: true } : null;
    if (on) {
      rig.dressId = null;
      rig.faceSpec = Object.assign({}, rig.kit.base, { hands: null }); // no gloves in ihram
    }
    want(rig, { ihram: on ? (bare ? "bare" : "both") : null });
  };

  // whoever draws, poses or changes the face of the hero sees the finished look
  ["pose", "refreshRig", "setExpression", "mergeRig"].forEach(function (name) {
    const plain = F[name];
    F[name] = function (rig, ...rest) {
      const r = rig && rig.userData ? rig.userData.rig : rig;
      settle(r);
      return plain.call(F, rig, ...rest);
    };
  });

  const plainBuild = F.build;
  /** The heroes are built in their own look; not with `undressed`: then the caller dresses the rig (as Dani). */
  F.build = function (spec) {
    const s = typeof spec === "string" ? F.CAST[spec] : spec;
    const group = plainBuild(s);
    if (!s || !s.heroBody || s.undressed) return group;
    const { rig } = group.userData;
    F.dressHumanHero(rig, null, s);
    F.setHeadPiece(rig, s.head);
    settle(rig);
    F.pose(rig, "idle", 0, 1);
    return group;
  };
})((window.KQ = window.KQ || {}));
