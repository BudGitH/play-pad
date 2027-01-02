/* ============================================================================
 * FILE: prayer-flow.js
 * PURPOSE: The prayer controller (business rules 2 and 5): the azan with live captions, the
 *          guidance trail to the mosque, wudu at the taps, the prayer steps in the hall with the
 *          hero taking each posture, the reward, and the qada card.
 * BUSINESS CONTEXT: AC-7 (azan once, captions always, audio only when visible + unmuted), AC-8
 *   (wudu order, raka'at counts, hero poses, gentle hints, no fail state), AC-9 (late = still
 *   praised; missed = qada, any time, no penalty). Edge cases: a prayer due during a menu shows its
 *   card after the menu closes; reloading mid-flow resumes at the start of the step; Maghrib ->
 *   Isyak are tracked separately by KQ.Sim.Prayer.
 * DEPENDENCIES: KQ.Sim.Prayer (the logic), prayer-ui.js, prayer-text.js, audio.js, player.js,
 *   camera.js, markers.js, pathing.js, prayer-place.js (the free floor and the camera angle). Reads shared state from KQ.Game.S.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const KAMPUNG_HALL = { x: -45, z: -33, heading: -Math.PI / 2 };
  /** The men's spot as a function of the region: the kampung mosque's, or the current holy city's. */
  const menHall = () =>
    KQ.region === "haramain" && KQ.Holy && KQ.Holy.world
      ? KQ.Holy.HALL[KQ.Holy.world.city()]
      : KAMPUNG_HALL;
  /**
   * The hero's prayer spot. The girl hero prays in the women's rows (AC-P10): the kampung mosque's
   * women's section behind the screen (`G.NpcGoals.HERO_SPOT_WOMEN`), or the world's
   * `prayer_spot_women` in the holy cities; same qibla heading. Prayer rules are untouched.
   */
  function hallNow() {
    const men = menHall();
    if (!G.Hero || !G.Hero.isGirl()) return men;
    if (KQ.region !== "haramain")
      return Object.assign({}, G.NpcGoals.HERO_SPOT_WOMEN, { heading: men.heading });
    const it = G.S && G.S.world.interactables.find((i) => i.id === "prayer_spot_women");
    return it ? { x: it.pos.x, z: it.pos.z, heading: men.heading } : men;
  }
  const HALL_SPOT = {
    get x() {
      return hallNow().x;
    },
    get z() {
      return hallNow().z;
    },
    get heading() {
      return hallNow().heading;
    },
  };
  const W = () => G.Water;
  const NAMES = () => KQ.Sim.Prayer.DISPLAY;
  const SUNAT = () => KQ.Sim.Prayer.SUNAT;
  /** A sunat prayer the hero wandered away from (this far from the hall, no screen open) is dropped. */
  const STRAY_M = 50;
  /** Sheet-close reasons that are not a "Not now": the sunat flow carries on. */
  const KEEP_FLOW = ["done", "refit", "replaced"];

  const F = {
    name: null,
    azanLive: false,
    t: 0,
    cueIdx: -1,
    pending: false,
    expanded: false,
    hideAt: 0,
    guide: false,
    guideT: 0,
    later: false, // Pray was pressed while a scene has the hero: it starts as soon as he is free
    wayTo: null,
    toHome: false, // the lift home counts as a place to pray as well
    strayT: 0,
    card: null,
    wui: null,
    pui: null,
    wudu: { taps: 0, tried: -1 },
    tap: null,
    pray: { tried: null, cue: null, hint: "", seed: 0 },
    viewShift: 0,
    viewName: null,
    shotSpot: null,
    shotKind: null,
  };
  const S = () => G.S;

  /**
   * The sim's live prayer-flow record (phase, wudu / prayer progress), or null when no flow is
   * running.
   */
  function flowState() {
    return S().sim.prayer.state().flow;
  }

  /** Is a FARD prayer flow running? A sunat flow does not hold back the azan of a prayer that falls due. */
  function fardFlowRunning() {
    const flow = flowState();
    return Boolean(flow) && flow.kind !== "sunat";
  }

  /** Is a sunat flow running (open or not)? */
  function sunatFlowRunning() {
    const flow = flowState();
    return Boolean(flow) && flow.kind === "sunat";
  }

  /** Is a wudu or prayer screen showing? Cards and guidance hold back while one is. */
  function screenOpen() {
    return Boolean(F.wui || F.pui);
  }

  /* ------------------------------ azan card ------------------------------ */

  /**
   * Build the azan card on first use (lazily, so no DOM exists before it is needed) and return it.
   */
  function ensureCard() {
    if (F.card) return F.card;
    F.card = G.PrayerUI.azanCard(() => next());
    const tl = G.Hud.refs.tl;
    tl.insertBefore(F.card.el, G.Hud.refs.mission);
    return F.card;
  }

  /**
   * Choose the caption cue for azan time t: the cue whose start has passed (Subuh's extra line only
   * in its own window).
   */
  function pickCue(cues, t, name) {
    if (name === "subuh" && t >= 70.2 && t <= 72) return cues.find((c) => c.subuhOnly) || null;
    let best = null;
    cues.forEach(function (c) {
      if (c.subuhOnly || c.start === null) return;
      if (t >= c.start - 0.3) best = c;
    });
    return best || cues.find((c) => !c.subuhOnly) || cues[0];
  }

  /**
   * Per frame while the azan is live: follow the audio clock when there is one, update the caption,
   * and end the azan after its last cue.
   */
  function advanceCaptions(dt) {
    F.t += dt;
    const at = G.Audio.azanTime();
    if (at !== null) F.t = at;
    const cues = G.PrayerText.azanCues();
    const cue = pickCue(cues, F.t, F.name);
    const idx = cues.indexOf(cue);
    if (idx !== F.cueIdx && F.card) {
      F.cueIdx = idx;
      G.PrayerUI.setCue(F.card, cue);
    }
    const last = cues.reduce((m, c) => Math.max(m, c.end || 0), 0);
    if (F.t > last + 2.5 || (G.Audio.azanEnded() && F.t > last - 1)) endAzan();
  }

  /**
   * The azan has finished: stop its audio and leave the bar up for a few seconds before it hides.
   */
  function endAzan() {
    F.azanLive = false;
    G.Audio.stopAzan();
    F.hideAt = S().t + 6;
  }

  /**
   * Reveal the azan card with the current caption, as a bar or expanded, and lift the hero clear of
   * it.
   */
  function showCardNow() {
    const card = ensureCard();
    card.full = G.PrayerText.title(F.name);
    card.title.textContent = KQ.Sim.Prayer.DISPLAY[F.name] + " time!";
    card.el.hidden = false;
    card.el.classList.toggle("is-bar", !F.expanded);
    card.el.classList.toggle("is-large", G.Settings.prefs.captionSize === "large");
    G.PrayerUI.setCue(card, pickCue(G.PrayerText.azanCues(), F.t, F.name));
    F.pending = false;
    liftHero(0);
  }

  /** Nudge the picture up so a bottom card does not cover the hero. */
  function liftHero(px) {
    if (!screenOpen()) G.Camera.setShift(px * 0.4);
  }

  /**
   * Show a queued azan card once nothing else (modal, prayer screen, running flow) is in the way.
   */
  function maybeShowCard() {
    if (!F.pending) return;
    if (G.UI.modalOpen() || screenOpen() || fardFlowRunning()) return;
    showCardNow();
  }

  /** The flow has started: the azan stops (we are praying now) and its captions go away. */
  function quietCard() {
    F.pending = false;
    F.expanded = false;
    if (F.azanLive) endAzan();
    hideCard();
  }

  /** Hide the azan card and give the hero's framing back. */
  function hideCard() {
    if (F.card) F.card.el.hidden = true;
    liftHero(0);
  }

  /* ------------------------------ events ------------------------------ */

  /**
   * A prayer has fallen due: start the azan (unless already praying) and queue its card; toast the
   * captions hint when sound is off.
   */
  function onDue(name) {
    dropIdleSunat();
    F.name = name;
    F.t = 0;
    F.cueIdx = -1;
    F.expanded = true;
    F.guide = false;
    F.azanLive = true;
    const busy = fardFlowRunning();
    if (busy) {
      G.Audio.stopAzan();
    } else {
      G.Audio.startAzan();
    }
    F.pending = true;
    if (G.Audio.azanActive() === false && G.Audio.debug().muted)
      G.UI.toast("Sound is off, so you can read the azan here.", "hint");
  }

  /**
   * A fard prayer falling due always takes over from a sunat flow nobody is looking at (its wudu
   * screen / prayer screen is closed): drop the flow, keep the wudu clean. A sunat screen that is
   * still open is left alone; the azan card shows once it closes.
   */
  function dropIdleSunat() {
    if (sunatFlowRunning() && !screenOpen()) S().sim.prayer.cancelFlow();
  }

  /** A prayer window has passed: tell the child, kindly, that it can be made up (qada) any time. */
  function onQada(name) {
    G.UI.toast(
      NAMES()[name] + " time has passed. You can make it up (qada) any time. No rush.",
      "hint",
      5200,
    );
  }

  /** Midnight rollover: reset the day's missions and collectibles and announce the fresh day. */
  function onNewDay() {
    const m = S().sim.missions.snapshot();
    S().sim.missions.restore({ active: m.active, completed: [], stickers: m.stickers });
    G.Collectibles.resetAll(S().collect);
    G.UI.toast("A new day in the kampung! New missions are ready.", "good", 5200);
  }

  /**
   * The one `due` event that should start an azan: the last prayer to fall due in this batch whose
   * window has not already closed in the same batch. A long clock jump (rest, a menu, a test hook)
   * can cross several start times at once; the azan sounds for the prayer that is actually due
   * now, once, not for every start time that was stepped over.
   */
  function liveDue(events) {
    let live = null;
    events.forEach(function (ev) {
      if (ev.type === "due") live = ev;
      else if (ev.type === "qada" && live && live.name === ev.name && live.day === ev.day)
        live = null;
    });
    return live;
  }

  /** Route the sim's prayer events (due, qada, newday) to their handlers. */
  function onEvents(events) {
    const live = liveDue(events);
    events.forEach(function (ev) {
      if (ev.type === "due") {
        if (ev === live) onDue(ev.name);
      } else if (ev.type === "qada") onQada(ev.name);
      else if (ev.type === "newday") onNewDay();
    });
  }

  /* ------------------------------ guidance ------------------------------ */

  /**
   * The POI the guidance trail should lead to (taps for wudu, hall for prayer), or null when
   * nothing is pending.
   */
  function destination() {
    const ps = S().sim.prayer.state();
    const near = G.PrayerPlaces.goTo;
    if (ps.flow) return near(ps.flow.phase === "pray" ? "hall" : "wudu", F.toHome);
    if (ps.due || ps.qada.length) return near("wudu", F.toHome);
    return F.wayTo;
  }

  /**
   * Recompute the footprint trail from the hero to the destination; clear it once the hero is
   * within 4 m.
   */
  function computeGuide() {
    const dest = destination();
    const hero = S().player.pos;
    const world = S().world;
    if (!dest || U.dist(hero.x, hero.z, world.pois[dest].pos.x, world.pois[dest].pos.z) < 4) {
      G.Markers.showTrail(S().markers, null, world.heightAt);
      F.guideDest = null;
      F.wayTo = null;
      return;
    }
    F.guideDest = dest;
    const pts = G.Path.toPoi(S().npcs.pathP, hero.x, hero.z, dest);
    G.Markers.showTrail(
      S().markers,
      pts ? [{ x: hero.x, z: hero.z }].concat(pts) : null,
      world.heightAt,
    );
  }

  /** The phone auto-collapse shrank the card to its pill: drop the camera lift with it. */
  function collapse() {
    F.expanded = false;
    if (F.card) F.card.el.classList.add("is-bar");
    liftHero(0);
  }

  /**
   * Far from the mosque the Pray button leads the way: turn the guide on, fold the azan card and draw the trail.
   */
  function showWay() {
    F.guide = true;
    F.toHome = false;
    F.guideT = 0;
    collapse();
    keepFocus();
    computeGuide();
    G.Audio.play("tap");
    G.UI.toast("Follow the green footprints to the mosque.", "good");
  }

  /**
   * The azan card's Pray button folds away with the card; if keyboard focus was on it (or
   * lost), move it to the Pray dock button so it never drops to the page body.
   */
  function keepFocus() {
    const a = document.activeElement;
    const lost = !a || a === document.body || !a.isConnected;
    if (!lost && !(F.card && F.card.el.contains(a))) return;
    const pray = G.Hud.refs.dockBtns && G.Hud.refs.dockBtns.pray;
    if (pray) pray.focus({ preventScroll: true });
  }

  /** The roosters are after the hero (flock.js): footprints to the nearest mosque or lift home, whichever is nearer. */
  function lead() {
    F.guide = true;
    F.toHome = true;
    F.guideT = 0;
    computeGuide();
  }

  /** They are off: the footprints they brought go too; those the player asked for stay. */
  function unlead() {
    if (F.toHome) clearGuide();
  }

  /** Turn the guidance trail off and remove its footprints. */
  function clearGuide() {
    F.guide = false;
    F.toHome = false;
    F.guideDest = null;
    F.wayTo = null;
    if (S().markers) G.Markers.showTrail(S().markers, null, S().world.heightAt);
  }

  /* ------------------------------ camera / hero ------------------------------ */

  /**
   * Cut to the shot for the current step: the view (close-up, front, side, behind) chosen by
   * "Change view" for this kind of step, eased by the camera's scripted-shot API. `kind` is the
   * posture type (prayer) or the pose (wudu); `spot` {x, y, z, heading} is where the hero stands.
   */
  function shot(kind, spot) {
    if (spot) F.shotSpot = spot;
    if (kind) F.shotKind = kind;
    if (!F.shotSpot) return;
    if (G.Home.state.inside) return G.RitualUI.fitShift(); // the dollhouse camera already cuts the walls away
    const list = G.Shots.views(F.shotKind, Boolean(F.tap));
    const from = F.viewShift % list.length;
    const order = list.slice(from).concat(list.slice(0, from), F.tap ? [] : ["above"]);
    const best = G.PrayerPlace.filmed(
      order.map((view) => ({
        view,
        frame: atTap(G.Shots.frame(view, F.shotSpot, F.shotKind)),
      })),
      F.shotSpot.heading,
    );
    F.viewName = best.view;
    G.Camera.shot(best.frame);
    G.RitualUI.fitShift();
  }

  /** At a tap: metres to the camera (upright phone, other screens), and the height it aims at (feet, the rest). */
  const TAP_DIST = { tall: 2.9, wide: 2.3 };
  const TAP_LIFT = { feet: 0.55, rest: 0.78 };

  /**
   * At a tap the camera stands further back than for a prayer, so that the head, the hands under the stream and the feet
   * are all in frame (the aim stays on the hero: the tap's wall is solid and would pull the camera's arm in).
   */
  function atTap(frame) {
    if (!F.tap) return frame;
    frame.dist = window.innerHeight > window.innerWidth ? TAP_DIST.tall : TAP_DIST.wide;
    frame.lift = F.shotKind === "wudu_feet" ? TAP_LIFT.feet : TAP_LIFT.rest;
    return frame;
  }

  /** "Change view": the next of the three angles (close-up / front / side / behind), kept for the next steps too. */
  function changeView() {
    const was = F.viewName;
    // an angle that is blocked here falls back to another one: go on until the picture really changes
    for (let i = 0; i < 4 && F.viewName === was; i += 1) {
      F.viewShift += 1;
      shot();
    }
    G.UI.announce("View: " + G.Shots.NAMES[F.viewName], "caption");
    G.UI.toast("View: " + G.Shots.NAMES[F.viewName], "hint", 1400, "view");
  }

  /** Give the camera back to normal play after a wudu / prayer screen closes. */
  function leaveScreen() {
    G.Camera.clearShot();
    G.Camera.setShift(0, 0);
    F.shotSpot = null;
  }

  /* ------------------------------ wudu ------------------------------ */

  /** Snapshot of wudu progress (step index, taps so far, hint) for the wudu screen to draw. */
  function wuduView() {
    const info = S().sim.prayer.state().flow;
    const step = S().sim.prayer.nextWuduStep();
    return {
      index: info.wuduIndex,
      total: info.wuduTotal,
      taps: F.wudu.taps,
      step,
      tried: F.wudu.tried,
      hint: F.wudu.hint,
    };
  }

  /** Redraw the wudu screen and put the hero in the current step's pose. */
  function refreshWudu() {
    if (!F.wui) return;
    G.PrayerUI.wuduUpdate(F.wui, wuduView());
    const step = S().sim.prayer.nextWuduStep();
    if (!step) return;
    S().player.forcedPose = step.pose;
    const washing = step.pose.indexOf("wudu_") === 0;
    F.tap && W().stream(F.tap.spout, washing);
    shot(washing ? step.pose : "wudu_idle");
  }

  /**
   * "Next" on a wudu card: one wash (a tap of the 3 for the washes), with the hero's matching move
   * and sound. The step is done after its last tap, and the last step finishes the wudu.
   */
  function wuduAct() {
    const prayer = S().sim.prayer;
    const step = prayer.nextWuduStep();
    if (!step) return;
    F.wudu.tried = -1;
    F.wudu.hint = "";
    F.wudu.taps += 1;
    S().player.forcedPose = step.pose;
    G.Audio.play(step.pose === "idle" || step.pose === "doa" ? "tap" : "splash");
    if (F.wudu.taps >= step.count) {
      F.wudu.taps = 0;
      const res = prayer.wuduStep(step.id);
      if (res.ok && res.done) return finishWudu();
    }
    refreshWudu();
  }

  /**
   * Wudu is complete: close the screen and celebrate. The prayer itself is in the hall (the mosque's
   * footprints lead there); at a home it can be prayed right there ("Pray here").
   */
  function finishWudu() {
    G.UI.closeSheet("done");
    G.Audio.play("good");
    if (G.Home.state.inside) {
      G.UI.toast("Wudu done. You can pray here, or ride the lift to the mosque.", "good", 5000);
      return;
    }
    G.UI.toast("Wudu done. Now walk into the prayer hall.", "good", 5000);
    F.guide = true;
    computeGuide();
  }

  /** Where the hero stands for wudu: at the tap (its stand spot), facing it. */
  function wuduSpot(tap) {
    return {
      x: tap.x,
      y: S().world.heightAt(tap.x, tap.z),
      z: tap.z,
      heading: tap.heading,
    };
  }

  /**
   * Lock the hero at the tap, facing it, open the wudu stepper and frame the camera on them. `tap` is a
   * water point (KQ.Game.Water.points()); wudu is never opened anywhere else.
   */
  function openWudu(tap) {
    F.tap = tap;
    const spot = wuduSpot(tap);
    G.Player.lock(S().player, spot, "idle");
    F.wudu = { taps: 0, tried: -1, hint: "" };
    F.viewShift = 0;
    // The tap is in front of the hero: frame from behind, over the shoulder (the wall is in front).
    F.shotSpot = { x: spot.x, y: spot.y, z: spot.z, heading: spot.heading + Math.PI };
    F.wui = G.PrayerUI.wudu({ onAct: wuduAct, onView: changeView, onClose: closeWudu });
    refreshWudu();
  }

  /**
   * "Not now" (button, Escape, backdrop, dock) on a sunat screen ends the optional prayer (the wudu
   * stays clean), so the clock, the ambience and the HUD do not stay in prayer mode. A finished
   * step ("done"), a re-layout ("refit") or a sheet swap ("replaced") keeps the flow.
   */
  function letSunatGo(reason) {
    if (KEEP_FLOW.indexOf(reason) !== -1 || !sunatFlowRunning()) return;
    S().sim.prayer.cancelFlow();
    S().hudDirty = true;
  }

  /** The wudu screen closed: release the hero and the camera. */
  function closeWudu(reason) {
    F.wui = null;
    F.tap = null;
    W().stream(null, false);
    letSunatGo(reason);
    G.UI.announce("", "caption");
    G.Player.release(S().player);
    leaveScreen();
  }

  /* ------------------------------ prayer steps ------------------------------ */

  /**
   * The posture types accepted as the next prayer step (an optional step also accepts the one after
   * it).
   */
  function validTypes(prayer) {
    const next = prayer.nextPrayStep();
    if (!next) return [];
    const plan = KQ.Sim.Prayer.rakaatPlan(prayer.state().flow.name);
    const idx = plan.findIndex((s) => s.id === next.id);
    const out = [next.type];
    if (next.optional && plan[idx + 1]) out.push(plan[idx + 1].type);
    return out;
  }

  /**
   * Snapshot of prayer progress (rakaat, choices, hint, dhikr cue) for the prayer screen to draw.
   */
  function prayView() {
    const prayer = S().sim.prayer;
    const flow = prayer.state().flow;
    const next = prayer.nextPrayStep();
    const total = KQ.Sim.Prayer.rakaatOf(flow.name);
    const valid = validTypes(prayer);
    const rakaat =
      next && next.rakaat ? next.rakaat : next && next.type.indexOf("salam") === 0 ? total : 1;
    const seed = U.hash(next ? next.id : "end") + flow.prayIndex * 7;
    return {
      name: flow.name,
      kind: flow.kind,
      stepId: next ? next.id : "end",
      rakaat,
      total,
      choices: G.PrayerText.choices(valid, seed),
      want: valid,
      tried: F.pray.tried,
      hint: F.pray.hint,
      cue: F.pray.cue,
      mat: G.PrayerMat.isLaid(),
    };
  }

  /** The mat was laid or rolled up: redraw the card's mat buttons (the hero keeps their pose). */
  function matChanged() {
    if (F.pui) G.PrayerUI.prayUpdate(F.pui, prayView());
  }

  /** The card's "Lay mat" / "Skip mat" button: lay or roll up the mat and remember the choice. */
  function toggleMat() {
    const at = F.praySpot;
    if (!at) return;
    G.PrayerMat.toggle(at, at.y);
    matChanged();
  }

  /** The card's small mat button: the "My prayer mat" sheet (the card tucks away meanwhile). */
  function editMat() {
    G.PrayerMatSheet.open("prayer");
  }

  /** Redraw the prayer screen if it is open. */
  function refreshPray() {
    if (!F.pui) return;
    const view = prayView();
    G.PrayerUI.prayUpdate(F.pui, view);
    const next = S().sim.prayer.nextPrayStep();
    if (next) S().player.forcedPose = next.pose; // the hero shows the posture the card is about
    shot(view.want[0]);
  }

  /**
   * A posture tile was picked: a wrong one gives a hint, the right one poses the hero and advances
   * (or completes) the prayer.
   */
  function prayPick(type) {
    const prayer = S().sim.prayer;
    const res = prayer.prayStep(type);
    if (!res.ok) {
      F.pray.tried = type;
      F.pray.hint = hintFor(prayer);
      G.Audio.play("hint");
      return refreshPray();
    }
    F.pray.tried = null;
    F.pray.hint = "";
    const tile = G.PrayerText.TILE[res.step.type] || G.PrayerText.TILE.qiyam;
    F.pray.cue = G.PrayerText.DHIKR[tile[3]];
    S().player.forcedPose = res.step.pose;
    G.Audio.play("pose");
    if (res.done) return completePrayer(res.result);
    refreshPray();
  }

  /** The short gentle "Nearly! Next: Ruku (bow)." hint naming the expected posture (empty at the end). */
  function hintFor(prayer) {
    const want = prayer.nextPrayStep();
    return want ? G.PrayerText.nextHint(want.type) : "";
  }

  /**
   * Lock the hero at the hall's prayer spot (or `here`, facing the qibla), open the prayer stepper
   * and frame the camera.
   */
  function openPray(here) {
    const P = S().player;
    const spot = here || { x: HALL_SPOT.x, z: HALL_SPOT.z, heading: HALL_SPOT.heading };
    const y = S().world.heightAt(spot.x, spot.z);
    F.praySpot = { x: spot.x, z: spot.z, heading: spot.heading, y };
    F.lastHere = here || null;
    G.Player.lock(P, { x: spot.x, y, z: spot.z, heading: spot.heading }, "idle");
    F.pray = { tried: null, cue: null, hint: "", seed: 0 };
    F.viewShift = 0;
    F.shotSpot = { x: spot.x, y, z: spot.z, heading: spot.heading };
    F.pui = G.PrayerUI.pray({
      onPick: prayPick,
      onView: changeView,
      onMat: toggleMat,
      onMatEdit: editMat,
      onClose: closePray,
    });
    refreshPray();
    G.PrayerMat.begin(F.praySpot, y); // the mat the child chose to lay by itself (the card's button otherwise)
    matChanged();
  }

  /**
   * The prayer screen closed: release the hero unless the completion card is about to take over.
   */
  function closePray(reason) {
    F.pui = null;
    letSunatGo(reason);
    G.UI.announce("", "caption");
    if (!F.completing) {
      G.Player.release(S().player);
      G.PrayerMat.end();
    }
    leaveScreen();
  }

  /**
   * The prayer is done: award the star sticker (never coins), then show the praise card and release
   * the hero when it closes.
   */
  function completePrayer(result) {
    const voluntary = result.kind === "sunat";
    const award = voluntary ? { newSticker: false } : S().sim.missions.awardPrayer(result.name);
    F.completing = true;
    G.UI.closeSheet("done");
    F.completing = false;
    clearGuide();
    G.Audio.play("bell");
    S().player.forcedPose = "doa";
    const lines = [result.praise];
    if (award.newSticker) lines.push("You got a " + NAMES()[result.name] + " star sticker.");
    G.Menus.card({
      title: voluntary ? "You prayed a sunat prayer!" : "You prayed " + NAMES()[result.name] + "!",
      variant: "bubble",
      paragraphs: lines,
      buttons: [{ label: "Alhamdulillah", primary: true, icon: "check" }],
      onClose() {
        G.Player.release(S().player);
        G.PrayerMat.end();
        leaveScreen();
        S().hudDirty = true;
        if (!voluntary) G.UI.toast("Missions can carry on now.", "good");
      },
    });
    const at = F.praySpot || HALL_SPOT;
    F.viewShift = 0;
    shot("qiyam", { x: at.x, y: S().player.pos.y, z: at.z, heading: at.heading });
  }

  /* ------------------------------ entry points ------------------------------ */

  /**
   * Name of the FARD prayer the child can start now (running fard flow, due prayer, or the oldest
   * qada), or null when none is owed. Then the Pray action offers the voluntary sunat prayer.
   */
  function startable() {
    const ps = S().sim.prayer.state();
    if (ps.flow && ps.flow.kind !== "sunat") return ps.flow.name;
    if (ps.due) return ps.due;
    return ps.qada.length ? ps.qada[0].name : null;
  }

  /** True when the Pray action would start the voluntary sunat prayer (no fard prayer is owed). */
  function isVoluntary() {
    return !startable();
  }

  /** Nothing could start: say so kindly and name the next prayer and its time. */
  function notNow(extra) {
    const ps = S().sim.prayer.state();
    const next = ps.next
      ? NAMES()[ps.next.name] + " at " + KQ.PRAYER_TIMES[ps.next.name]
      : "tomorrow";
    G.UI.toast(
      (extra || "The taps are ready for prayer time.") + " Next prayer: " + next + ".",
      "hint",
      4600,
    );
  }

  /**
   * The heading that faces the qibla from a spot: from the region (KQ.Holy.qiblaAt, in Makkah and
   * Madinah) when it knows, else the mosque hall's heading (the kampung's qibla is west).
   */
  function qiblaHeading(x, z) {
    const holy = KQ.Holy;
    const inHoly = KQ.region === "haramain"; // the kampung's qibla is the mosque's: west (Holy.qiblaAt aims at Makkah's own origin)
    const q = inHoly && holy && typeof holy.qiblaAt === "function" ? holy.qiblaAt(x, z) : null;
    if (typeof q === "number" && Number.isFinite(q)) return q;
    if (q && Number.isFinite(q.yaw)) return q.yaw;
    if (q && Number.isFinite(q.x) && Number.isFinite(q.z)) return Math.atan2(q.x, q.z);
    return HALL_SPOT.heading;
  }

  /** Where the hero stands, facing the qibla: the prayer is here, or on the nearest free floor (prayer-place.js). */
  function heroHere() {
    const p = S().player.pos;
    return { x: p.x, z: p.z, y: S().world.heightAt(p.x, p.z), heading: qiblaHeading(p.x, p.z) };
  }

  /** How far from the taps or the hall (m) still counts as "at the mosque": prayer starts there without walking. */
  const COMPOUND_M = 25;
  /** The same in Makkah and Madinah, where the whole Haram is one mosque (m from the men's prayer spot). */
  const HARAM_M = 150;
  /** Standing this close to the hall's prayer spot (m) prays on the spot itself, in the rows. */
  const AT_SPOT_M = 3;
  /** Taps this near (m) belong to where the hero stands. */
  const TAPS_NEAR_M = 12;

  /** Metres from the hero to a place of the world (Infinity when this world has no such place). */
  function distTo(poi) {
    const p = S().world.pois[poi];
    const hero = S().player.pos;
    return p ? U.dist(hero.x, hero.z, p.pos.x, p.pos.z) : Infinity;
  }

  /** Is the hero at the mosque (near the taps or the hall; anywhere in the Haram), so praying needs no walking? */
  function inCompound() {
    const hero = S().player.pos;
    const hall = menHall();
    if (KQ.region === "haramain") return U.dist(hero.x, hero.z, hall.x, hall.z) <= HARAM_M;
    if (G.PrayerPlaces.atPorch(hero)) return true;
    return Math.min(distTo("mosque_wudu"), distTo("mosque_hall")) <= COMPOUND_M;
  }

  /** Where the prayer happens: the hall's own spot when the hero stands at it, else where they stand, facing the qibla. */
  function prayerSpot() {
    const hero = S().player.pos;
    if (U.dist(hero.x, hero.z, HALL_SPOT.x, HALL_SPOT.z) > AT_SPOT_M) return heroHere();
    const y = S().world.heightAt(HALL_SPOT.x, HALL_SPOT.z);
    return { x: HALL_SPOT.x, y, z: HALL_SPOT.z, heading: HALL_SPOT.heading };
  }

  /** Does the prayer ahead still need a wudu (not clean, and the flow is not already past it)? */
  function wuduNeeded() {
    const ps = S().sim.prayer.state();
    return !ps.wuduClean && !(ps.flow && ps.flow.phase === "pray");
  }

  /**
   * Wudu was wanted away from water: a short hint and a blue go-here target to the nearest tap
   * (footprints too when it is the mosque's own men's taps), instead of starting the stepper here.
   */
  function findWater(at) {
    W().refuse(at);
    collapse(); // the Pray button leads the way, as the footprints do: fold the card, keep focus (showWay)
    keepFocus();
    if (S().world.pois.mosque_wudu && at.target && !G.Home.state.inside) {
      const p = S().world.pois.mosque_wudu.pos;
      if (U.dist(at.target.x, at.target.z, p.x, p.z) < 8) {
        F.guide = true;
        F.guideT = 0;
        F.wayTo = "mosque_wudu";
        computeGuide();
      }
    }
    G.Audio.play("tap");
  }

  /**
   * The hero is in the middle of a scene (served at a counter, on a slide, in a train): the prayer opens by itself as
   * soon as he is free, so the two never pull at him at once.
   */
  function waitForScene() {
    F.later = true;
    collapse();
    G.UI.toast("We pray as soon as this is done.", "good", 3000);
  }

  /** Once a frame: the scene is over and nothing else is open, so go on with the prayer that waits. */
  function afterScene() {
    if (!F.later || G.HomeSeq.busy() || S().player.locked || G.UI.modalOpen()) return;
    F.later = false;
    next();
  }

  /**
   * Start the owed prayer (or the extra, voluntary one) and open its stepper at `spot` (where the
   * hero stands by default). Wudu comes first when it is not clean, and only at a water point (the hero
   * stands at the tap, facing it); anywhere else the hero is sent to water instead. A fard prayer
   * always replaces a sunat flow.
   */
  function startHere(spot) {
    if (G.HomeSeq.busy()) return waitForScene();
    const at = wuduNeeded() ? W().check() : null;
    if (at && !at.ok) return findWater(at);
    const res = S().sim.prayer.startFlow(startable() || SUNAT());
    if (!res.ok) return notNow(res.hint);
    clearGuide();
    quietCard();
    const here = spot && Number.isFinite(spot.x) ? spot : heroHere();
    if (res.phase !== "wudu") return openPray(G.PrayerPlace.near(here));
    const water = at || W().check();
    if (!water.ok) {
      S().sim.prayer.cancelFlow();
      return findWater(water);
    }
    openWudu(water.point);
  }

  /** Far from the mosque: draw the footprints and say so kindly ("Pray here" is offered meanwhile). */
  function goToMosque() {
    if (!startable()) F.wayTo = "mosque_wudu";
    showWay();
    G.Say("pray-way", "Let's walk to the mosque. Follow the footprints.");
  }

  /**
   * The ONE prayer path behind every door (the status card, the azan card, the mosque taps and hall,
   * the dock): wudu first (at water only), then the prayer, in the same flow; guided to the taps or the
   * mosque when the hero is far away. Does nothing while a wudu or prayer screen is already open.
   */
  function next() {
    if (screenOpen()) return;
    if (G.ShopVisit.leave()) return waitForScene(); // up from the couch first
    G.Bowling.close(); // a small game ends for a prayer; it can be begun again
    G.Arcade.close();
    if (wuduNeeded()) return startHere();
    if (inCompound()) startHere(prayerSpot());
    else goToMosque();
  }

  /** The "Wudu" action at a tap or a bathroom sink: the same path (only works when the hero is at water). */
  function wudu() {
    if (screenOpen()) return;
    if (!wuduNeeded()) {
      G.UI.toast("Your wudu is still fresh. Now you can pray.", "good", 3600);
      return;
    }
    startHere();
  }

  /** Is a fard prayer in the way of a rest: due, being prayed, or its azan playing? */
  function restBlocked() {
    return Boolean(S().sim.prayer.due()) || fardFlowRunning() || F.azanLive || screenOpen();
  }

  /** The Pray card was pressed: an owed or running prayer goes straight on; otherwise today's prayers show. */
  function pressPray() {
    if (screenOpen()) return;
    const ps = S().sim.prayer.state();
    if (ps.due || ps.qada.length || (ps.flow && ps.flow.kind !== "sunat")) return next();
    openDayCard();
  }

  /** The day card (nothing owed): today's prayers, with one button for a little extra prayer. */
  function openDayCard() {
    return G.PrayerUI.dayCard({ sim: S().sim, onPray: next });
  }

  /** Continue a flow that was saved mid-way (reload): place the hero and open the step screen. */
  function resume() {
    const flow = flowState();
    if (!flow) return;
    const world = S().world;
    if (flow.phase === "wudu") {
      const taps = W()
        .points()
        .filter((p) => KQ.Sim.Water.usable(p, W().side()));
      const far = (p) => U.dist(p.x, p.z, S().player.pos.x, S().player.pos.z);
      const near = taps.filter((p) => far(p) < TAPS_NEAR_M).sort((a, b) => far(a) - far(b))[0]; // on a porch, say
      const tap = near || taps.find((p) => p.id.indexOf("wudu_tap_") === 0) || taps[0];
      G.Player.place(S().player, tap.x, tap.z, tap.heading, world.heightAt);
      openWudu(tap);
    } else {
      if (!G.PrayerPlaces.atPorch(S().player.pos))
        G.Player.place(S().player, HALL_SPOT.x, HALL_SPOT.z, HALL_SPOT.heading, world.heightAt);
      openPray(G.PrayerPlace.near(heroHere()));
    }
    G.UI.toast(
      "Let's finish your " +
        G.PrayerText.flowLabel(flow.name, flow.kind) +
        (flow.kind === "sunat" ? "." : " prayer."),
      "good",
    );
  }

  /** After loading a save with a prayer already due: show its card quietly (no second azan). */
  function restoreDue() {
    const due = S().sim.prayer.due();
    if (due) dropIdleSunat(); // a saved sunat never hides the owed fard's card on reload
    if (!due || flowState()) return;
    F.name = due;
    F.t = 0;
    F.cueIdx = -1;
    F.expanded = true;
    F.pending = true;
  }

  /** Root classes for the CSS: `kq-azan-bar` (the pill is up) and `kq-azan-full` (the whole card is up). */
  function syncBarClass() {
    const shown = Boolean(F.card && !F.card.el.hidden);
    const bar = shown && F.card.el.classList.contains("is-bar");
    S().root.classList.toggle("kq-azan-bar", bar);
    const wasFull = S().root.classList.contains("kq-azan-full");
    S().root.classList.toggle("kq-azan-full", shown && !bar);
    if (wasFull && !(shown && !bar)) G.UI.releaseToasts();
  }

  /**
   * After a resize or rotation: switch the open card between side panel and bottom sheet (a minimised
   * card stays minimised: the same card is kept, not rebuilt), then re-frame the shot.
   */
  function refit() {
    G.RitualUI.refit();
    if (F.wui || F.pui) frameAgain();
  }

  /** Re-apply the shot after a resize or rotation that kept the same panel layout. */
  function frameAgain() {
    shot();
  }

  /**
   * A sunat prayer is optional: if the hero starts one and then wanders far from the mosque with no
   * screen open, quietly let it go (their wudu stays clean) so the clock does not stay slowed.
   */
  function dropStraySunat(dt) {
    const flow = flowState();
    if (!flow || flow.kind !== "sunat" || screenOpen() || G.UI.modalOpen()) {
      F.strayT = 0;
      return;
    }
    F.strayT += dt;
    if (F.strayT < 1) return;
    F.strayT = 0;
    const hero = S().player.pos;
    const hall = S().world.pois.mosque_hall.pos;
    if (U.dist(hero.x, hero.z, hall.x, hall.z) <= STRAY_M) return;
    S().sim.prayer.cancelFlow();
    clearGuide();
    S().hudDirty = true;
  }

  /**
   * Per-frame tick: advance the azan captions, hide a finished bar, show a queued card and refresh
   * the guidance trail.
   */
  function update(dt) {
    W().update(dt);
    G.PrayerMat.update(dt);
    syncBarClass();
    if (F.azanLive) advanceCaptions(dt);
    else if (
      F.card &&
      !F.card.el.hidden &&
      F.card.el.classList.contains("is-bar") &&
      S().t >= F.hideAt
    )
      hideCard();
    maybeShowCard();
    afterScene();
    dropStraySunat(dt);
    if (!F.guide) return;
    F.guideT += dt;
    if (F.guideT > 1) {
      F.guideT = 0;
      if (destination()) computeGuide();
      else clearGuide();
    }
  }

  /** Clear all azan and guidance state when the sim's prayer tracker is rebuilt (clock jump or reload). */
  function reset() {
    hideCard();
    F.pending = false;
    F.azanLive = false;
    F.later = false;
    clearGuide();
  }

  G.PrayerFlow = {
    onEvents,
    azanLive: () => F.azanLive,
    update,
    next,
    pressPray,
    restBlocked,
    inCompound,
    openDayCard,
    showWay,
    lead,
    unlead,
    collapse,
    resume,
    refit,
    restoreDue,
    reset,
    state: F,
    screenOpen,
    /** Key 1 presses Next on the open wudu / prayer card (the other number keys have no tile any more). */
    pickTile(i) {
      const ui = F.pui || F.wui;
      if (!ui || i !== 0 || !ui.ctl.nextBtn) return false;
      if (ui.ctl.minimised) return ui.ctl.restore(), true; // key 1 brings a tucked-away card back first
      ui.ctl.nextBtn.click();
      return true;
    },
    startHere,
    wudu,
    wuduNeeded,
    destination,
    isVoluntary,
    dueNow: () => Boolean(S().sim.prayer.due()),
  };
})((window.KQ = window.KQ || {}));
