/* ============================================================================
 * FILE: water.js
 * PURPOSE: The game side of "wudu only at water" (G.Water): reads the water points the world
 *          offers (the interactables with a `water` record: the mosque's and the Haramain's men's and
 *          women's taps, a home's bathroom sink), says whether the hero is at one for their side,
 *          points them to the nearest one when they are not, and draws the little stream of water
 *          that runs from the tap while a wudu step is shown.
 * BUSINESS CONTEXT: hotfix "when taking wudu it has to be at a water area". The rules are pure
 *   (KQ.Sim.Water); this file only gathers the points and sets the go-here target.
 * DEPENDENCIES: sim/water.js, map-target.js, map-places.js, hero.js, home.js, ui-core.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  /** Taps this near (m) to the big mosque's own place are its taps. */
  const SAME_MOSQUE_M = 30;
  const S = () => G.S;
  const SIM = () => KQ.Sim.Water;
  /** The one stream mesh (built on first use) and its scroll. */
  const ST = { mesh: null, tex: null, on: false };

  /** The water points of the world the hero is in, as plain records the sim understands. */
  function points() {
    return S()
      .world.interactables.filter((i) => SIM().isWaterId(i.id) && i.water)
      .map((i) => ({
        id: i.id,
        x: i.pos.x,
        z: i.pos.z,
        side: i.water.side,
        heading: i.water.heading,
        spout: i.water.spout,
      }));
  }

  /** The hero's side at the taps: a girl uses the women's, a boy the men's. */
  const side = () => (G.Hero && G.Hero.isGirl() ? "women" : "men");

  /** Is the hero at a water point they may use? {ok, point} or {ok: false, target, hint}. */
  function check() {
    const p = S().player.pos;
    return SIM().check(points(), p.x, p.z, side());
  }

  /** The hero is inside their home (the only water there is the bathroom sink). */
  const atHome = () => Boolean(G.Home && G.Home.state && G.Home.state.inside);

  /** Make the nearest water point the blue go-here target (not inside a home: it is off the map). */
  function pointTo(target) {
    if (!target || atHome()) return false;
    const city = G.MapPlaces.cityNow(S());
    const spot = G.MapPlaces.find(S(), city, "wudu");
    G.MapTarget.set(
      {
        id: "water:" + target.id,
        kind: "wudu",
        label: "Wudu place",
        city,
        x: target.x,
        z: target.z,
        reach: 3,
        // the walking graph knows the big mosque's taps; a porch is led to by its own place
        node:
          spot && Math.hypot(spot.x - target.x, spot.z - target.z) < SAME_MOSQUE_M
            ? spot.node
            : undefined,
      },
      SIM().HINT + ". Follow the blue line!",
    );
    return true;
  }

  /**
   * Wudu was wanted away from water: say so, and lead to the nearest tap (a blue arrow outdoors, a
   * line about the bathroom at home).
   */
  function refuse(at) {
    G.UI.clearToasts(); // the hint must be the message shown, not queued behind another
    if (pointTo(at.target)) return;
    const where = atHome()
      ? "The bathroom sink is in the corner of your flat."
      : "Look for the ablution taps.";
    G.UI.toast(SIM().HINT + ". " + where, "hint", 4600, "wudu-water");
  }

  /* ------------------------------ the stream ------------------------------ */

  /** A tall thin stripe texture for the falling water. */
  function stripes() {
    const c = document.createElement("canvas");
    c.width = 8;
    c.height = 64;
    const x = c.getContext("2d");
    for (let y = 0; y < 64; y += 1) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(y * 0.4) * Math.cos(y * 0.13));
      x.fillStyle = "rgba(255,255,255," + a.toFixed(2) + ")";
      x.fillRect(0, y, 8, 1);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  /** The stream mesh: a thin open cone (it flares a little where it lands), one draw call. */
  function ensureStream() {
    if (ST.mesh) return ST.mesh;
    ST.tex = stripes();
    const geo = new THREE.CylinderGeometry(0.012, 0.028, 1, 8, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      map: ST.tex,
      color: 0xbfe6ff,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    });
    ST.mesh = new THREE.Mesh(geo, mat);
    ST.mesh.frustumCulled = false;
    ST.mesh.castShadow = false;
    ST.mesh.visible = false;
    S().scene.add(ST.mesh);
    return ST.mesh;
  }

  /**
   * Run (or stop) the water from a spout {x, y, z}: it falls to the basin below (about 0.5 m at the
   * mosque taps, 0.1 m at a sink).
   */
  function stream(spout, on, floorY) {
    ST.on = Boolean(on && spout);
    if (!ST.on) {
      if (ST.mesh) ST.mesh.visible = false;
      return;
    }
    const m = ensureStream();
    const low = floorY === undefined ? Math.max(0.1, spout.y - 0.5) : floorY;
    const h = Math.max(0.08, spout.y - low);
    m.scale.set(1, h, 1);
    m.position.set(spout.x, low + h / 2, spout.z);
    m.visible = true;
  }

  /** Per frame: scroll the stripes downwards (still when the child asked for reduced motion). */
  function update(dt) {
    if (!ST.on || !ST.tex || G.Settings.reduced()) return;
    ST.tex.offset.y -= dt * 2.4;
  }

  /** What a test can see. */
  const debug = () => ({
    streamOn: ST.on,
    streamVisible: Boolean(ST.mesh && ST.mesh.visible),
    points: points().map((p) => p.id),
    side: side(),
  });

  G.Water = { points, side, check, refuse, pointTo, stream, update, debug };
})((window.KQ = window.KQ || {}));
