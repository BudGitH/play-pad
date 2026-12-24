/* ============================================================================
 * FILE: shop-buy.js
 * PURPOSE: The hero buys at the till of a furnished shop (G.ShopBuy): a small sheet with what this shop sells, a snack
 *          that is eaten, or a keepsake that goes into the bag (one of each).
 * BUSINESS CONTEXT: PLAY-033 ("people viewing, buying"). Collecting keepsakes gives a reason to look into every shop of
 *   the new towns. No fail state: a closed shop says when it opens, a second keepsake of a kind costs nothing.
 * DEPENDENCIES: KQ.Sim.Goods (what is sold), KQ.Counters / KQ.Stores, ui-menus.js (the sheet), services.js (food),
 *   order-flow.js (the scene).
 * HOW TO TEST: tests/kampung-quest-shops.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  /** The interactables' id prefixes: shops with things to keep or eat, and cafes. */
  const PREFIX = /^(shop|cafe)_/;

  /** "KEDAI KOPI" on the board is "Kedai Kopi" on the sheet. */
  const nice = (sign) => sign.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());

  /** 8.5 (hours) as "8:30". */
  const clock = (h) => Math.floor(h) + ":" + String(Math.round((h % 1) * 60)).padStart(2, "0");

  /** Pay for a keepsake and put it into the bag. */
  function keepIt(item, counter) {
    const { economy, keepsakes } = S().sim;
    if (keepsakes.has(item.id))
      return { ok: false, hint: "You have this one already. Keep your coins!" };
    const res = economy.buy(item.id);
    if (!res.ok) {
      G.Audio.play("hint");
      return { ok: false, hint: res.hint };
    }
    keepsakes.add(item.id);
    S().hudDirty = true;
    if (!G.OrderFlow.start(counter, item, () => cheer(item))) cheer(item);
    return { ok: true, hint: item.name + " is yours." };
  }

  /** It is in the bag: a glad word, and a bigger one when the collection is complete. */
  function cheer(item) {
    const all = KQ.Sim.Goods.keepsakes(KQ.region);
    const n = all.filter((g) => S().sim.keepsakes.has(g.id)).length;
    G.Audio.play("good");
    G.Player.lockFor(S().player, 1.6, "wave");
    const text =
      n === all.length
        ? "You found every keepsake here. What a collection!"
        : item.name + " is in your bag. Keepsakes: " + n + " of " + all.length + ".";
    G.UI.toast(text, "good", 4200);
  }

  /** Is the store of this counter shut? Then say when it opens. */
  function shut(counter) {
    const c = KQ.Counters.get(counter);
    const rec = KQ.Stores.get(c ? c.store : counter); // the clinic has no till
    if (!rec || KQ.Stores.isOpen(rec, S().sim.clock.minute)) return false;
    G.UI.toast("Closed now. It opens at " + clock(rec.hours[0]) + ".", "hint", 2600);
    return true;
  }

  /** Open the sheet of a shop by its interactable id ("shop_<counter>" or "cafe_<counter>"). */
  function open(id) {
    const counter = id.replace(PREFIX, "");
    const c = KQ.Counters.get(counter);
    const rec = c && KQ.Stores.get(c.store);
    if (!rec || shut(counter)) return undefined;
    const items = KQ.Sim.Goods.sells(rec.name);
    const { sim } = S();
    return G.Menus.itemSheet({
      title: nice(rec.name),
      items,
      halal: items.some((g) => !g.keep) ? undefined : false,
      coins: () => sim.economy.coins,
      tagFor: (item) => (sim.keepsakes.has(item.id) ? "In your bag" : ""),
      onBuy: (item) =>
        item.keep ? keepIt(item, counter) : G.Services.buyAt(rec.id, item, counter),
      intro: items[0] && items[0].keep ? "Tap a picture to take one home." : "Tap a picture to buy it.", // prettier-ignore
    });
  }

  G.ShopBuy = { open, shut };
})((window.KQ = window.KQ || {}));
