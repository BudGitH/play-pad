/* ============================================================================
 * FILE: mission-party.js
 * PURPOSE: The moment a mission is done (G.Party): the hero turns to the camera and cheers, a big "Mission complete!"
 *          with three stars that land one by one, confetti, coins that count up and fly to the purse, the new sticker,
 *          and the giver's thanks. Also the small number that pops up at every checkpoint.
 * BUSINESS CONTEXT: PLAY-035, the owner: completing a mission "is very boring, it just shows something that pops up at
 *   the top". It is a sheet like the others (Escape, focus, screen reader), so nothing runs into the hero meanwhile.
 * RULES: every word through textContent; with reduced motion no star, coin or confetti flies (the camera still comes round); it fits a phone held either way without
 *   scrolling (party.css) and leaves the hero in view.
 * DEPENDENCIES: ui-core.js (openSheet, btn), camera.js (shot), player.js (lockFor), audio.js, pictures.js, settings.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  const COLORS = ["#ffc933", "#f0554a", "#3f8cf0", "#4bb36a", "#e8789a", "#ffffff"];
  const BITS = 90;
  const CONFETTI_MS = 3200;
  /** When each part comes in (ms): the first star, the gap between stars, the coins, the sticker. */
  const T = { star: 500, gap: 380, coins: 1750, sticker: 2300 };
  /** How long the hero cheers (s). */
  const CHEER = 3.4;
  /** How far the camera stands from the hero on foot (m). */
  const DIST = 2.4;
  const P = { wait: null, open: null, timers: [], raf: 0, pop: null, shown: 0 };

  /** Later, unless the party is closed before. */
  const later = (ms, fn) => P.timers.push(setTimeout(fn, G.Settings.reduced() ? 0 : ms));

  /* ------------------------------ the small pop ------------------------------ */

  /** A short text that pops up over the middle of the view and is gone in a second ("3 / 7"). */
  function pop(text) {
    if (P.pop) P.pop.remove();
    const el = U.el("div", { cls: "kq-pop", "aria-hidden": "true", text });
    P.pop = el;
    S().root.insertBefore(el, S().hudHost);
    setTimeout(() => el.remove(), 1000);
  }

  /* ------------------------------ pieces ------------------------------ */

  /** The picture of a new sticker: a scalloped badge with a star (24 x 24). */
  const ROSETTE =
    '<g fill="#f2617a"><circle cx="12.0" cy="4.4" r="3"/><circle cx="16.5" cy="5.9" r="3"/><circle cx="19.2" cy="9.7" r="3"/><circle cx="19.2" cy="14.3" r="3"/><circle cx="16.5" cy="18.1" r="3"/><circle cx="12.0" cy="19.6" r="3"/><circle cx="7.5" cy="18.1" r="3"/><circle cx="4.8" cy="14.3" r="3"/><circle cx="4.8" cy="9.7" r="3"/><circle cx="7.5" cy="5.9" r="3"/></g><circle cx="12" cy="12" r="7.4" fill="#fff4dc"/><path d="M12.0 6.6L13.4 10.1L17.1 10.3L14.3 12.7L15.2 16.4L12.0 14.4L8.8 16.4L9.7 12.7L6.9 10.3L10.6 10.1z" fill="#f7a81b"/>'; // prettier-ignore

  /** The name of a sticker by its id. */
  const stickerName = (id) => (KQ.Sim.STICKERS.find((s) => s.id === id) || {}).name || "";

  /** Three stars, empty at first; the earned ones land one after the other. */
  function starRow(n) {
    const row = U.el("div", {
      cls: "kq-party-stars",
      role: "img",
      "aria-label": n + " of 3 stars",
    });
    for (let i = 0; i < 3; i += 1) {
      const star = U.el("span", { cls: "kq-party-star", "aria-hidden": "true", text: "★" });
      row.appendChild(star);
      if (i >= n) continue;
      later(T.star + i * T.gap, () => {
        star.classList.add("is-on");
        G.Audio.play("gate" + (3 + i * 2));
      });
    }
    return row;
  }

  /** Minutes and seconds with a tenth: "0:41.3". */
  const clock = (s) => Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60).toFixed(1);

  /** The line about the time: a record, the time and the best one, or who won the race. */
  function timeLine(run) {
    if (!run.secs) return null;
    const won = G.MissionCourse.wonRace();
    const race = won === null ? "" : won ? "You were first! " : "Good race! ";
    const best = run.record ? "New best time!" : run.best ? "Best " + clock(Math.min(run.best, run.secs)) : ""; // prettier-ignore
    const text = race + "Time " + clock(run.secs) + (best ? " · " + best : "");
    return U.el("p", { cls: "kq-party-time" + (run.record ? " is-record" : ""), text });
  }

  /** The coins: a number that counts up. */
  function coinBadge(coins) {
    const num = U.el("b", { text: "+0" });
    const el = U.el("span", { cls: "kq-party-prize" }, G.Pictures.icon("coin"), num);
    later(T.coins, () => {
      G.Audio.play("coin");
      countUp(num, coins);
      flyCoins(el);
    });
    return el;
  }

  /** Count a number up in about half a second. */
  function countUp(node, to) {
    if (G.Settings.reduced()) return void (node.textContent = "+" + to);
    let n = 0;
    const tick = () => {
      n += Math.max(1, Math.ceil(to / 12));
      node.textContent = "+" + Math.min(to, n);
      if (n < to) P.timers.push(setTimeout(tick, 45));
    };
    tick();
  }

  /** The new sticker, turning over as it lands. */
  function stickerBadge(id) {
    const el = U.el(
      "span",
      { cls: "kq-party-prize kq-party-sticker" },
      U.svgFrom(ROSETTE, "kq-party-rosette"),
      U.el("b", { text: stickerName(id) }),
    );
    later(T.sticker, () => {
      el.classList.add("is-on");
      G.Audio.play("ding");
    });
    return el;
  }

  /** A few coins fly from the badge to the purse at the top. */
  function flyCoins(from) {
    const purse = document.getElementById("kqCoins");
    if (!purse || !P.open || G.Settings.reduced()) return;
    const a = from.getBoundingClientRect();
    const b = purse.getBoundingClientRect();
    const layer = P.open.layer;
    for (let i = 0; i < 6; i += 1) {
      const c = U.el("i", { cls: "kq-party-coin", "aria-hidden": "true" });
      c.style.left = a.left + 14 + "px";
      c.style.top = a.top + 10 + "px";
      c.style.setProperty("--dx", b.left + b.width / 2 - a.left - 14 + "px");
      c.style.setProperty("--dy", b.top + b.height / 2 - a.top - 10 + "px");
      c.style.animationDelay = i * 70 + "ms";
      layer.appendChild(c);
    }
  }

  /* ------------------------------ confetti ------------------------------ */

  /** One bit of paper somewhere over the top edge. */
  const bit = (w) => ({
    x: Math.random() * w,
    y: -20 - Math.random() * 160,
    vx: (Math.random() - 0.5) * 60,
    vy: 150 + Math.random() * 170,
    a: Math.random() * 6,
    s: 5 + Math.random() * 6,
    c: COLORS[Math.floor(Math.random() * COLORS.length)],
  });

  /** Paper rain on a canvas behind the words, for about three seconds. */
  function confetti(layer) {
    if (G.Settings.reduced()) return;
    const cv = U.el("canvas", { cls: "kq-party-paper", "aria-hidden": "true" });
    layer.appendChild(cv);
    const [w, h] = [(cv.width = layer.clientWidth), (cv.height = layer.clientHeight)];
    const ctx = cv.getContext("2d");
    const bits = Array.from({ length: BITS }, () => bit(w));
    const t0 = performance.now();
    let last = t0;
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      bits.forEach((b) => drawBit(ctx, b, dt));
      if (now - t0 < CONFETTI_MS && P.open) P.raf = requestAnimationFrame(frame);
      else cv.remove();
    };
    P.raf = requestAnimationFrame(frame);
  }

  /** Move one bit of paper and draw it, turning. */
  function drawBit(ctx, b, dt) {
    b.x += (b.vx + Math.sin(b.a) * 40) * dt;
    b.y += b.vy * dt;
    b.a += dt * 5;
    ctx.fillStyle = b.c;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.a);
    ctx.fillRect(
      -b.s / 2,
      (-b.s / 2) * Math.cos(b.a),
      b.s,
      b.s * 0.6 * Math.abs(Math.cos(b.a)) + 1,
    );
    ctx.restore();
  }

  /* ------------------------------ the show ------------------------------ */

  /** Is somebody standing between the hero and a camera that looks at the hero from the way `heading` points? */
  function crowded(H, heading) {
    const [dx, dz] = [Math.sin(heading), Math.cos(heading)];
    return S().npcs.agents.some(function (A) {
      if (A.hidden) return false;
      const along = (A.x - H.pos.x) * dx + (A.z - H.pos.z) * dz;
      const off = Math.abs((A.x - H.pos.x) * dz - (A.z - H.pos.z) * dx);
      return along > 0 && along < DIST + 0.6 && off < 0.9;
    });
  }

  /** Turn the hero the least it takes to have a clear view of the face (a giver one just spoke to stands in front). */
  function turnToView(H) {
    const by = [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, 3.1].find((a) => !crowded(H, H.heading + a));
    H.heading += by || 0;
    G.Player.sync(H);
  }

  /** The hero turns to the camera and cheers (on a ride the camera only comes round to the front). */
  function pose() {
    const H = S().player;
    const onFoot = !G.Vehicles.mounted() && !G.Mounts.riding();
    if (onFoot) turnToView(H);
    const wide = S().size.w > S().size.h;
    G.Camera.shot({
      target: H.pos,
      yaw: H.heading + Math.PI,
      pitch: 0.16,
      dist: onFoot ? DIST : 6.4,
      lift: onFoot ? 0.62 : 1,
      rate: 3,
      follow: !onFoot,
      seek: (by) => onFoot && !H.locked && (H.heading += by),
    });
    G.Camera.setShift(wide ? 0 : S().size.h * 0.06, wide ? S().size.w * 0.2 : 0);
    if (onFoot) G.Player.lockFor(H, CHEER, G.Settings.reduced() ? "wave" : "clap");
  }

  /** The buttons: play it again (the missions on the move), and on with the day. */
  function buttons(res, close) {
    const row = U.el("div", { cls: "kq-party-acts" });
    const again = () => (close(), G.MissionFlow.accept(res.mission));
    if (res.mission.again) row.appendChild(G.UI.btn("Again!", { icon: "arrow", onClick: again }));
    row.appendChild(G.UI.btn("Yay!", { cls: "primary", icon: "check", onClick: close }));
    return row;
  }

  /** What the giver says, with their name (not when it was just said in a talk). */
  function thanks(res, lines) {
    if (!lines || !lines.length) return null;
    return U.el(
      "p",
      { cls: "kq-party-thanks" },
      U.el("b", { text: G.Names.npc(res.mission.giver) + ": " }),
      U.el("span", { text: lines.join(" ") }),
    );
  }

  /** Build the sheet's content. */
  function build(res, lines, close) {
    const prizes = U.el("div", { cls: "kq-party-prizes" }, coinBadge(res.reward.coins));
    res.reward.stickers.slice(0, 2).forEach((id) => prizes.appendChild(stickerBadge(id)));
    const parts = [
      U.el("p", { cls: "kq-party-over", text: "Mission complete!" }),
      U.el("h2", { cls: "kq-party-title", text: res.mission.title }),
      starRow(res.run.stars),
      timeLine(res.run),
      prizes,
      thanks(res, lines),
      buttons(res, close),
    ];
    return U.el("div", { cls: "kq-party" }, parts.filter(Boolean));
  }

  /** Open the party for a completed mission; `lines` = the giver's thanks to show (or null). */
  function open(res, lines) {
    P.timers = [];
    P.shown += 1;
    const layer = U.el("div", { cls: "kq-party-layer", "aria-hidden": "true" });
    P.open = { id: res.mission.id, layer };
    S().root.appendChild(layer);
    S().root.classList.add("kq-partying");
    const close = () => handle.close("choice");
    const handle = G.UI.openSheet({
      el: build(res, lines, close),
      label: "Mission complete: " + res.mission.title,
      variant: "party",
      scrim: false,
      onClose: end,
      focus: ".kq-party-acts .primary",
    });
    P.open.handle = handle;
    G.Audio.play("fanfare");
    confetti(layer);
    pose();
  }

  /** The party is over: the camera goes back and what still moves stops. */
  function end() {
    P.timers.forEach(clearTimeout);
    cancelAnimationFrame(P.raf);
    if (P.open) P.open.layer.remove();
    S().root.classList.remove("kq-partying");
    P.open = null;
    G.Camera.clearShot();
    G.Camera.setShift(0, 0);
    S().hudDirty = true;
  }

  /** Celebrate now, or as soon as the talk (or any other sheet) that is open has closed. */
  function start(res, lines) {
    P.wait = { res, lines, t: 0 };
  }

  /** Per frame: a party that waits begins when nothing else is on the screen. */
  function update(dt) {
    if (!P.wait) return;
    P.wait.t += dt;
    if (P.wait.t < 0.35 || G.UI.modalOpen() || G.PrayerFlow.screenOpen()) return;
    const w = P.wait;
    P.wait = null;
    open(w.res, w.lines);
  }

  G.Party = {
    pop,
    start,
    update,
    debug: () => ({ waiting: Boolean(P.wait), open: P.open ? P.open.id : null, shown: P.shown }),
  };
})((window.KQ = window.KQ || {}));
