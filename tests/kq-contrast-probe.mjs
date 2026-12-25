// In-page probe for tests/kampung-quest-signs.spec.mjs (PLAY-038): which words of the open menu are hard to read (less
// than 4.5:1 against what lies behind them, 3:1 for big letters) and which buttons are smaller than 48 px. Sent to the
// page as text, so the helpers use only each other and the DOM.

/** "rgb(…)", "rgba(…)" or "color(srgb …)" -> [r, g, b, a], colours 0..255. */
function rgba(text) {
  const n = text.match(/[\d.]+/g).map(Number);
  const k = text.startsWith("color(") ? 255 : 1;
  return [n[0] * k, n[1] * k, n[2] * k, n[3] === undefined ? 1 : n[3]];
}

const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3]));

/** What lies behind the text of an element: its own and its parents' colours, down to the first solid one. */
function groundOf(n) {
  const layers = [];
  for (let p = n; p && p.nodeType === 1; p = p.parentElement) {
    const s = getComputedStyle(p);
    const picture = s.backgroundImage.match(/rgba?\([^)]*\)/);
    const c = rgba(s.backgroundColor);
    if (picture && c[3] < 1) layers.push(rgba(picture[0]));
    if (c[3] > 0) layers.push(c);
    if (layers.length && layers[layers.length - 1][3] >= 1) break;
  }
  return layers.reverse().reduce((under, top) => over(top, under), [0, 0, 0]);
}

/** Relative luminance (WCAG 2). */
function light(c) {
  const f = (v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
}

/** Does this element show words of its own? */
const hasWords = (n) =>
  [...n.childNodes].some((k) => k.nodeType === 3 && k.textContent.trim()) &&
  n.getClientRects().length > 0 &&
  getComputedStyle(n).visibility !== "hidden" &&
  !n.closest(".kq-sr, svg, :disabled, [aria-hidden='true'].kq-stamp");

/** One element's words: a text when they are too faint, else null. */
function faint(n) {
  const s = getComputedStyle(n);
  const size = parseFloat(s.fontSize);
  // words for screen readers only, and emoji, which bring their own colours
  if (size < 2 || s.clipPath !== "none" || !/[\p{L}\d]/u.test(n.textContent)) return null;
  const ground = groundOf(n);
  const [a, b] = [light(over(rgba(s.color), ground)), light(ground)];
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const need = size >= 24 || (size >= 18.6 && Number(s.fontWeight) >= 700) ? 3 : 4.5;
  return ratio < need ? `${ratio.toFixed(1)}:1 "${n.textContent.trim().slice(0, 30)}"` : null;
}

/** A button that is too small for a finger, else null. */
function small(n) {
  const r = n.getBoundingClientRect();
  if (!r.width || getComputedStyle(n).visibility === "hidden") return null;
  const ok = r.width >= 47.5 && r.height >= 47.5;
  return ok
    ? null
    : `${Math.round(r.width)} x ${Math.round(r.height)} px "${(n.ariaLabel || n.textContent).slice(0, 30)}"`;
}

/** Everything of the open sheet (or the start screen) that is faint or small. */
function look() {
  const box =
    document.querySelector(".kq-sheet-box") ||
    document.querySelector("#kqTitle:not([hidden]) .kq-title-card");
  if (!box) return ["no sheet is open"];
  const words = [...box.querySelectorAll("*")].filter(hasWords).map(faint);
  const buttons = [...box.querySelectorAll("button")].map(small);
  return [...new Set([...words, ...buttons].filter(Boolean))];
}

/** The script to evaluate in the page. */
export const readable = `(() => {
  const over = ${over};
  const hasWords = ${hasWords};
  ${rgba}
  ${groundOf}
  ${light}
  ${faint}
  ${small}
  return (${look})();
})()`;
