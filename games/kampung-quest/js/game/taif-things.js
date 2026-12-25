/* ============================================================================
 * FILE: taif-things.js
 * PURPOSE: The things to read and look through in Ta'if (G.TaifThings): a picture card at each showcase of the palace
 *          museum and at the miqat stop, and a look through the telescopes at the viewpoint. Words come from the card
 *          table (KQ.TAIF_CARDS) and reach the page through textContent. Nothing to win or lose, nothing costs coins.
 * BUSINESS CONTEXT: PLAY-036 (things to do in Ta'if).
 * DEPENDENCIES: data/taif-cards.js, ui-menus.js (card), camera.js, mission-flow.js (a "story" step).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const PI = Math.PI;
  const PREFIX = "taif_card_";
  /** The view through a telescope: over the edge, down into the valley. */
  const VIEW = { target: { x: 975, y: -12, z: 19 }, yaw: -PI / 2, pitch: 0.2, dist: 8, lift: 0 };
  const seen = new Set();

  /** The card of an interactable id ("taif_card_coffee"), or null. */
  function cardOf(id) {
    const key = String(id).replace(PREFIX, "");
    return KQ.TAIF_CARDS[key.replace(/\d+$/, "")] || null;
  }

  /** Show the card; after it, the mission hears that it was read. */
  function show(card, done) {
    G.Menus.card({
      title: card.title,
      paragraphs: card.words,
      buttons: [{ label: card.button || "OK", primary: true, icon: "check" }],
      onClose: done, // however it is closed: the button, the cross, Escape or a swipe
    });
  }

  /** Look through the telescope, read what is there, and step back. */
  function look(card, done) {
    G.Camera.shot(Object.assign({ rate: 6, follow: true, open: true }, VIEW));
    show(card, () => {
      G.Camera.clearShot();
      done();
    });
  }

  /** Open the card of an interactable. */
  function open(id) {
    const card = cardOf(id);
    if (!card) return false;
    const key = String(id).replace(PREFIX, "").replace(/\d+$/, "");
    const done = () => {
      seen.add(key);
      G.MissionFlow.notify({ type: "story", target: PREFIX + key });
    };
    if (key === "telescope") look(card, done);
    else show(card, done);
    return true;
  }

  G.TaifThings = { open, seen: () => Array.from(seen) };
})((window.KQ = window.KQ || {}));
