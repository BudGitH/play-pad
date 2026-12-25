// In-page audit of the open sheet (or the title card) for tests/kampung-quest-menus.spec.mjs (PLAY-034). The helpers are
// sent to the page as text (`auditSheet` is the script to evaluate), so they use only each other and the DOM.

const TINY = 130; // a part that scrolls must show at least this much (px)

/** A short name for an element in a report. */
const nameOf = (n) => `${String(n.className).split(" ")[0]} "${n.textContent.trim().slice(0, 24)}"`;

/** Parts that scroll through a slit, and parts that cut their content off (one-line phone texts open with a tap). */
function partFault(n) {
  if (n.scrollHeight <= n.clientHeight + 4 || n.clientHeight < 3) return null;
  const { overflowY, textOverflow } = getComputedStyle(n);
  if (/auto|scroll/.test(overflowY) && n.clientHeight < TINY)
    return `scrolls in ${n.clientHeight} px: ${nameOf(n)}`;
  const cut = /hidden|clip/.test(overflowY) && textOverflow !== "ellipsis";
  return cut ? `cut off: ${nameOf(n)}` : null;
}

/** The part of an element that is really on screen, inside every scrolling or clipping parent. */
function visiblePart(n) {
  const r = n.getBoundingClientRect();
  const v = { t: Math.max(0, r.top), l: Math.max(0, r.left) };
  v.b = Math.min(window.innerHeight, r.bottom);
  v.r = Math.min(window.innerWidth, r.right);
  for (let p = n.parentElement; p && p !== document.body; p = p.parentElement) {
    const s = getComputedStyle(p);
    if (s.overflowY === "visible" && s.overflowX === "visible") continue;
    const q = p.getBoundingClientRect();
    v.t = Math.max(v.t, q.top);
    v.l = Math.max(v.l, q.left);
    v.b = Math.min(v.b, q.bottom);
    v.r = Math.min(v.r, q.right);
  }
  return { v, share: Math.min((v.b - v.t) / r.height, (v.r - v.l) / r.width) };
}

/** Scrolled to, is it in view, and is it on top where a finger lands? */
function leafFault(n) {
  const r = n.getBoundingClientRect();
  if (r.width < 3 || r.height < 3 || r.height > window.innerHeight * 0.8) return null;
  n.scrollIntoView({ block: "center", inline: "center" });
  const { v, share } = visiblePart(n);
  if (share < 0.8) return `cannot be reached: ${nameOf(n)}`;
  const top = document.elementFromPoint((v.l + v.r) / 2, (v.t + v.b) / 2);
  const covered = n.matches("button") && top && !n.contains(top) && !top.contains(n);
  return covered ? `covered by ${nameOf(top)}: ${nameOf(n)}` : null;
}

/** A heading pressed into a pillar of letters. */
const squeezed = (n) =>
  n.matches("h2") && n.clientHeight > 3.5 * parseFloat(getComputedStyle(n).fontSize)
    ? `squeezed: ${nameOf(n)}`
    : null;

/** What is wrong with the open sheet, as a list of texts; empty when a player can see and reach all of it. */
function audit() {
  const box =
    document.querySelector(".kq-sheet-box") ||
    document.querySelector("#kqTitle:not([hidden]) .kq-title-card");
  if (!box) return ["no sheet is open"];
  const b = box.getBoundingClientRect();
  const off = b.top < -1 || b.left < -1 || b.bottom > window.innerHeight + 1 || b.right > window.innerWidth + 1; // prettier-ignore
  const all = [box, ...box.querySelectorAll("*")].filter(
    (n) => n.getClientRects().length && !n.closest("svg") && !n.closest(".kq-sr"),
  );
  const leaves = all.filter((n) => n.matches("button, a, input, [tabindex], p, b, h2, h3, li"));
  const out = [
    off ? "off the screen" : null,
    ...all.map(partFault),
    ...all.map(squeezed),
    ...leaves.map(leafFault),
  ];
  return [...new Set(out.filter(Boolean))].slice(0, 6);
}

/** The script to evaluate in the page. */
export const auditSheet = `(() => {
  const TINY = ${TINY};
  const nameOf = ${nameOf};
  const squeezed = ${squeezed};
  ${partFault}
  ${visiblePart}
  ${leafFault}
  return (${audit})();
})()`;
