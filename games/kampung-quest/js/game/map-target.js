/* ============================================================================
 * FILE: map-target.js
 * PURPOSE: The "go here" target a child picks on the full map: one place at a time, shown as a blue
 *          arrow on the radar rim and a blue beacon on the ground (markers.js), cleared on arrival
 *          (about 4 m, more for a big place) or when it is tapped again. It never replaces the
 *          mission objective: that stays pink, this is blue, and both show at once.
 * BUSINESS CONTEXT: playability round AC-P4. Also gives the full map the walking route to the
 *   target (the shortest path on the pedestrian graph) so a child can see how to get there.
 * DEPENDENCIES: map-places.js, pathing.js (the NPCs' path graph), ui-core.js (toasts), KQ.Sim.MapView.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const T = { place: null };
  const COLOR = "#38bdf8";

  /** The current target place, or null. */
  const active = () => T.place;

  /** Is this place the current target? */
  const is = (place) =>
    Boolean(T.place && place && T.place.id === place.id && T.place.city === place.city);

  /** Farther than this (m) the message suggests a ride. */
  const FAR = 150;

  /** Make a place the go-here target (replacing the last one) and say so (`say` replaces the usual line). */
  function set(place, say) {
    T.place = Object.assign({}, place);
    G.S.hudDirty = true;
    const to = pos(G.S);
    const h = G.S.player.pos;
    const far = to && !G.Vehicles.mounted() && Math.hypot(to.x - h.x, to.z - h.z) > FAR;
    G.UI.toast(
      say ||
        "Going to " +
          place.label +
          ". Follow the blue line!" +
          (far ? " It's far: try a car." : ""),
      "hint",
      4200,
      "gohere",
    );
  }

  /** Forget the target. */
  function clear() {
    if (!T.place) return;
    T.place = null;
    G.S.hudDirty = true;
    G.UI.dismissToast("gohere");
  }

  /** Tap the same place again to stop going there; any other place becomes the target. */
  function toggle(place) {
    if (is(place)) clear();
    else set(place);
  }

  /**
   * Where to point at (x, z): the place itself, or, while the hero is in another city, the bus, train or cable car
   * that goes there (whichever is nearer). Null without a target.
   */
  function pos(s) {
    const p = T.place;
    if (!p) return null;
    if (p.city === G.MapPlaces.cityNow(s)) return { x: p.x, z: p.z };
    const h = s.player.pos;
    const far = (q) => Math.hypot(q.x - h.x, q.z - h.z);
    return rides(s, p.city).sort((a, b) => far(a) - far(b))[0] || null;
  }

  /**
   * Where the ways to the city `to` start in this one: the bus stop and the fast train's station between Makkah and
   * Madinah, the cable car to and from Ta'if (from Madinah: first the way to Makkah).
   */
  function rides(s, to) {
    const city = G.MapPlaces.cityNow(s);
    const R = KQ.WorldParts.RAIL;
    let ids = [city === "madinah" ? "busStop" : "miqat"].concat(R && R[city] ? [R[city].id] : []);
    if (city === "taif") ids = ["taif_station"];
    if (city === "makkah" && to === "taif") ids = ["cable_makkah"];
    return ids
      .map((id) => s.world.pois[id])
      .filter(Boolean)
      .map((poi) => ({ x: poi.pos.x, z: poi.pos.z }));
  }

  /** At the wheel one arrives at the kerb, not at the door (m). */
  const KERB = 14;

  /** Per-tick: clear the target when the hero has arrived, with a little cheer. In the other city it waits. */
  function check(s) {
    const p = T.place;
    if (!p) return;
    if (p.city !== G.MapPlaces.cityNow(s)) return;
    const h = s.player.pos;
    const reach = G.Vehicles.mounted() ? Math.max(p.reach || 0, KERB) : p.reach;
    if (!KQ.Sim.MapView.arrived(h.x, h.z, p.x, p.z, reach)) return;
    T.place = null;
    s.hudDirty = true;
    G.UI.dismissToast("gohere");
    G.UI.toast("You are here: " + p.label + "!", "good", 3600);
  }

  G.MapTarget = { COLOR, active, is, set, clear, toggle, pos, check };
})((window.KQ = window.KQ || {}));
