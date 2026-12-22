/* ============================================================================
 * FILE: folk-builds.js
 * PURPOSE: Bodies for everyone who is not on the owner's sheet: men, women, elders, teens and children, slim to
 *          big, as the same small tables that bend the villager kit (villager-mesh.js).
 * BUSINESS CONTEXT: features/kampung-quest-villagers/requirements.md (AC-11): no older models anywhere, and people
 *   big and small, old and young, male and female.
 * HOW IT WORKS: a body is written down in metres (height, head, half widths and depths at shoulder, chest, waist
 *   and hip); folkBuild divides those by the shared body's own measures. The reference page
 *   (features/kampung-quest-villagers/models/folk-reference.svg) is drawn from the same numbers.
 * DEPENDENCIES: villager-builds.js. No THREE: tools run this file in Node. Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  /** The shared body's half width, depth in front and depth behind at the trunk knots of VillagerMesh.KNOTS (m). */
  const OWN = {
    wide: [0.165, 0.15, 0.162, 0.17, 0.16, 0.14, 0.13, 0.11, 0.088],
    front: [0.1, 0.09, 0.085, 0.094, 0.113, 0.126, 0.118, 0.099, 0.07],
    back: [0.1, 0.097, 0.101, 0.111, 0.111, 0.098, 0.075, 0.08, 0.067],
  };
  const HEAD = { half: 0.242, deep: 0.23, joint: 0.122 };

  /**
   * People by kind. h height, head chin to crown, face half width of the head, jaw its width at the chin (share),
   * knee / hip / arm: heights and the arm's length to the finger tips; sh: shoulder joint from the middle;
   * chest, waist, hip: half widths; bust, belly: depth in front; back, seat: depth behind; limb: arm thickness,
   * leg: leg thickness, foot: foot length (shares of the shared body's).
   */
  const KINDS = {
    man: {
      ...{ h: 1.7, head: 0.45, face: 0.188, jaw: 0.96, knee: 0.38, hip: 0.67, arm: 0.6 },
      ...{ sh: 0.166, chest: 0.168, waist: 0.152, hipW: 0.158, bust: 0.125, belly: 0.125 },
      ...{ back: 0.105, seat: 0.12, limb: 1.24, leg: 1.18, foot: 1.12 },
    },
    bigman: {
      ...{ h: 1.68, head: 0.45, face: 0.2, jaw: 1.06, knee: 0.36, hip: 0.64, arm: 0.58 },
      ...{ sh: 0.178, chest: 0.198, waist: 0.212, hipW: 0.2, bust: 0.155, belly: 0.225 },
      ...{ back: 0.13, seat: 0.145, limb: 1.45, leg: 1.4, foot: 1.18 },
    },
    slimman: {
      ...{ h: 1.74, head: 0.44, face: 0.176, jaw: 0.92, knee: 0.4, hip: 0.71, arm: 0.62 },
      ...{ sh: 0.152, chest: 0.148, waist: 0.128, hipW: 0.138, bust: 0.108, belly: 0.1 },
      ...{ back: 0.09, seat: 0.1, limb: 1.08, leg: 1.04, foot: 1.1 },
    },
    grandpa: {
      ...{ h: 1.6, head: 0.46, face: 0.19, jaw: 0.94, knee: 0.35, hip: 0.6, arm: 0.57 },
      ...{ sh: 0.15, chest: 0.158, waist: 0.162, hipW: 0.16, bust: 0.12, belly: 0.155 },
      ...{ back: 0.115, seat: 0.115, limb: 1.15, leg: 1.12, foot: 1.1 },
    },
    woman: {
      ...{ h: 1.58, head: 0.44, face: 0.186, jaw: 0.92, knee: 0.35, hip: 0.63, arm: 0.54 },
      ...{ sh: 0.138, chest: 0.142, waist: 0.128, hipW: 0.165, bust: 0.128, belly: 0.108 },
      ...{ back: 0.09, seat: 0.13, limb: 1.02, leg: 1.04, foot: 0.96 },
    },
    bigwoman: {
      ...{ h: 1.57, head: 0.44, face: 0.198, jaw: 1.04, knee: 0.34, hip: 0.6, arm: 0.52 },
      ...{ sh: 0.152, chest: 0.178, waist: 0.185, hipW: 0.21, bust: 0.17, belly: 0.175 },
      ...{ back: 0.12, seat: 0.165, limb: 1.32, leg: 1.28, foot: 1 },
    },
    slimwoman: {
      ...{ h: 1.6, head: 0.43, face: 0.176, jaw: 0.88, knee: 0.36, hip: 0.65, arm: 0.55 },
      ...{ sh: 0.13, chest: 0.13, waist: 0.112, hipW: 0.145, bust: 0.112, belly: 0.092 },
      ...{ back: 0.08, seat: 0.112, limb: 0.92, leg: 0.96, foot: 0.95 },
    },
    grandma: {
      ...{ h: 1.51, head: 0.45, face: 0.192, jaw: 0.98, knee: 0.32, hip: 0.56, arm: 0.51 },
      ...{ sh: 0.138, chest: 0.158, waist: 0.165, hipW: 0.178, bust: 0.145, belly: 0.15 },
      ...{ back: 0.115, seat: 0.135, limb: 1.12, leg: 1.1, foot: 0.96 },
    },
    boy: {
      ...{ h: 1.32, head: 0.46, face: 0.22, jaw: 0.94, knee: 0.25, hip: 0.42, arm: 0.43 },
      ...{ sh: 0.114, chest: 0.122, waist: 0.13, hipW: 0.148, bust: 0.105, belly: 0.115 },
      ...{ back: 0.085, seat: 0.1, limb: 0.98, leg: 0.95, foot: 0.96 },
    },
    girl: {
      ...{ h: 1.3, head: 0.46, face: 0.218, jaw: 0.9, knee: 0.25, hip: 0.42, arm: 0.41 },
      ...{ sh: 0.106, chest: 0.112, waist: 0.118, hipW: 0.142, bust: 0.098, belly: 0.104 },
      ...{ back: 0.078, seat: 0.1, limb: 0.88, leg: 0.88, foot: 0.9 },
    },
    little: {
      ...{ h: 1.12, head: 0.43, face: 0.21, jaw: 0.98, knee: 0.185, hip: 0.31, arm: 0.35 },
      ...{ sh: 0.092, chest: 0.106, waist: 0.114, hipW: 0.126, bust: 0.09, belly: 0.108 },
      ...{ back: 0.074, seat: 0.09, limb: 0.86, leg: 0.84, foot: 0.82 },
    },
  };

  const mix = (a, b, t) => a + (b - a) * t;
  const over = (want, own) => want.map((v, i) => v / own[i]);
  /** The head narrows towards the chin by `jaw` and keeps its shape above the cheeks. */
  const JAW = [1, 0.8, 0.45, 0.15];

  /**
   * The build tables of a body written in metres.
   * @param {string|object} kind a name in KINDS or a whole record
   * @param {object} [own] what is different about this person: h (the rest grows with it), girth, or any field
   */
  F.folkBuild = function (kind, own) {
    const base = typeof kind === "string" ? KINDS[kind] : kind;
    const b = Object.assign({}, base, own);
    const k = b.h / base.h;
    const g = k * (b.girth || 1);
    const chin = (b.h - b.head) * 1;
    const [knee, hip] = [b.knee * k, b.hip * k];
    const neck = b.waist * 0.2 + 0.044;
    const wide = [b.hipW, b.hipW, b.hipW, b.hipW, b.hipW * 0.98, b.waist];
    wide.push(mix(b.waist, b.chest, 0.75), (b.sh * OWN.wide[7]) / HEAD.joint, neck);
    const front = [b.belly, b.belly, b.belly * 0.86, b.belly * 0.9, b.belly * 0.97];
    front.push(mix(b.belly, b.bust, 0.25), b.bust, b.bust * 0.86, neck * 0.8);
    const back = [b.seat, b.seat, b.seat, b.seat, b.seat * 0.95, b.back * 0.96];
    back.push(b.back, b.back * 0.9, neck * 0.8);
    const jaw = OWN.wide.concat([0, 0]).map((_, i) => mix(1, b.jaw, JAW[i] || 0));
    const arm = b.arm * k;
    const from = b.sh * g;
    return {
      y: [0, knee, hip, mix(hip, chin, 0.69), chin - 0.055 * k, chin, b.h],
      wide: over(wide, OWN.wide).map((v) => v * g),
      front: over(front, OWN.front).map((v) => v * g),
      back: over(back, OWN.back).map((v) => v * g),
      headWide: jaw.map((j) => (b.face / HEAD.half) * j),
      headFront: jaw.map((j) => ((b.face * 0.96) / HEAD.deep) * mix(1, j, 0.6)),
      headBack: jaw.map(() => (b.face * 0.98) / HEAD.deep),
      arm: [from + arm * 0.375, from + arm * 0.7, from + arm],
      armFat: [1.12, 1, 0.95, 1].map((v) => v * b.limb * k * (0.5 + (b.girth || 1) / 2)),
      leg: b.leg * k * (0.5 + (b.girth || 1) / 2),
      foot: b.foot * k,
      stance: (b.hipW * g * 0.62) / 0.1,
      ear: (b.ear || 1) * (b.head / 0.47),
      faceUp: b.faceUp === undefined ? 0.02 : b.faceUp,
      earUp: b.earUp === undefined ? 0.03 : b.earUp,
    };
  };
  F.FOLK_KINDS = KINDS;
  F.FOLK_OWN = OWN;
})((window.KQ = window.KQ || {}));
