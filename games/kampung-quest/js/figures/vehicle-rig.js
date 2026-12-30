/* ============================================================================
 * FILE: vehicle-rig.js
 * PURPOSE: Kampung Quest — the rig every built vehicle carries (F.VehicleRig), the one surface the game layer
 *          (enter / exit, ambient traffic, bus passengers, sound) drives the models through. Local frame of the
 *          vehicle: faces +z, its left is +x, y up, origin on the ground mid-wheelbase.
 *
 *   v.rig.doors    [{ side: "L" | "R", seat: index into rig.seats, pivot: Object3D, kind, open(t), t }]
 *                  open(t), t 0 shut .. 1 open: a car / lorry door swings about its front edge ("hinge"); an MPV
 *                  rear door ("slide") steps out and slides back; the bus has one door ("fold", two leaves swing
 *                  out). A door is cut out of the merged body only while it is open (vehicle-moving.js), so parked
 *                  cars stay a few draw calls. Car doors: [front right, front left, rear right, rear left].
 *   v.rig.gates(name, t)  the lorry's tail gate ("gate2") and drop sides ("gate0" left, "gate1" right); null on others.
 *   v.rig.seats    [{ pos: Vector3 (local; the seated figure's origin, as vehicle-meshes.js SEAT), heading (local
 *                  radians, 0 = facing +z), kind: "driver" | "front" | "rear" | "bus" }]; bus seats show through
 *                  the windows.
 *   v.rig.lights   { setBrake(on), setHead(on), setIndicator("L" | "R" | "both" | null, t), setReverse(on),
 *                  setRunning(on), state() }: emissive levels in the vehicle's own trim material (uniforms), no
 *                  THREE.Light. setIndicator's t is a clock in seconds (blinks at ~1.4 Hz; omit t = steady on).
 *                  Head lamps also light the tail lamps (dim) and a taxi's roof sign. While v.rig.auto is true
 *                  (default) F.Vehicles.animate sets brake (slowing, or stopped with somebody aboard) and reverse
 *                  from the speed it is given; set v.rig.auto = false to drive them yourself.
 *   v.rig.exhaust  { pos: Vector3 (local tail-pipe tip), fuel: "petrol" | "diesel" | "electric" } or, for a
 *                  bicycle, null. Electric cars have no pipe (pos is null).
 *   v.rig.interior { wheel: the steering wheel Object3D or null, seats: rig.seats.length }.
 *   v.rig.wheels(spin)  wheel roll angle (rad);   v.rig.steer(angle)  front wheels / fork yaw (rad, > 0 = left).
 *   Bicycles: v.rig.pedals(phase) crank angle (rad; the crank becomes its own mesh on first use).
 *   Motorcycles: v.rig.kickstand(down) side stand down (parked) or up (riding); v.rig.stand is its state.
 *   Two-wheelers: v.rig.helmet { wear(figureGroup), remove(figureGroup) } puts a helmet on a cast figure's head
 *                  (F.VehicleRig.helmet), hiding its hair / cap piece until removed.
 *
 * BUSINESS CONTEXT: owner's realism pass (doors, lights that come on, exhaust, people inside), shared with the
 *   behaviour / sound workstream (js/game/*); features/kampung-quest-playability/notes-vehicles.md.
 * DEPENDENCIES: KQ.Figures.VehicleMats, KQ.Figures.Geo; THREE. Attached by vehicle-moving.js and vehicle-two-wheel-geo.js.
 * HOW TO TEST: npx playwright test tests/kampung-quest-vehicle-rig.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const BLINK = 0.72;

  /* ------------------------------ lights ------------------------------ */

  /** The lamp levels from the light state, written to the trim material's two uniform vectors. */
  function applyLights(v, st) {
    const m = v.trimMat;
    if (!m) return;
    const a = m.userData.uLampA.value;
    const b = m.userData.uLampB.value;
    const on =
      st.indT === undefined || st.indT === null ? 1 : st.indT % BLINK < BLINK * 0.55 ? 1 : 0;
    const ind = (k) => (st.ind === k || st.ind === "both" ? on : 0);
    a.set(
      st.head ? 1 : 0,
      st.head ? 1 : st.running ? 0.75 : 0,
      Math.max(st.head ? 0.5 : 0, st.brake ? 0.7 : 0),
      st.brake ? 1 : 0,
    );
    b.set(ind("L"), ind("R"), st.reverse ? 1 : 0, st.sign);
  }

  /** The lights controller of a vehicle (see the header). */
  function lights(v) {
    const st = { head: false, brake: false, ind: null, indT: null, reverse: false, running: false };
    st.sign = v.kind === "bus" ? 1 : 0;
    const set = (k, on) => {
      st[k] = Boolean(on);
      if (k === "head" && v.style === "taxi") st.sign = st.head ? 1 : 0;
      applyLights(v, st);
    };
    const ctl = {
      setBrake: (on) => set("brake", on),
      setHead: (on) => set("head", on),
      setReverse: (on) => set("reverse", on),
      setRunning: (on) => set("running", on),
      setIndicator(side, t) {
        st.ind = side === "L" || side === "R" || side === "both" ? side : null;
        st.indT = t === undefined ? null : t;
        applyLights(v, st);
      },
      state: () => Object.assign({ levels: levels(v) }, st),
    };
    applyLights(v, st);
    return ctl;
  }

  /** The eight lamp levels now (head, drl, tail, brake, indicator L, indicator R, reverse, sign). */
  function levels(v) {
    if (!v.trimMat) return [];
    return v.trimMat.userData.uLampA.value
      .toArray()
      .concat(v.trimMat.userData.uLampB.value.toArray());
  }

  /* ------------------------------ helmets ------------------------------ */

  /** A full-face-ish open helmet: a shell and a dark visor (one mesh, cached per colour). */
  function helmetGeo(hex) {
    const key = "h" + hex;
    if (cache[key]) return cache[key];
    const P = F.VehicleParts;
    const shell = new THREE.SphereGeometry(0.5, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62);
    cache[key] = F.Geo.merge([
      P.tag(P.paint(shell, hex), 2),
      P.tag(P.lens(0.84, 0.32, 0.3, [0, 0.02, 0.36], "#1a2430", [0.15, 0, 0], 14), 2),
    ]);
    return cache[key];
  }
  const cache = {};

  // The helmet's own frame: the shell is a ball of radius 0.5, open below its rim.
  /** Height of the rim; what counts as covered (just below it); the most a shell may grow. */
  const RIM = -0.184;
  const COVERED = -0.21;
  const GROW_MOST = 1.14;

  /**
   * Make the shell so much bigger that nothing of the head stands out above its rim: a hijab or a songkok fills more of
   * its box than a ball does. The rim stays at its height, clear of the eyes, so the shell grows upwards.
   */
  function grow(head, mesh) {
    mesh.updateMatrix();
    const into = mesh.matrix.clone().invert();
    const { position } = head.attributes;
    const p = new THREE.Vector3();
    let most = 0;
    for (let i = 0; i < position.count; i += 1) {
      p.fromBufferAttribute(position, i).applyMatrix4(into);
      if (p.y > COVERED) most = Math.max(most, p.length() / 0.5);
    }
    const k = Math.min(GROW_MOST, Math.max(1, most * 1.03)); // a little more: the shell's faces are flat
    const lift = new THREE.Vector3(0, -RIM * (k - 1) * mesh.scale.y, 0).applyEuler(mesh.rotation);
    mesh.position.add(lift);
    mesh.scale.multiplyScalar(k);
  }

  /** A villager's helmet: over the hair, clear of the eyes; a hat with a brim comes off under it. */
  function wearVillager(rig, mesh) {
    rig.helmet = true;
    F.villagerCapOff(rig, true);
    const head = rig.head.geometry;
    head.computeBoundingBox();
    const size = head.boundingBox.getSize(new THREE.Vector3());
    const c = head.boundingBox.getCenter(new THREE.Vector3());
    mesh.scale.set(size.x * 1.0, size.y * 1.02, size.z * 1.14);
    mesh.position.set(c.x, c.y + size.y * 0.12, c.z - size.z * 0.02);
    mesh.rotation.x = -0.2;
    grow(head, mesh);
    rig.head.add(mesh);
    return true;
  }

  /** Dani's own short hair, fitted to his skull. */
  const daniHair = (colour) =>
    F.daniHeadPiece(F.headPieceGeometry({ type: "human_crop", colour: colour || "#2a1c14" }));

  /** Fit a helmet to a cast figure's head (its head piece's box) and hide the hair / cap piece. */
  function wear(figure, mesh) {
    const rig = figure && figure.userData && figure.userData.rig;
    if (!rig || !rig.head || F.isBlock(rig)) return false; // the block hero's TV case is his helmet
    if (F.villagerCapOff && rig.villager) return wearVillager(rig, mesh);
    const acc = rig.accessory;
    // Dani's eyes are high and wide on his face: his helmet sits further up and back, clear of them
    const high = F.isDaniV2 && F.isDaniV2(rig);
    // under a brim or a dress-up helmet it is measured on his hair, or it would be a giant's
    const hatted = high && rig.wornHead && F.Hats.brimmed(rig.wornHead.type);
    const under = hatted ? daniHair(rig.wornHead.hair) : acc.geometry;
    under.computeBoundingBox();
    const box = under.boundingBox;
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    mesh.scale.setScalar(Math.max(size.x, size.z) * 1.12);
    mesh.position.set(c.x, c.y + size.y * (high ? 0.1 : -0.12), c.z);
    mesh.rotation.x = high ? -0.22 : 0;
    rig.head.add(mesh);
    acc.visible = false;
    F.refreshRig(rig); // Dani is drawn with his head piece joined in: without this it stays on under the helmet
    return true;
  }

  /** Take a helmet off a figure and show its head piece again. */
  function remove(figure, mesh) {
    const rig = figure && figure.userData && figure.userData.rig;
    if (mesh.parent) mesh.parent.remove(mesh);
    if (rig && rig.helmet) {
      rig.helmet = false;
      F.villagerCapOff(rig, false);
    }
    if (!rig || !rig.accessory) return;
    rig.accessory.visible = true;
    F.refreshRig(rig);
  }

  /** A helmet controller for a rider (one helmet mesh per vehicle, made on first use). */
  function helmet(hex) {
    let mesh = null;
    const get = () => mesh || (mesh = new THREE.Mesh(helmetGeo(hex), F.VehicleMats.sharedTrim()));
    return {
      wear: (fig) => wear(fig, get()),
      remove: (fig) => mesh && remove(fig, mesh),
      mesh: () => mesh,
    };
  }

  /* ------------------------------ attach ------------------------------ */

  /** Seats as Vector3 records. */
  const seatList = (list) =>
    (list || []).map((s) => ({
      pos: new THREE.Vector3(s.pos[0], s.pos[1], s.pos[2]),
      heading: s.heading || 0,
      kind: s.kind,
    }));

  /** The parts every rig has. */
  function base(v, opts) {
    const e = opts.exhaust;
    v.rig = {
      auto: true,
      doors: [],
      seats: seatList(opts.seats),
      lights: lights(v),
      exhaust:
        e === undefined
          ? null
          : { pos: e ? new THREE.Vector3(e[0], e[1], e[2]) : null, fuel: opts.fuel },
      interior: {
        wheel: v.steering || null,
        seats: (opts.seats || []).length,
      },
      wheels: (spin) => v.wheels.forEach((w) => (w.rotation.x = spin)),
      steer: (a) => v.pivots.forEach((p) => (p.rotation.y = a)),
    };
    return v.rig;
  }

  /** The automatic lights from the speed (brake when slowing or stopped with a driver, reverse going back). */
  function autoLights(v, dt, speed) {
    const rig = v.rig;
    if (!rig || rig.auto === false || !(dt > 0)) return;
    const was = v.lastSpeed === undefined ? speed : v.lastSpeed;
    v.lastSpeed = speed;
    const slowing = Math.abs(speed) < Math.abs(was) - dt * 0.8;
    v.brakeHold = slowing ? 0.35 : Math.max(0, (v.brakeHold || 0) - dt);
    const brake = v.brakeHold > 0 || (Math.abs(speed) < 0.05 && (v.occupied || v.kind === "bus"));
    const reverse = speed < -0.05;
    if (brake !== v.lastBrake) rig.lights.setBrake(brake);
    if (reverse !== v.lastReverse) rig.lights.setReverse(reverse);
    v.lastBrake = brake;
    v.lastReverse = reverse;
  }

  F.VehicleRig = {
    base,
    lights,
    helmet,
    wear,
    remove,
    autoLights,
    levels,
  };
})((window.KQ = window.KQ || {}));
