// Kampung Quest specs: assert on a message pill without racing its real-time timer.
//
// A pill expires 1.5-5.6 s of REAL time after it appears (js/game/ui-core.js showMs), but a rendered
// `__kq.step()` ends with a software-GL frame, and on a 2-core runner the next `page.evaluate` can wait
// longer than that for the GPU. Looking for the pill after the step then finds nothing, although the player
// would have seen it. So a recorder notes each pill as it is put on screen, and the spec asks the record.
//
// RECURRENCE(PLAY-028, count=2): the first fix was made spec by spec, so the next spec raced the timer again.
// Systemic fix: this recorder is the one way to assert a timed pill. Codebase scan:
// grep -nE "kqToasts|\.toast" tests/kampung-quest-*.spec.mjs; still open: haramain-world (welcome line after goTo).
import { expect } from "@playwright/test";

/** Less than the game's own shortest pill (MIN_SHOW_MS 1500), more than one that flashes past unread. */
const READABLE_MS = 1000;

/** Browser-side: note every pill added to the lane: its text, whether it was really shown, and how long. */
function installRecorder() {
  window.__pillWatch?.disconnect();
  window.__pills = [];
  const lane = document.getElementById("kqToasts");
  const onChange = (records) => {
    const now = performance.now();
    for (const r of records) {
      for (const node of r.addedNodes) {
        const box = node.getBoundingClientRect();
        const shown =
          node.checkVisibility({ visibilityProperty: true }) && box.width > 0 && box.height > 0;
        window.__pills.push({ node, text: node.textContent, shown, at: now, gone: null });
      }
      for (const node of r.removedNodes) {
        const pill = window.__pills.find((p) => p.node === node);
        if (pill) pill.gone = now;
      }
    }
  };
  window.__pillWatch = new MutationObserver(onChange);
  window.__pillWatch.observe(lane, { childList: true });
}

/** Empty the lane and wait until it is: the game ignores a message that repeats the pill still showing. */
export async function clearPills(page) {
  await page.evaluate(() => window.KQ.Game.UI.clearToasts());
  const left = () => page.evaluate(() => document.getElementById("kqToasts").childElementCount);
  await expect.poll(left, { message: "the old pill has left the lane" }).toBe(0);
}

/** Start a fresh record; call it just BEFORE the action that should raise the pill. */
export const recordPills = (page) => page.evaluate(installRecorder);

/** Since recordPills: a pill with this text was visible on screen, and stayed long enough to read. */
export async function expectPillShown(page, text) {
  const seen = () =>
    page.evaluate(
      (ms) =>
        window.__pills
          .filter((p) => p.shown && (p.gone ?? performance.now()) - p.at >= ms)
          .map((p) => p.text)
          .join(" | "),
      READABLE_MS,
    );
  const want =
    typeof text === "string" ? expect.stringContaining(text) : expect.stringMatching(text);
  await expect.poll(seen, { message: "the pill was shown long enough to read" }).toEqual(want);
}
