// Drives the visits of Kampung Quest (PLAY-033: a shop's experience, the doctor) for the browser specs: boots one page a
// region, walks a visit card by card the way a child does (tap a picture, tap the big button), and notes what the
// scene does at each card. Not a spec.
import { expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";

/** Open one region and start playing. `errors` collects what the console says. */
export async function bootVisits(browser, query, errors, size = { width: 1000, height: 640 }) {
  const page = await browser.newPage({ viewport: size });
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await page.goto(GAME + query);
  await expect
    .poll(() => page.evaluate(() => window.__kq?.loaded), { timeout: 120_000 })
    .toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => page.evaluate(() => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await page.evaluate(installDriver);
  await page.evaluate(installPlay);
  await page.evaluate(installDoor);
  return page;
}

/** Begin the visit of a shop at a time of day; false when it does not start. The props are loaded once this returns. */
export async function begin(page, id, minute = 660) {
  const ok = await page.evaluate(([i, m]) => window.visits.begin(i, m), [id, minute]);
  if (ok) await page.waitForFunction(() => window.KQ.EnvData.try, null, { timeout: 30_000 });
  return ok;
}

/** Page side: window.visits, part 1: where the visit is, time passing, doing what a card asks for. */
function installDriver() {
  const k = window.__kq;
  const G = window.KQ.Game;
  const next = () => document.querySelector(".kq-step-next");
  const choices = () => [...document.querySelectorAll(".kq-choice")];
  const now = () => G.ShopVisit.debug();
  const turn = () => next().click();

  /** Time passes until the hero is at the place of the card (at most 12 s). */
  function settle() {
    for (let i = 0; i < 48 && now() && !now().ready; i += 1) k.step(250, true);
    k.step(600, true);
  }

  /** Do what the card asks for without turning the page: option number `n`, the right answer, or all the taps. */
  function work(n) {
    const kind = now().card;
    if (kind === "pick") choices()[n % choices().length].click();
    if (kind === "quiz") choices().find((b) => (b.click(), !next().disabled));
    for (let i = 0; kind === "tap" && i < 9 && !/Next/.test(next().textContent); i += 1) {
      turn();
      k.step(150, true);
    }
    k.step(700, true);
  }

  /** Do `count` cards and turn the page after each. */
  function cards(count, n) {
    for (let i = 0; i < count; i += 1) {
      settle();
      work(n);
      turn();
    }
    settle();
  }

  window.visits = { now, settle, work, turn, cards };
}

/** Page side: window.visits, part 2: begin, play to the end with a note for every card, leave. */
function installPlay() {
  const { visits } = window;
  const G = window.KQ.Game;
  const text = (sel) => document.querySelector(sel).textContent;

  /** What is true at the card that is on: where the hero is, what is in the hands, how far they are from it. */
  function note() {
    const d = visits.now();
    const P = G.S.player;
    // where the hero belongs: on one of the seats when the place has any, else on the spot itself
    const goals = d.spot.seats || [d.spot];
    const off = Math.min(...goals.map((g) => Math.hypot(P.pos.x - g.x, P.pos.z - g.z)));
    const { model, hold, short } = d.show;
    return {
      ...{
        kind: d.card,
        where: d.where,
        ready: d.ready,
        pose: P.forcedPose,
        off,
        model,
        hold,
        short,
      },
      ...{ title: text(".kq-step-title"), words: text(".kq-step-how") },
    };
  }

  /** Play the visit that is on to its end card. `jump` skips the looking round. Returns one note a card. */
  function play(n, jump) {
    const cards = [];
    visits.settle();
    if (jump) document.querySelector(".kq-step-extra").click();
    for (let i = 0; i < 30; i += 1) {
      visits.settle();
      visits.work(n);
      cards.push(note());
      if (visits.now().card === "end") break;
      visits.turn();
    }
    return cards;
  }

  Object.assign(visits, { note, play });
}

/** Page side: window.visits, part 3: which there are, begin one, leave one. */
function installDoor() {
  const k = window.__kq;
  const { KQ, visits } = window;
  const G = KQ.Game;
  Object.assign(visits, {
    ids: () => KQ.ShopSpots.list(KQ.region).map((s) => s.id),
    /** Stand in the shop at a time of day and begin. */
    begin(id, minute) {
      const rec = KQ.ShopSpots.get(id);
      k.setMinute(minute);
      k.place(rec.at.x, rec.at.z, 0, true);
      k.step(600, true);
      G.UI.clearToasts(); // what the jump in time had to say
      return G.ShopVisit.start("look_" + id);
    },
    /** The big button of the end card, or "Not now" (`how` = "stop"). */
    leave(how) {
      document.querySelector(how === "stop" ? ".kq-notnow" : ".kq-step-next").click();
      k.step(1600, true);
      return { open: G.ShopVisit.open(), locked: G.S.player.locked, busy: G.HomeSeq.busy() };
    },
  });
}
