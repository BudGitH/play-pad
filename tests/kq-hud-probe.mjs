// Shared helpers for the Kampung Quest HUD clutter audit (tests/kampung-quest-hud-clutter.spec.mjs and the
// screenshot script): put the game in a named state, then measure every HUD panel on screen.
// Dev-only, no assertions of its own.
/* eslint-disable max-lines-per-function -- in-page measuring code reads best in one piece */

/** Every HUD panel the audit counts (non-nested boxes; a selector that matches nothing is skipped). */
export const PANELS = [
  "#kqAction",
  "#kqStatus",
  "#kqMission",
  ".kq-dock",
  "#kqCoins",
  "#kqMute",
  "#kqDock-pause",
  "#kqMap",
  "#kqNeeds",
  ".kq-keys",
  ".kq-azan-chip",
  "#kqAzan",
  ".kq-min-chip",
  ".kq-toast",
  ".kq-bubble",
  ".kq-life-chip",
  ".kq-sheet-box",
  ".kq-stepper",
  "#kqJoy",
  "#kqJump",
  ".kq-quest",
  ".kq-pill",
];

/** Elements that may sit on the centre band without counting (the player's own controls are at the edges). */
export const VIEWPORTS = {
  "phone-portrait": { width: 390, height: 844 },
  "phone-landscape": { width: 844, height: 390 },
  "ipad-landscape": { width: 1180, height: 820 },
  "ipad-portrait": { width: 820, height: 1180 },
  "desktop-1440": { width: 1440, height: 900 },
  "desktop-1100": { width: 1100, height: 620 },
};

export const STATES = [
  "exploring",
  "azan",
  "dialogue",
  "mission",
  "event",
  "toasts",
  "wardrobe",
  "ritual-min",
  "home",
];

const ev = (page, fn, arg) => page.evaluate(fn, arg);

/** Clear everything a previous state left behind and go back to a quiet 08:00 morning outside. */
export async function reset(page) {
  await ev(page, () => {
    const G = window.KQ.Game;
    if (G.RitualUI.active) G.RitualUI.active.close("probe");
    G.UI.closeSheet("probe");
    G.WorldEvents.stop();
    document.querySelectorAll(".kq-toast,.kq-pill").forEach((n) => n.remove());
    G.UI.clearToasts();
    if (G.Home && G.Home.inside && G.Home.inside()) G.HomeTrip.leave();
  });
  for (let i = 0; i < 40; i += 1) {
    const busy = await ev(page, () => Boolean(window.__kq.home().scene));
    if (!busy) break;
    await ev(page, () => window.__kq.step(300, true));
  }
  await ev(page, () => window.__kq.setMinute(8 * 60));
  await ev(page, () => window.__kq.step(300, true));
}

/** Wait until the cards have popped in: kq-pop overshoots by 8 %, so a card measured half way lies over its neighbour. */
async function settled(page) {
  await page.waitForFunction(
    () =>
      document
        .getAnimations()
        .filter((a) => a.effect.getComputedTiming().iterations === 1) // not the glows, which call more than once
        .every((a) => a.playState !== "running"),
    null,
    { timeout: 10_000 },
  );
}

/** Put the game in one named state (see STATES). Always follow with a short step so the layout settles. */
export async function setState(page, name) {
  await reset(page);
  await ev(
    page,
    (n) => {
      const G = window.KQ.Game;
      const k = window.__kq;
      if (n === "azan") k.forcePrayer("zohor");
      if (n === "dialogue")
        G.Dialogue.open({
          name: "Nenek",
          muslim: true,
          lines: [
            "Assalamualaikum! The azan will call soon. Will you buy some kuih for me before Zohor?",
            "I need five pieces of kuih lapis from the stall by the playground.",
          ],
          choices: [
            { label: "Waalaikumsalam! Yes", primary: true },
            { label: "Later", primary: false },
          ],
        });
      if (n === "mission") {
        G.Hud.refs.mission.classList.add("is-open");
      }
      if (n === "event") k.forceEvent("football");
      if (n === "wardrobe") k.openWardrobe();
      if (n === "home") k.goHome({ instant: true });
      if (n === "ritual-min") {
        k.openRite("umrah");
        if (G.RitualUI.active && G.RitualUI.active.minimise) G.RitualUI.active.minimise();
      }
    },
    name,
  );
  for (let i = 0; i < 4; i += 1) await ev(page, () => window.__kq.step(250, true));
  await ev(
    page,
    (n) => {
      // a mission card that peeked open (a new step) folds back: the audit measures the steady state
      if (n !== "mission") window.KQ.Game.Hud.refs.mission.classList.remove("is-open");
    },
    name,
  );
  await ev(page, () => window.__kq.step(100));
  // messages go in last: a pill lives only a few seconds and the steps above can be slow
  await ev(
    page,
    (n) => {
      const UI = window.KQ.Game.UI;
      if (n === "mission") UI.toast("New mission: Kuih for Nenek", "gold", 6000);
      if (n === "toasts") {
        UI.toast("Nenek is waiting by your block. Walk to her and press Talk.", "hint", 9000);
        UI.toast("Tummy rumbling? Grab some nasi lemak.", "good", 9000);
      }
    },
    name,
  );
  await page.waitForTimeout(450);
  await settled(page);
}

/**
 * Measure the HUD: each visible panel's rectangle, the share of the screen they cover (union),
 * which of them touch the centre band (the middle 40 % of the width x the middle 50 % of the height),
 * and which pairs overlap.
 */
export function measure(page, panels = PANELS) {
  return page.evaluate((sel) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const items = [];
    const seen = new Set();
    sel.forEach((s) =>
      document.querySelectorAll("#kq " + s).forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        let n = el;
        for (; n && n.id !== "kq"; n = n.parentElement) {
          const cs = getComputedStyle(n);
          if (n.hidden || cs.display === "none" || cs.visibility === "hidden") return;
          if (parseFloat(cs.opacity) < 0.05) return;
        }
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) return;
        if (r.right <= 0 || r.bottom <= 0 || r.left >= vw || r.top >= vh) return;
        items.push({
          name: el.id ? "#" + el.id : "." + [...el.classList].slice(0, 2).join("."),
          el,
          x0: Math.max(0, r.left),
          y0: Math.max(0, r.top),
          x1: Math.min(vw, r.right),
          y1: Math.min(vh, r.bottom),
        });
      }),
    );
    // a nested match (a .kq-bubble inside a .kq-sheet-box) counts once, as the outer one
    const flat = items.filter((a) => !items.some((b) => b !== a && b.el.contains(a.el)));
    const CONTROLS = ["#kqAction", "#kqJoy", "#kqJump"];
    const share = (list) => {
      const cell = 4;
      const cols = Math.ceil(vw / cell);
      const grid = new Uint8Array(cols * Math.ceil(vh / cell));
      list.forEach((i) => {
        for (let y = Math.floor(i.y0 / cell); y < Math.ceil(i.y1 / cell); y += 1)
          for (let x = Math.floor(i.x0 / cell); x < Math.ceil(i.x1 / cell); x += 1)
            grid[y * cols + x] = 1;
      });
      let on = 0;
      grid.forEach((v) => (on += v));
      return Math.round((on * cell * cell * 1000) / (vw * vh)) / 10;
    };
    const band = { x0: vw * 0.3, x1: vw * 0.7, y0: vh * 0.25, y1: vh * 0.75 };
    const inter = (a, b) => {
      const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
      const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
      return w > 0 && h > 0 ? w * h : 0;
    };
    const centre = flat.filter((i) => inter(i, band) > 0).map((i) => i.name);
    // the top-edge message pill may pass over the status card on a portrait phone (it is thrown away by a tap)
    const pillOnStatus = (a, b) =>
      vw < 701 &&
      [a.name, b.name].some((n) => n.includes("kq-pill")) &&
      [a.name, b.name].includes("#kqStatus");
    const overlaps = [];
    for (let a = 0; a < flat.length; a += 1)
      for (let b = a + 1; b < flat.length; b += 1)
        if (inter(flat[a], flat[b]) > 24 && !pillOnStatus(flat[a], flat[b]))
          overlaps.push(flat[a].name + " x " + flat[b].name);
    return {
      vw,
      vh,
      covered: share(flat),
      cards: share(flat.filter((i) => !CONTROLS.includes(i.name))),
      centre,
      overlaps,
      modal: Boolean(document.querySelector("#kq .kq-sheet:not(.kq-noscrim)")),
      items: flat.map((i) => ({
        n: i.name,
        r: [i.x0, i.y0, i.x1 - i.x0, i.y1 - i.y0].map(Math.round),
      })),
    };
  }, panels);
}
