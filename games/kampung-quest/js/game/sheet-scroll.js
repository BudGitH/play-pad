/* ============================================================================
 * FILE: sheet-scroll.js
 * PURPOSE: Shows that a sheet goes on below (G.SheetScroll): any scrolling part of an open sheet that has more under its
 *          lower edge carries the class `kq-can-down`, which draws a soft fade with a small chevron (hud-ui.css).
 * BUSINESS CONTEXT: PLAY-034 ("some menus are just compressed and I cannot see and cannot scroll through"). Phones and
 *   tablets hide their scrollbars, so a cut-off list looked like the end of the list.
 * DEPENDENCIES: none. ui-core.js calls watch(box) when it opens a sheet and the returned function when it closes.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  /** Less than this left to scroll counts as the end (px). */
  const SLACK = 6;

  /** Does this element scroll up and down? */
  const scrolls = (el) => /auto|scroll/.test(getComputedStyle(el).overflowY);

  /** Mark one element: is there more below? */
  function mark(el) {
    const more = el.scrollHeight - el.clientHeight - el.scrollTop > SLACK;
    el.classList.toggle("kq-can-down", more && scrolls(el));
  }

  /** Mark every part of the sheet that is taller inside than outside (and clear the ones that no longer are). */
  function markAll(box) {
    [box]
      .concat(Array.from(box.querySelectorAll("div, ul, aside, section")))
      .forEach(function (el) {
        if (el.classList.contains("kq-can-down") || el.scrollHeight > el.clientHeight + SLACK)
          mark(el);
      });
  }

  /** Keep the marks right while the sheet is open. Returns the function that stops it. */
  function watch(box) {
    let queued = 0;
    const soon = function () {
      if (queued) return;
      queued = requestAnimationFrame(function () {
        queued = 0;
        markAll(box);
      });
    };
    const onScroll = (e) => e.target.nodeType === 1 && mark(e.target);
    box.addEventListener("scroll", onScroll, { capture: true, passive: true });
    const content = new MutationObserver(soon);
    content.observe(box, { childList: true, subtree: true });
    const size = window.ResizeObserver ? new ResizeObserver(soon) : null;
    if (size) size.observe(box);
    soon();
    return function () {
      content.disconnect();
      if (size) size.disconnect();
      if (queued) cancelAnimationFrame(queued);
    };
  }

  G.SheetScroll = { watch };
})((window.KQ = window.KQ || {}));
