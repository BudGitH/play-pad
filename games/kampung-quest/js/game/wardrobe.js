/* ============================================================================
 * FILE: wardrobe.js
 * PURPOSE: The tailor's wardrobe sheet (Butik in the kampung, the tailor's stall in Makkah and
 *          Madinah): tabs Character / Outfit / Colour / Pattern / Hair / Head / Shoes / Extras with picture
 *          tiles, a live preview on the hero (drag the picture or press Turn to see every side),
 *          "Surprise me", three saved looks, Save or Cancel. The choice is saved with the game and
 *          worn in every region.
 * BUSINESS CONTEXT: owner requests "customise the character" and "add variety when changing clothes,
 *   hairstyles etc."; AC-P8 / AC-P9. Free, child-friendly (no price, no wrong choice), every outfit
 *   modest. In ihram the tailor politely waits: the ihram clothes stay on until the rites are done
 *   (ritual-look.js), and the look comes back afterwards.
 * DEPENDENCIES: KQ.Sim.Wardrobe + Hero + Looks (rules), wardrobe-tabs.js (the panels), hero.js
 *   (pictures), player.js (applyOutfit), ui-core.js, ui-menus.js (card), ritual-ui.js (side panel /
 *   bottom sheet variant and camera shift), camera.js, shots.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  const Hero = () => KQ.Sim.Hero;
  const HERO_TAB = "character";
  /** The open sheet: handle, the choice being tried on (clothes and hero), the tab, the live elements. */
  const W = {
    handle: null,
    draft: null,
    hero: null,
    committed: false,
    recut: false,
    ui: null,
    tab: "outfit",
    heading: 0,
    store: false,
  };
  /** The wardrobe rules of the hero being tried on (the boy's or the girl's). */
  const Rules = () => Hero().wardrobeFor(W.hero ? W.hero.gender : G.Hero.current().gender);

  /**
   * Put a look on the hero and rebuild its one-draw-call mesh at once. The merged figure normally
   * rebuilds inside its own render callback, which is too late for the frame being drawn: that first
   * frame showed the NEW head piece / colours on the OLD body (a hijab on the boy's jacket), the
   * "characters overlap" glitch. Rebuilding here means no frame ever mixes two looks.
   */
  function wear(P, wardrobe, hero) {
    // a haircut picked here takes the place of the short one from the Umrah, as the barber's does
    const look = Object.assign(G.Player.ritualLook(), W.recut ? { cut: "none" } : null);
    G.Player.applyOutfit(P, S().sim.outfit, look, wardrobe, hero);
    KQ.Figures.refreshRig(P.rig);
  }

  /** Try the draft choice on the hero (the barber's hair / hat and the ritual look stay as they are). */
  function preview() {
    wear(S().player, W.draft, W.hero);
    if (Hero().isHumanoid(W.hero.gender) || S().player.rig.block) G.Expr.flash("wink", 1.6);
  }

  /** "Rose pink plain hijab, Teal Baju kurung" for the girl, "Teal Baju Melayu" for the boy. */
  function wearingName() {
    const { Catalog } = KQ.Sim;
    const helmet = Rules().helmetOf(W.draft);
    const top = helmet ? ", " + Catalog.byId(Catalog.HATS, helmet).name : "";
    const clothes = Rules().nameOf(W.draft) + top;
    return W.hero.gender === "girl" ? Hero().styleName(W.hero) + ", " + clothes : clothes;
  }

  /** The skin and body kind of the hero being dressed, for the head pictures. */
  function who() {
    const F = KQ.Figures;
    const g = W.hero.gender;
    if (Hero().isHumanoid(g))
      return { skin: F.HUMAN_HEROES[g].skin, human: true, base: F.HUMAN_HEROES[g] };
    return { skin: (g === "girl" ? F.HERO_GIRL : F.CAST.hero).skin, human: false };
  }

  /** Rebuild the open tab's panel, keeping keyboard focus on the same tile. */
  function renderPanel() {
    const ui = W.ui;
    const plain = !Hero().dresses(W.hero.gender); // the block hero has only his hero card to pick
    if (plain) W.tab = HERO_TAB;
    ui.looks.hidden = plain;
    const key = document.activeElement && document.activeElement.getAttribute("data-key");
    const at = ui.shown === W.tab ? ui.panel.parentNode.scrollTop : 0; // a tap must not throw the list back to the top
    ui.shown = W.tab;
    U.clear(ui.panel);
    const tab = ui.tabs.find((t) => t.def.id === W.tab);
    tab.def.build(api).forEach((n) => ui.panel.appendChild(n));
    ui.panel.setAttribute("aria-labelledby", "kqWdTab-" + W.tab);
    ui.tabs.forEach((t) => {
      const on = t.def.id === W.tab;
      t.el.hidden = plain && !on;
      t.el.setAttribute("aria-selected", String(on));
      t.el.tabIndex = on ? 0 : -1;
      t.el.classList.toggle("is-on", on);
    });
    const again = key && ui.panel.querySelector('[data-key="' + key + '"]');
    if (again && !again.disabled) again.focus({ preventScroll: true });
    ui.panel.parentNode.scrollTop = at;
  }

  /** Update the "Wearing" line and the saved-look buttons, then the open panel. */
  function refresh() {
    W.ui.status.textContent = "Wearing: " + wearingName();
    G.UI.announce("Wearing " + wearingName());
    renderPanel();
    renderLooks();
  }

  /** Show something new on the hero: refresh the sheet and put it on (`hair` = a new haircut is part of it). */
  function changed(hair) {
    W.recut = W.recut || Boolean(hair);
    refresh();
    preview();
  }

  /** The head: what a girl's covered hair cannot also wear (a hat, a scarf), kept valid after any change. */
  function settle() {
    W.draft = KQ.Sim.Looks.clean({ hero: W.hero, wardrobe: W.draft }).wardrobe;
  }

  /** Change to another hero, in their own default clothes (a favourite colour carries over when it can). */
  function pickGender(gender) {
    if (W.hero.gender === gender) return;
    const next = Hero().start(gender, W.hero);
    W.hero = next.hero;
    W.draft = Rules().choose(next.wardrobe, next.wardrobe.wear);
    changed();
  }

  /** The api the tab panels use: the current choice, and what a tap does. */
  const api = {
    rules: () => Rules(),
    draft: () => W.draft,
    hero: () => W.hero,
    who,
    pickGender,
    pickOutfit: (id) => ((W.draft = Rules().choose(W.draft, id)), changed()),
    pickTone: (id) => ((W.draft = Rules().recolour(W.draft, id)), changed()),
    pickPattern: (id) => ((W.draft = Rules().patch(W.draft, { pattern: id })), changed()),
    pickHair: (id) => ((W.draft = Rules().pickHair(W.draft, id)), changed(true)),
    pickHairTone: (id) => ((W.draft = Rules().patch(W.draft, { hairTone: id })), changed(true)),
    pickHat: (id) => ((W.draft = Rules().patch(W.draft, { hat: id })), changed()),
    pickShoes: (id) => ((W.draft = Rules().patch(W.draft, { shoes: id })), changed()),
    toggleExtra: (id) => ((W.draft = Rules().toggleExtra(W.draft, id)), changed()),
    pickStyle: (id) => pickHead("style", id),
    pickScarf: (id) => pickHead("scarf", id),
  };

  /** The girl's hair / hijab style or scarf colour. */
  function pickHead(key, id) {
    W.hero = Hero().sanitize(Object.assign({}, W.hero, { [key]: id }));
    // choosing hair or a hijab shows it, so the suit's own helmet steps aside (as for the boys' haircuts)
    const own = Rules().fill(W.draft).hat === "auto" && Rules().helmetOf(W.draft);
    if (key === "style" && own) W.draft = Rules().patch(W.draft, { hat: "none" });
    settle();
    changed();
  }

  /** The tab bar. */
  function tabBar() {
    const bar = U.el("div", {
      cls: "kq-wd-tabs",
      role: "tablist",
      "aria-label": "Wardrobe sections",
    });
    return {
      bar,
      tabs: G.WardrobeTabs.TABS.map((def) => {
        const el = U.el("button", {
          type: "button",
          cls: "kq-wd-tab",
          role: "tab",
          id: "kqWdTab-" + def.id,
          "data-tab": def.id,
          "aria-selected": "false",
          text: def.name,
          on: { click: () => showTab(def.id), keydown: (e) => tabKey(e, def.id) },
        });
        bar.appendChild(el);
        return { def, el };
      }),
    };
  }

  /** Arrow keys move between the tabs. */
  function tabKey(e, id) {
    const ids = G.WardrobeTabs.TABS.map((t) => t.id);
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step || !Hero().dresses(W.hero.gender)) return;
    e.preventDefault();
    const next = ids[(ids.indexOf(id) + step + ids.length) % ids.length];
    showTab(next);
    W.ui.bar.querySelector('[data-tab="' + next + '"]').focus();
  }

  /** Open a tab. */
  function showTab(id) {
    W.tab = id;
    renderPanel();
    const on = W.ui.bar.querySelector(".is-on");
    if (on && on.scrollIntoView) on.scrollIntoView({ block: "nearest", inline: "center" });
  }

  /** Surprise me: a random look that is always valid and modest (same hero, new clothes and hair). */
  function surprise() {
    const look = KQ.Sim.Looks.random(W.hero.gender, Math.random);
    W.hero = look.hero;
    W.draft = look.wardrobe;
    G.Audio.play("good");
    changed(true);
  }

  /** The look stored in a slot, or null. */
  const slotLook = (i) => (S().sim.looks && S().sim.looks[i]) || null;

  /** Tap on a saved look: put it on (an empty slot, or Store on, keeps the current look there instead). */
  function tapSlot(i) {
    const full = slotLook(i);
    if (!full || W.store) return storeSlot(i);
    W.hero = Hero().sanitize(full.hero);
    W.draft = Rules().sanitize(full.wardrobe);
    G.Audio.play("tap");
    changed(true);
  }

  /** Keep the current look in a slot (saved with the game at once; the clothes themselves wait for Save). */
  function storeSlot(i) {
    const looks = (S().sim.looks = KQ.Sim.Looks.sanitizePresets(S().sim.looks));
    looks[i] = KQ.Sim.Looks.clean({ hero: W.hero, wardrobe: W.draft });
    W.store = false;
    G.Loop.save();
    G.UI.announce("Look " + (i + 1) + " saved");
    G.Audio.play("good");
    refresh();
  }

  /** The "My looks" row: three slots and a Store switch. */
  function looksRow() {
    const row = U.el("div", { cls: "kq-wd-looks", role: "group", "aria-label": "My looks" });
    const slots = [0, 1, 2].map((i) => {
      const el = U.el("button", {
        type: "button",
        cls: "kq-btn kq-wd-slot",
        "data-slot": String(i),
        on: { click: () => tapSlot(i) },
      });
      return { el, i };
    });
    const store = U.el("button", {
      type: "button",
      cls: "kq-btn kq-wd-store",
      "aria-pressed": "false",
      text: "Store",
      on: { click: () => ((W.store = !W.store), renderLooks()) },
    });
    const surp = U.el("button", {
      type: "button",
      cls: "kq-btn kq-wd-surprise",
      text: "Surprise me",
      on: { click: surprise },
    });
    row.appendChild(surp);
    slots.forEach((s) => row.appendChild(s.el));
    row.appendChild(store);
    W.ui.slots = slots;
    W.ui.store = store;
    W.ui.looks = row;
    return row;
  }

  /** Update the slot buttons: a coloured dot and "Look n" when full, "Empty" otherwise. */
  function renderLooks() {
    const ui = W.ui;
    ui.slots.forEach((s) => {
      const look = slotLook(s.i);
      U.clear(s.el);
      if (look)
        s.el.appendChild(
          U.el("span", { cls: "kq-wd-dot", style: "--sw:" + dotColour(look) + ";" }),
        );
      s.el.appendChild(document.createTextNode(String(s.i + 1)));
      const verb = !look || W.store ? "Save the look here" : "Wear look " + (s.i + 1);
      s.el.setAttribute("aria-label", "Look " + (s.i + 1) + (look ? "" : " (empty)") + ". " + verb);
      s.el.title = verb;
    });
    ui.store.setAttribute("aria-pressed", String(W.store));
    ui.store.classList.toggle("is-on", W.store);
  }

  /** The colour a saved look shows as its dot. */
  function dotColour(look) {
    const rules = Hero().wardrobeFor(look.hero.gender);
    return rules.swatchOf(look.wardrobe).hex;
  }

  /** Turn the hero on the spot to see the back and the sides. */
  function turn(by) {
    const P = S().player;
    P.heading += by;
    G.Player.sync(P);
  }

  /** Dragging the picture turns the hero (the sheet itself is left alone). */
  function dragTurn() {
    const el = S().renderer.domElement;
    let x0 = null;
    const down = (e) => (x0 = e.clientX);
    const move = (e) => {
      if (x0 === null) return;
      turn((e.clientX - x0) * 0.012);
      x0 = e.clientX;
    };
    const up = () => (x0 = null);
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }

  /** The footer: Turn, Save and Cancel. */
  function footer() {
    const turnBtn = (label, by, icon) =>
      U.el(
        "button",
        {
          type: "button",
          cls: "kq-btn kq-wd-turn",
          "aria-label": label,
          title: label,
          on: { click: () => turn(by) },
        },
        U.el("span", { "aria-hidden": "true", text: icon }),
      );
    const acts = U.el(
      "div",
      { cls: "kq-bubble-actions kq-wd-actions" },
      turnBtn("Turn left", 0.7, "\u21BA"),
      turnBtn("Turn right", -0.7, "\u21BB"),
      G.UI.btn("Save", { cls: "primary", icon: "check", onClick: save }),
      G.UI.btn("Cancel", {
        cls: "kq-wd-cancel",
        icon: "close",
        onClick: () => G.UI.closeSheet("cancel"),
      }),
    );
    return U.el("div", { cls: "kq-wd-foot" }, acts);
  }

  /** The sheet's content: the "Wearing" line, tabs, what scrolls (the saved looks, then the open panel), the sticky footer. */
  function build() {
    const ui = {
      status: U.el("p", { cls: "kq-note", role: "status" }),
      panel: U.el("div", { cls: "kq-wd-panel", role: "tabpanel" }),
    };
    W.ui = ui;
    const bar = tabBar();
    ui.bar = bar.bar;
    ui.tabs = bar.tabs;
    const foot = footer();
    return U.el("div", { cls: "kq-menu kq-wd" }, [
      G.UI.header("Wardrobe"),
      ui.status,
      bar.bar,
      U.el("div", { cls: "kq-wd-scroll" }, looksRow(), ui.panel),
      foot,
    ]);
  }

  /** Save: keep the draft as the hero (boy / girl, style) and clothes, write the game, close. */
  function save() {
    const sim = S().sim;
    sim.hero = Hero().sanitize(W.hero);
    sim.wardrobe = Rules().sanitize(W.draft);
    W.committed = true;
    if (W.recut && !G.Hero.isGirl()) sim.umrah.setCut("none");
    wear(S().player);
    G.Audio.play("good");
    const saved = G.Loop.save();
    S().hudDirty = true;
    G.UI.closeSheet("save");
    if (saved) G.UI.toast("Looking good in your " + Rules().nameOf(sim.wardrobe) + "!", "good");
    else
      G.UI.toast(
        "Your new clothes are on, but this game could not keep them for next time.",
        "hint",
        5000,
      );
  }

  /** The sheet closed (any way): undo an unsaved preview, give the hero and the camera back. */
  function finish() {
    W.recut = false;
    if (!W.committed) wear(S().player);
    S().player.heading = W.heading0;
    G.Player.sync(S().player);
    G.Player.release(S().player);
    G.Camera.clearShot();
    G.Camera.setShift(0, 0);
    document.getElementById("kq").classList.remove("kq-wd-open");
    if (W.unbind) W.unbind();
    W.handle = W.ui = W.hero = W.unbind = null;
  }

  /**
   * Frame the hero from the front so the new clothes show, beside the open panel. At the tailor's rack and the
   * cupboard at home the hero faces the furniture, so the camera takes the nearest free side and the hero turns to it.
   */
  function frameHero() {
    const P = S().player;
    const spot = { x: P.pos.x, y: P.pos.y, z: P.pos.z, heading: P.heading };
    const shot = G.Shots.frame("front", spot, "qiyam");
    shot.seek = turn;
    shot.fixed = true; // a drag turns the hero here
    shot.near = 2; // on the way round the hero: never through a face in close-up
    if (G.RitualUI.variant() === "bottom")
      shot.dist = window.innerHeight > window.innerWidth ? 2.7 : 2.6; // a slight zoom: the whole hero fits in the top 60 % above the sheet
    G.Camera.shot(shot);
    G.RitualUI.fitShift();
  }

  /** In ihram the tailor waits: a gentle card instead of the wardrobe. */
  function ihramCard() {
    const clothes = G.Hero.isGirl()
      ? "your plain white clothes and white hijab"
      : "the two plain white cloths";
    G.Menus.card({
      title: "Tailor",
      paragraphs: [
        "Assalamualaikum! You are wearing your ihram, " + clothes + ".",
        "Come back after your Umrah or Hajj and we will find you something lovely to wear.",
      ],
      buttons: [{ label: "OK", primary: true, icon: "check" }],
    });
  }

  /**
   * Open the wardrobe: the hero stands still, the camera shows the front, the sheet offers the
   * character, outfits, colours, patterns, hair, head pieces and extras with a live preview.
   * Nothing changes until Save.
   */
  function open() {
    if (W.handle) return W.handle;
    if (S().sim.umrah.ihram) return ihramCard();
    W.hero = Hero().sanitize(G.Hero.current());
    W.draft = Rules().sanitize(S().sim.wardrobe);
    W.committed = false;
    W.store = false;
    W.tab = "outfit";
    W.heading0 = S().player.heading;
    const box = build();
    refresh(); // before the sheet opens, so focus lands on the current tab
    G.Player.lock(S().player, null, null);
    W.handle = G.UI.openSheet({
      el: box,
      label: "Tailor's wardrobe",
      variant: G.RitualUI.variant(),
      scrim: false,
      onClose: finish,
      focus: ".kq-wd-tab.is-on",
    });
    W.unbind = dragTurn();
    document.getElementById("kq").classList.add("kq-wd-open");
    frameHero();
    return W.handle;
  }

  const hexOf = (d) => "#" + ((1 << 24) | (d[0] << 16) | (d[1] << 8) | d[2]).toString(16).slice(1);

  /** The commonest colour of the cell the shirt is painted in (villager-paint.js CELLS.top). */
  function topColour(canvas) {
    const [x, y, w, h] = KQ.Figures.VillagerPaint.CELLS.top;
    const d = canvas.getContext("2d").getImageData(x, y, w, h).data;
    const seen = new Map();
    for (let i = 0; i < d.length; i += 148) {
      const k = hexOf(d.subarray(i, i + 3));
      seen.set(k, (seen.get(k) || 0) + 1);
    }
    return [...seen].sort((a, b) => b[1] - a[1])[0][0];
  }

  /** The colour of the hero's torso as painted now (a pixel of the atlas), for tests. */
  function torsoColour(rig) {
    if (rig.block) return KQ.Figures.BlockShape.COLOURS.mint;
    if (rig.villagerBody) return topColour(rig.villagerBody.material.map.image);
    const mat = rig.humanId ? rig.bodyMat : rig.dressId ? rig.dressMat : rig.material;
    const ctx = mat.map.image.getContext("2d");
    return hexOf(ctx.getImageData(4, 128, 1, 1).data);
  }

  /** What a test can see: is the sheet open, the choice being tried, and how the hero is painted. */
  function debug() {
    const P = S() && S().player;
    return {
      open: Boolean(W.handle),
      tab: W.tab,
      draft: W.draft ? Object.assign({}, W.draft) : null,
      hero: W.hero ? Object.assign({}, W.hero) : null,
      dressed: Boolean(P && P.rig.dressId),
      gender: P ? P.gender || "boy" : null,
      torso: P ? torsoColour(P.rig) : null,
      head: P && P.rig.headSpec ? P.rig.headSpec.type : null,
      heading: P ? P.heading : null,
      looks:
        S() && S().sim ? (S().sim.looks || []).map((l) => (l ? Object.assign({}, l) : null)) : [],
    };
  }

  G.Wardrobe = { open, debug, torsoColour };
})((window.KQ = window.KQ || {}));
