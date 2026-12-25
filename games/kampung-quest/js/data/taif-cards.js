/* Kampung Quest — the words of the cards in Ta'if (KQ.TAIF_CARDS), PLAY-036: the palace museum's showcases, the view
   through the telescopes and the miqat stop. Only plain, sure facts; no sacred text. */
(function (KQ) {
  "use strict";
  const card = (title, ...words) => ({ title, words });
  KQ.TAIF_CARDS = Object.freeze({
    coffee: card(
      "The coffee corner",
      "Guests are welcomed with coffee, poured from a tall pot into tiny cups.",
      "It is polite to take the cup with your right hand.",
    ),
    dress: card(
      "A festive dress",
      "Bright stitching on a dark dress, made by hand, stitch after stitch.",
      "Can you count the colours?",
    ),
    loom: card(
      "The weaving loom",
      "Threads go up and down, and the weaver passes one more thread between them.",
      "Row by row, a piece of cloth grows.",
    ),
    saddle: card(
      "A camel saddle",
      "A wooden seat with soft cushions, tied on a camel's back.",
      "Riders travelled slowly, and rested together on the way.",
    ),
    house: card(
      "Shubra palace",
      "Shubra palace has four floors and about 150 rooms.",
      "Today it is a museum, so that everyone can come in and look.",
    ),
    telescope: card(
      "Through the telescope",
      "Far below, the mountain road winds down towards Makkah, and the hills go on and on.",
      "Ta'if is about 1,879 metres above the sea.",
    ),
    miqat: card(
      "A miqat",
      "Qarn al-Manazil, near Ta'if, is a miqat.",
      "Here pilgrims put on ihram and make their intention before they go on to Makkah.",
    ),
    miqatsign: card(
      "Ready for the journey",
      "A miqat is a place where pilgrims put on ihram and make their intention.",
      "They go on to Makkah with quiet, thankful hearts.",
    ),
  });
})((window.KQ = window.KQ || {}));
