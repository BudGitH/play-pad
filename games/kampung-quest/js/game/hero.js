/* ============================================================================
 * FILE: hero.js
 * PURPOSE: Who the hero is, for the game layer: the current choice (Dani, boy, girl or Pudina) and its
 *          wardrobe rules, plus the "Who are you?" picker on the start screen (four figures on the platform). The picker shows on a first run and, with a save, after New game is pressed.
 * BUSINESS CONTEXT: AC-P8 (features/kampung-quest-playability/requirements.md): on New game the
 *   player picks a hero among four figures, by touch or keyboard (arrow keys move the
 *   choice, Tab stays inside the title card's focus trap); the choice is saved (KQ.Sim.Save cleans
 *   it) and can be changed later at the tailor. Dani is pre-selected (features/kampung-quest-dani-default/,
 *   AC-3), so pressing Start straight away starts the game with him. `?hero=girl`, `boy` or `block`
 *   pre-selects another card (tests, screenshots).
 * DEPENDENCIES: KQ.Sim.Hero (rules), util.js (U.el), boot-ui.js (askNew), ui-core.js (announce, optional).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const Rules = () => KQ.Sim.Hero;

  /** The small pictures of the tailor's Boy / Girl switch (24 x 24, our own constants, never player text). */
  const PICTURES = {
    boy:
      '<path fill="#1d4fc6" d="M5 24v-5.5C5 16 7 14.6 9.5 14.6h5c2.5 0 4.5 1.4 4.5 3.9V24z"/>' +
      '<path fill="#3f74e8" d="M11.4 14.6h1.2V24h-1.2z"/>' +
      '<circle cx="12" cy="9.6" r="5.2" fill="#e3a97c"/>' +
      '<path fill="#1d4fc6" d="M6.6 8.6a5.4 5.4 0 0 1 10.8 0z"/><path fill="#1a45ad" d="M11 8.2h8.2v1.3H11z"/>' +
      '<circle cx="10" cy="10.4" r=".8" fill="#2b1a10"/><circle cx="14" cy="10.4" r=".8" fill="#2b1a10"/>' +
      '<path fill="none" stroke="#5b2a1e" stroke-width=".7" stroke-linecap="round" d="M10.2 12.4q1.8 1.4 3.6 0"/>',
    girl:
      '<path fill="#2f9a8a" d="M4.6 24l1-5.6C6 16 8 14.8 10 14.8h4c2 0 4 1.2 4.4 3.6l1 5.6z"/>' +
      '<circle cx="9" cy="20" r=".9" fill="#f7a8c4"/><circle cx="15" cy="21" r=".9" fill="#f7a8c4"/>' +
      '<path fill="#e46f9c" d="M12 3.2c-4 0-6.4 3-6.4 6.6 0 2.4.8 4.4 2.2 5.6L12 17l4.2-1.6c1.4-1.2 2.2-3.2 2.2-5.6 0-3.6-2.4-6.6-6.4-6.6z"/>' +
      '<ellipse cx="12" cy="10.4" rx="4" ry="4.4" fill="#e3a97c"/>' +
      '<circle cx="10.4" cy="10.4" r=".8" fill="#2b1a10"/><circle cx="13.6" cy="10.4" r=".8" fill="#2b1a10"/>' +
      '<path fill="none" stroke="#2b1a10" stroke-width=".45" d="M9.3 9.6l-.5-.5M14.7 9.6l.5-.5"/>' +
      '<circle cx="9.4" cy="12" r=".7" fill="#f4a0a0" opacity=".7"/><circle cx="14.6" cy="12" r=".7" fill="#f4a0a0" opacity=".7"/>' +
      '<path fill="none" stroke="#6a2420" stroke-width=".7" stroke-linecap="round" d="M10.8 12.6q1.2 1 2.4 0"/>',
  };
  const FACE_FEATURES =
    '<ellipse cx="5.7" cy="10" rx="1.3" ry="1.7" fill="#efbd96"/><ellipse cx="18.3" cy="10" rx="1.3" ry="1.7" fill="#efbd96"/>' +
    '<circle cx="12" cy="9.6" r="6.2" fill="#efbd96"/><path fill="#1c1511" d="M5.9 8.6a6.1 6.1 0 0 1 12.2 0c-2-1.5-4.3-2-6.1-2s-4.1.5-6.1 2z"/>' +
    '<ellipse cx="9.6" cy="10.6" rx="1.15" ry="1.45" fill="#34190d"/><ellipse cx="14.4" cy="10.6" rx="1.15" ry="1.45" fill="#34190d"/>' +
    '<circle cx="9.2" cy="10" r=".45" fill="#fff"/><circle cx="14" cy="10" r=".45" fill="#fff"/>' +
    '<path fill="#6a241e" d="M9.6 12.9q2.4 2 4.800 0z"/>';
  PICTURES.dani =
    '<path fill="#f7d633" d="M5.6 24v-5.2C5.6 16.800 7.400 15.600 9.600 15.600h4.800c2.200 0 4 1.200 4 3.200V24z"/>' +
    '<path fill="none" stroke="#2c58b8" stroke-width=".8" d="M9.600 15.600q2.400 2.200 4.800 0"/>' +
    '<path fill="#5b3a24" d="M7 24v-2.400h10V24z"/>' +
    FACE_FEATURES;
  PICTURES.block =
    '<path fill="#5ad2a4" d="M8 17h8l.8 7H7.200z"/><path fill="#3fb589" d="M4.200 18h4v2.400h-4zM15.800 18h4v2.400h-4z"/>' +
    '<rect x="3.400" y="3" width="17.200" height="13.600" rx="2.600" fill="#5ad2a4"/>' +
    '<rect x="5.200" y="4.800" width="13.600" height="10" rx="1.400" fill="#ffeac6"/>' +
    '<ellipse cx="8.600" cy="9.200" rx="1.250" ry="1.400" fill="#3a2c2a"/><ellipse cx="15.400" cy="9.200" rx="1.250" ry="1.400" fill="#3a2c2a"/>' +
    '<circle cx="7.300" cy="11.700" r=".8" fill="#fb9d82"/><circle cx="16.700" cy="11.700" r=".8" fill="#fb9d82"/>' +
    '<path fill="#8a2d18" d="M10.400 10.900h3.200a1.600 1.800 0 0 1-3.200 0z"/>';
  const LABELS = { boy: "Boy", girl: "Girl", dani: "Dani", block: "Pudina" };
  const CHOICES = ["dani", "boy", "girl", "block"];
  const P = { choice: "dani", host: null, me: null, cards: {} };

  /** The hero choice now (the live game's, else a boy). */
  function current() {
    const sim = G.S && G.S.sim;
    return (sim && sim.hero) || Rules().DEFAULT;
  }

  /** Is the hero Dani right now? */
  const isHumanoid = () => Rules().isHumanoid(current().gender);

  /** Is the hero a girl right now? */
  const isGirl = () => current().gender === "girl";

  /** The wardrobe rules for the current hero (or for `gender`). */
  const rules = (gender) => Rules().wardrobeFor(gender || current().gender);

  /** The hero as a whole figure (a picture of the model itself): "stand" waves, "walk" walks to the right. */
  function figure(gender, how) {
    const who = CHOICES.indexOf(gender) !== -1 ? gender : CHOICES[0];
    return U.el("img", {
      cls: "kq-hero-figure",
      fetchpriority: how === "walk" ? null : "low", // before src: what the town needs goes first
      src: "assets/menu/" + how + "-" + who + ".webp",
      alt: "",
      draggable: "false",
    });
  }

  /** One hero on the platform (a radio button in the "Who are you?" group): the figure over a name plate. */
  function card(gender) {
    const pic = figure(gender, "stand");
    const el = U.el(
      "button",
      {
        type: "button",
        cls: "kq-hero-card",
        role: "radio",
        "aria-checked": "false",
        "data-hero": gender,
        on: { click: () => pick(gender), keydown: onKey },
      },
      pic,
      U.el("b", { text: LABELS[gender] }),
    );
    P.cards[gender] = el;
    return el;
  }

  /**
   * Arrow keys move the choice between the cards (a radio group), focus follows; Home picks the
   * first card (Dani) and End the last (Girl).
   */
  function onKey(e) {
    const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"];
    if (keys.indexOf(e.key) === -1) return;
    e.preventDefault();
    const step = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1;
    const at = CHOICES.indexOf(P.choice);
    const next =
      e.key === "Home"
        ? CHOICES[0]
        : e.key === "End"
          ? CHOICES[CHOICES.length - 1]
          : CHOICES[(at + step + CHOICES.length) % CHOICES.length];
    pick(next);
    P.cards[next].focus();
  }

  /** Choose a card: mark it, keep only it in the Tab order, say it. */
  function pick(gender) {
    P.choice = CHOICES.indexOf(gender) !== -1 ? gender : CHOICES[0];
    Object.keys(P.cards).forEach((g) => {
      const on = g === P.choice;
      P.cards[g].setAttribute("aria-checked", String(on));
      P.cards[g].classList.toggle("is-on", on);
      P.cards[g].tabIndex = on ? 0 : -1;
    });
    if (G.UI && G.UI.announce) G.UI.announce(LABELS[P.choice] + " chosen");
  }

  /** The card picked by the URL (?hero=girl / boy / dani / block), or null. */
  function fromUrl() {
    const v = new URLSearchParams(location.search).get("hero");
    return CHOICES.indexOf(v) !== -1 ? v : null;
  }

  /**
   * Build the picker into #kqHeroPick. `show` puts it up now (a first run); `initial` is the
   * gender to pre-select (a save's hero, else Dani), the URL flag wins.
   */
  function initPicker(show, initial) {
    const host = document.getElementById("kqHeroPick");
    if (!host) return;
    P.host = host;
    U.clear(host);
    const group = U.el(
      "div",
      { cls: "kq-hero-cards", role: "radiogroup", "aria-labelledby": "kqHeroH" },
      ...CHOICES.map(card),
    );
    host.append(U.el("h2", { id: "kqHeroH", cls: "kq-hero-h", text: "Who are you?" }), group);
    pick(fromUrl() || initial || CHOICES[0]);
    host.hidden = !show;
    document.getElementById("kqWalker").append(figure(P.choice, "walk"));
    P.me = document.getElementById("kqMe"); // a returning player finds his own hero waiting
    P.me.append(figure(initial, "stand"));
    P.me.hidden = show;
  }

  /** Put the picker up (New game with a save). Returns true when it was hidden and is now shown. */
  function reveal() {
    if (!P.host || !P.host.hidden) return false;
    P.host.hidden = false;
    P.me.hidden = true;
    G.BootUI.askNew();
    P.cards[P.choice].focus({ preventScroll: true });
    return true;
  }

  /** Put keyboard focus on the chosen card when the picker is up (a first run); true when it did. */
  function focusPicker() {
    if (!P.host || P.host.hidden || !P.cards[P.choice]) return false;
    P.cards[P.choice].focus({ preventScroll: true });
    return true;
  }

  /** What a test can see: is the picker up, and which card is chosen. */
  function debug() {
    return { picker: Boolean(P.host && !P.host.hidden), choice: P.choice, hero: current() };
  }

  G.Hero = {
    current,
    isGirl,
    isHumanoid,
    CHOICES,
    LABELS,
    rules,
    initPicker,
    reveal,
    focusPicker,
    choice: () => P.choice,
    debug,
    PICTURES,
  };
})((window.KQ = window.KQ || {}));
