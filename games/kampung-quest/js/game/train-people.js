/* ============================================================================
 * FILE: train-people.js
 * PURPOSE: The people on the MRT train (G.TrainPeople): on the benches, some with a phone or in talk, and a few who
 *          stand and hold a strap. Now and then, at a platform, somebody else takes a place.
 * BUSINESS CONTEXT: PLAY-040. Owner request: the train should look as it does today, inside as well.
 * COST: no meshes of their own; they are instances of the crowd's kit, drawn from crowd.js (stepAndDraw) while the
 *       furnished train is shown and only those in the picture.
 * DEPENDENCIES: the world's `train`, KQ.WorldParts.CentreTrainCar, KQ.Figures.{CrowdKit,SeatFit}, crowd-members.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const PI = Math.PI;
  /** Farther than this from the camera nobody on board is drawn (m). */
  const RANGE = 46;
  /** Bench seats of a car: the middles (x), and the seat itself: its top, how far its front and back are. */
  const LONG = Array.from({ length: 8 }, (_, i) => -1.96 + 0.49 * (i + 0.5));
  const SEAT = { y: 1.03, z: 1.12, back: 0.22, front: 0.21 };
  /** Who sits where: [car, side (1 = platform), seat of the long bench, pose, role]. */
  // prettier-ignore
  const SITTING = [
    [0, 1, 1, "sitphone", "adult"], [0, 1, 4, "sittalk", "any"], [0, 1, 5, "sit", "kid"], [0, -1, 2, "sit", "elder"],
    [0, -1, 6, "sitphone", "any"], [1, 1, 0, "sit", "elder"], [1, 1, 3, "sitphone", "adult"], [1, -1, 1, "sittalk", "adult"],
    [1, -1, 2, "sit", "kid"], [1, -1, 6, "sitphone", "any"], [2, 1, 2, "sit", "any"], [2, 1, 6, "sitphone", "adult"],
    [2, -1, 0, "sit", "elder"], [2, -1, 3, "sittalk", "any"], [2, -1, 4, "sit", "any"],
  ];
  /** Who stands: [car, side, x of the strap they hold (one of STRAPS in centre-train-car.js)]. */
  // prettier-ignore
  const STANDING = [[0, 1, 1.6], [0, -1, -2.9], [1, 1, -1.6], [2, -1, 1.6], [2, 1, -2.9]];
  /** Only somebody this tall (figure scale) stands and holds a strap: the others would not reach it. */
  const TALL = 0.98;
  const T = { people: null, drawn: 0, stood: null, swaps: 0 };

  const train = () => G.S.world.train;
  const Car = () => KQ.WorldParts.CentreTrainCar;

  /** Somebody for a place. */
  function person(place) {
    let p = G.Occupants.makePerson(place.role);
    for (let i = 0; place.strap && p.scale < TALL && i < 40; i += 1)
      p = G.Occupants.makePerson(place.role);
    p.pose = place.pose;
    p.rate = G.CrowdMembers.rateOf(place.pose);
    return p;
  }

  /** The places on board, in the train's own frame. */
  function places() {
    const at = Car().TRAIN.map((c) => c.x);
    const sit = SITTING.map(([car, s, k, pose, role]) => ({
      pose,
      role,
      seat: {
        x: at[car] + LONG[k],
        y: SEAT.y,
        z: s * SEAT.z,
        heading: s > 0 ? PI : 0,
        back: SEAT.back,
        front: SEAT.front,
      },
    }));
    const stand = STANDING.map(([car, s, x]) => ({
      pose: "strap",
      role: "adult",
      strap: { x: at[car] + x, z: s * Car().RAIL.z },
    }));
    return sit.concat(stand);
  }

  /** Fill the train once. */
  function board() {
    T.people = places().map((place) => seated({ place }));
  }

  /** The middle of somebody's right hand in the pose, in their own frame: { x, y, z }. */
  function handOf(p) {
    const F = KQ.Figures;
    const rig = F.CrowdBody.rigFor(p.outfit, p.kid);
    rig.group.position.set(0, 0, 0);
    rig.group.rotation.set(0, 0, 0);
    F.pose(rig, p.pose, 0, 1);
    rig.group.updateMatrixWorld(true);
    const pts = rig.drawnPoints().handR;
    const mid = (k) => (pts.reduce((sum, v) => sum + v[k], 0) / pts.length) * p.scale;
    return { x: mid(0), y: mid(1), z: mid(2) };
  }

  /** Where somebody stands so that the hand is at the strap; the strap gives until its grip is in the hand. */
  function atStrap(p, strap) {
    const { cars } = train();
    const { RAIL, GRIP, FLOOR } = Car();
    const hand = handOf(p);
    const way = Math.sign(strap.z); // faces the windows of that side
    const near = (h) => Math.abs(h.x - strap.x) < 0.01 && Math.sign(h.z) === way;
    const k = cars.straps.list.findIndex(near);
    if (k < 0) throw new Error("train-people: no strap at x " + strap.x);
    cars.straps.held.set(k, (RAIL.y - FLOOR - hand.y) / GRIP);
    return {
      x: strap.x - way * hand.x,
      y: FLOOR,
      z: strap.z - way * hand.z,
      heading: way > 0 ? 0 : PI,
    };
  }

  /** Put somebody new in a place, fitted to the seat. */
  function seated(m) {
    m.who = person(m.place);
    const p = m.who;
    m.at = m.place.seat
      ? KQ.Figures.SeatFit.at({ kid: p.kid, outfit: p.outfit, scale: p.scale }, m.place.seat, "sit")
      : atStrap(p, m.place.strap);
    return m;
  }

  /** At every platform, out of the camera's sight, two places change hands. */
  function change(C) {
    const at = train().state().at;
    if (at === T.stood) return;
    T.stood = at;
    if (!at) return;
    for (let i = 0; i < 2; i += 1) {
      const m = T.people[Math.floor(G.Occupants.rng() * T.people.length)];
      if (C.canSee(train().state().x + m.at.x, train().car.position.z + m.at.z)) continue;
      seated(m);
      T.swaps += 1;
    }
  }

  /** Draw everybody on board who is in the picture (called by the crowd between begin and end). */
  function draw(kit, C, dt) {
    T.drawn = 0;
    if (!train() || !train().cars.near.visible) return;
    if (!T.people) board();
    change(C);
    const o = train().car.position;
    T.people.forEach(function (m) {
      const [x, z] = [o.x + m.at.x, o.z + m.at.z];
      if (Math.hypot(x - C.view.x, z - C.view.z) > RANGE || !C.canSee(x, z)) return;
      const p = m.who;
      p.phase = (p.phase + dt * p.rate) % 1;
      KQ.Figures.CrowdKit.add(kit, {
        x,
        y: o.y + m.at.y,
        z,
        heading: m.at.heading,
        scale: p.scale,
        pose: p.pose,
        phase: p.phase,
        kid: p.kid,
        girth: p.outfit.girth,
        outfit: p.outfit,
        prop: null,
      });
      T.drawn += 1;
    });
  }

  /** For the tests: how far each strap-holder's hand is from the grip of the strap as it is drawn (m). */
  function grips() {
    const { RAIL, GRIP } = Car();
    const { straps } = train().cars;
    return T.people
      .filter((m) => m.place.strap)
      .map(function ({ who, at, place }) {
        const hand = new THREE.Vector3().copy(handOf(who));
        hand.applyAxisAngle(new THREE.Vector3(0, 1, 0), at.heading).add(at);
        const k = [...straps.held.keys()].find((i) => {
          const s = straps.list[i];
          return (
            Math.abs(s.x - place.strap.x) < 0.01 && Math.sign(s.z) === Math.sign(place.strap.z)
          );
        });
        const s = straps.list[k];
        return hand.distanceTo(new THREE.Vector3(s.x, RAIL.y - GRIP * straps.held.get(k), s.z));
      });
  }

  G.TrainPeople = {
    draw,
    grips,
    debug: () => ({ aboard: T.people ? T.people.length : 0, drawn: T.drawn, swaps: T.swaps }),
  };
})((window.KQ = window.KQ || {}));
