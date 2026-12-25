/* ============================================================================
 * FILE: action-words.js
 * PURPOSE: ONE table for every kind of action the Action button can offer: its picture, its one
 *          word and the short line that is spoken the first time a child sees it. Every target the
 *          game makes ({kind, id, label, ...}) is mapped to a row here; anything unknown falls back
 *          to the hand picture and its own label, so a new action slots in with no HUD change.
 * BUSINESS CONTEXT: playability round AC-P24.4 / AC-P24.5 (the same picture and word everywhere,
 *   spoken hints for children who cannot read yet). The words are plain: no "Sunat" or "Walk
 *   closer" on any button. "Wudu" shows only at a water point (a tap or a bathroom sink).
 * DEPENDENCIES: pictures.js (icons). Adds a few small icons to the shared icon set.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const ICONS = G.Pictures.ICONS;
  ICONS.moon = "M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z";
  ICONS.icecream = "M12 22 7.5 12h9zM12 2a5 5 0 0 0-4.6 7h9.2A5 5 0 0 0 12 2z";
  ICONS.balloon =
    "M12 2a6 7 0 0 0-6 7c0 3.8 3 6.6 5.2 7.8L10 19l2-1 2 1-1.2-2.2C15 15.6 18 12.8 18 9a6 7 0 0 0-6-7zm-.8 17.6h1.6V22h-1.6z";
  ICONS.paw =
    "M12 12c-3 0-5.5 3-5.5 5.2 0 1.6 1.4 2.3 2.8 2.3 1 0 1.8-.4 2.7-.4s1.7.4 2.7.4c1.4 0 2.8-.7 2.8-2.3C17.5 15 15 12 12 12zM5.5 7.4a2 2.6 0 1 1 0 5.2 2 2.6 0 0 1 0-5.2zM9.2 2.8a2 2.7 0 1 1 0 5.4 2 2.7 0 0 1 0-5.4zM14.8 2.8a2 2.7 0 1 1 0 5.4 2 2.7 0 0 1 0-5.4zM18.5 7.4a2 2.6 0 1 1 0 5.2 2 2.6 0 0 1 0-5.2z";
  ICONS.animal =
    "M3 19v-3.5l3-1.3.8-5.2 3 2.8h4.2l2.2-4.8 2.3 1.1-1.2 4.6 3.7 2.3V19h-2.3v-2.4h-2.2V19h-2.2v-3.4H9.6V19H7.4v-2.4H5.3V19z";
  ICONS.slide =
    "M4 3h2v3h3V3h2v5.2c3 .6 4 3 5.2 6 .8 2 1.8 3.3 4.8 3.3V20c-4.6 0-6.2-2-7.3-4.8-.7-1.9-1.4-3.4-2.7-4V21H9v-3H6v3H4zm2 5v2.5h3V8zm0 4.5V15h3v-2.5z";
  ICONS.swingset =
    "M4 3h16v2h-.8L22 21h-2.1L17.2 5H16v10h1.5v2h-11v-2H8V5H6.8L4.1 21H2L4.8 5H4zm6 2v10h4V5z";
  ICONS.seesaw =
    "M2.6 14.6 20.8 7.4l.8 1.9-7.4 2.9L17 19H8l2.4-5.3-7 2.8zM5 9.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM18.5 2.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4z";
  ICONS.lift = "M12 3 6 10h12zM12 21 6 14h12z";
  ICONS.bed =
    "M3 18V7h2v7h14v-3a3 3 0 0 0-3-3h-6v6H5v4zm4-6.5a2 2 0 1 1 0-4 2 2 0 0 1 0 4zM19 14v4h2v-4z";
  ICONS.train =
    "M7 3h10a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3l2 3h-2l-1.5-2h-5L8 21H6l2-3a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zm0 3v4h10V6zm2.2 8.2a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zm5.6 0a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z";
  ICONS.bus =
    "M5 3h14a2 2 0 0 1 2 2v12a2 2 0 0 1-1 1.7V21h-3v-2H7v2H4v-2.3A2 2 0 0 1 3 17V5a2 2 0 0 1 2-2zM5 6v5h14V6zm2 8.5v2h2v-2zm8 0v2h2v-2z";
  ICONS.bench = "M3 10h18v3H3zM4 13h2v6H4zm14 0h2v6h-2zM5 5h14v3.4H5z";
  ICONS.tv = "M3 4h18v12H3zm2 2v8h14V6zM8 18h8v2H8z";
  ICONS.crayon =
    "M4 20l1.2-5L15.5 4.700l3.8 3.800L9 18.800zM16.6 3.600l1-1a1.6 1.6 0 0 1 2.3 0l1.5 1.500a1.6 1.6 0 0 1 0 2.300l-1 1z";
  ICONS.washer =
    "M5 2h14v20H5zm2 2v2h4V4zm9.5 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM12 8.500a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zm0 2a3.5 3.5 0 0 1 3.4 3.800c-1.2.9-2.3-.6-3.4-.3-1.2.4-2.1 1-3.4.3A3.5 3.5 0 0 1 12 10.500z";
  ICONS.fan =
    "M12 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM11 9C8 7 8 2 12 2c3 0 3 4 1 7zM13 15c3 2 3 7-1 7-3 0-3-4-1-7zM9 13c-2 3-7 3-7-1 0-3 4-3 7-1zM15 11c2-3 7-3 7 1 0 3-4 3-7 1z";
  ICONS.lamp =
    "M12 2a6.5 6.5 0 0 1 3.5 12V17h-7v-3A6.5 6.5 0 0 1 12 2zM9 18.500h6V20H9zM10.5 21h3v1h-3z";
  ICONS.fish =
    "M2 12c3-5 10-6.500 14-2.200L21 6v12l-5-3.800C12 18.500 5 17 2 12zM7 9.700a1.3 1.3 0 1 0 0 2.600 1.3 1.3 0 0 0 0-2.600z";
  ICONS.cup = "M5 6h14l-2 16H7zM7.300 8l.5 4h8.400l.5-4zM11 6l2-5 1.500.6L13 6z";
  ICONS.undo = "M9 4v4h5a6 6 0 0 1 0 12H7v-2.500h7a3.5 3.5 0 0 0 0-7H9V15L3 9.500z";
  ICONS.shelf =
    "M3 3h2v18H3zM19 3h2v18h-2zM5 9.500h14v2H5zM5 18h14v2H5zM7 5h3v4.500H7zM12 6.500h5v3h-5zM7 14h6v4H7zM15 13h2.500v5H15z";
  ICONS.look =
    "M12 5c5 0 8.6 4.2 10 7-1.4 2.8-5 7-10 7S3.4 14.8 2 12c1.4-2.8 5-7 10-7zm0 2.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zm0 2.3a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4z";
  ICONS.pot =
    "M3 11h18v3a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM1 12h2v2H1zm20 0h2v2h-2zM9 3h2v6H9zm4 1h2v5h-2z";

  /**
   * The table. key -> { icon, word, say }. `say` is the one short spoken hint ("" = none). The words
   * are single, plain English words (or two short ones) a seven-year-old can learn once.
   */
  const TABLE = {
    talk: { icon: "talk", word: "Talk", say: "Tap the big button to talk." },
    "say-hi": { icon: "hand", word: "Say hi", say: "Tap the big button to say hi." },
    eat: { icon: "bowl", word: "Eat", say: "Tap the big button to pick some food." },
    shop: { icon: "bag", word: "Shop", say: "Tap Shop to see what they sell." },
    buy: { icon: "bag", word: "Buy", say: "Tap the big button to buy something." },
    explore: {
      icon: "look",
      word: "Explore",
      say: "Tap Explore to look round and make something.",
    },
    pray: { icon: "mosque", word: "Pray", say: "Tap Pray. I will help you with every step." },
    wudu: { icon: "drop", word: "Wudu", say: "Tap Wudu to wash with water before you pray." },
    "pray-here": {
      icon: "mosque",
      word: "Pray here",
      say: "Tap Pray here to pray right where you are.",
    },
    rest: { icon: "moon", word: "Rest", say: "Tap Rest to feel full of energy again." },
    lift: { icon: "lift", word: "Lift", say: "Tap Lift to ride up to your home." },
    sleep: { icon: "bed", word: "Sleep", say: "Tap Sleep to go to bed." },
    wardrobe: { icon: "shirt", word: "Wardrobe", say: "Tap Wardrobe to pick your clothes." },
    leave: { icon: "exit", word: "Leave", say: "Tap Leave to go out." },
    sit: { icon: "bench", word: "Sit", say: "Tap Sit to take a seat." },
    tv: { icon: "tv", word: "Watch TV", say: "Tap Watch TV to sit with your family." },
    majlis: {
      icon: "bench",
      word: "Sit together",
      say: "Tap Sit together to sit with your family.",
    },
    cook: {
      icon: "pot",
      word: "Cook",
      say: "Tap Cook and your mother makes you a meal. It is free.",
    },
    "ride-animal": { icon: "animal", word: "Ride", say: "Tap Ride to climb on." },
    "ride-bike": { icon: "bike", word: "Ride", say: "Tap Ride to hop on." },
    drive: { icon: "car", word: "Drive", say: "Tap Drive to get in." },
    exit: { icon: "exit", word: "Get off", say: "Tap Get off to climb down." },
    pickup: { icon: "hand", word: "Pick up", say: "Tap Pick up to take it." },
    haircut: { icon: "scissors", word: "Haircut", say: "Tap Haircut to change your hair." },
    clothes: { icon: "shirt", word: "Clothes", say: "Tap Clothes to try new clothes." },
    checkup: { icon: "heart", word: "Check-up", say: "Tap Check-up to see the doctor." },
    story: { icon: "book", word: "Story", say: "Tap Story to hear a story." },
    recycle: { icon: "recycle", word: "Recycle", say: "Tap Recycle to look after the earth." },
    photo: { icon: "camera", word: "Photo", say: "Tap Photo to take a picture." },
    push: { icon: "hand", word: "Push", say: "Tap Push to give a hand." },
    catch: { icon: "balloon", word: "Catch", say: "Tap Catch to catch it." },
    pet: { icon: "paw", word: "Pet", say: "Tap Pet to stroke the cat." },
    icecream: { icon: "icecream", word: "Ice cream", say: "Tap Ice cream to buy a treat." },
    dates: { icon: "bowl", word: "Dates", say: "Tap Dates to get some." },
    shuttle: { icon: "car", word: "Shuttle", say: "Tap Shuttle to ride the pilgrims' bus." },
    zamzam: { icon: "drop", word: "Zamzam", say: "Tap Zamzam to get a drink." },
    bus: { icon: "bus", word: "Bus", say: "Tap Bus to ride bus 21." },
    "mrt-town": { icon: "train", word: "Town", say: "Tap Town to ride the train to town." },
    "mrt-kampung": { icon: "train", word: "Kampung", say: "Tap Kampung to ride the train there." },
    "mrt-bay": {
      icon: "train",
      word: "Gelam Bay",
      say: "Tap Gelam Bay to ride to the waterfront.",
    },
    "mrt-pasir": {
      icon: "train",
      word: "Pasir Ris",
      say: "Tap Pasir Ris to ride to the end of the line.",
    },
    bowl: { icon: "star", word: "Bowl", say: "Tap Bowl to knock down the pins." },
    arcade: { icon: "star", word: "Play", say: "Tap Play to try the machine." },
    flag: { icon: "star", word: "Flag", say: "You found it! Tap Flag to touch it." },
    race: { icon: "slide", word: "Race", say: "Tap Race to whoosh down on a mat." },
    "rail-madinah": {
      icon: "train",
      word: "Madinah",
      say: "Tap Madinah to ride the fast train there.",
    },
    "rail-makkah": {
      icon: "train",
      word: "Makkah",
      say: "Tap Makkah to ride the fast train there.",
    },
    "cable-taif": { icon: "train", word: "Ta'if", say: "Tap Ta'if to ride the cable car up." },
    "cable-makkah": {
      icon: "train",
      word: "Makkah",
      say: "Tap Makkah to ride the cable car down.",
    },
    "taif-card": { icon: "book", word: "Look", say: "Tap Look to read about it." },
    boat: { icon: "boat", word: "Boat ride", say: "Tap Boat ride to sail round the bay." },
    slide: { icon: "slide", word: "Slide", say: "Tap Slide to climb up and whoosh down." },
    swing: { icon: "swingset", word: "Swing", say: "Tap Swing to sit on the swing." },
    seesaw: { icon: "seesaw", word: "See-saw", say: "Tap See-saw to go up and down." },
    spin: { icon: "refresh", word: "Spin", say: "Tap Spin to ride the merry-go-round." },
    climb: { icon: "jump", word: "Climb", say: "Tap Climb to climb to the top." },
    bounce: { icon: "animal", word: "Ride", say: "Tap Ride to bounce on the spring." },
    "push-play": { icon: "jump", word: "Push", say: "Tap the big button to go higher and faster." },
    fish: { icon: "fish", word: "Feed", say: "Tap Feed to give the fish some bread." },
    hens: { icon: "paw", word: "Feed", say: "Tap Feed to give the hens some corn." },
    wave: { icon: "hand", word: "Wave", say: "Tap Wave to wave back." },
    sip: { icon: "drop", word: "Sip", say: "Tap Sip to take a drink." },
    "home-water": { icon: "drop", word: "Water", say: "Tap Water to give your plant a drink." },
    "home-wash": { icon: "washer", word: "Wash", say: "Tap Wash to start the washing machine." },
    "home-rack": {
      icon: "shirt",
      word: "Laundry",
      say: "Tap Laundry to hang up the clean clothes.",
    },
    "home-drink": { icon: "cup", word: "Drink", say: "Tap Drink for something cold." },
    "home-draw": { icon: "crayon", word: "Draw", say: "Tap Draw to sit down and draw a picture." },
    "home-shelf": {
      icon: "shelf",
      word: "My shelf",
      say: "Tap My shelf to see what you brought home.",
    },
    "home-train": { icon: "train", word: "Train", say: "Tap Train and watch it go." },
    "home-fan": { icon: "fan", word: "Fan", say: "Tap Fan to switch the fan on or off." },
    "home-lamps": { icon: "lamp", word: "Lights", say: "Tap Lights to switch the lights." },
    feed: { icon: "paw", word: "Feed", say: "Tap Feed to give the cat a treat." },
    dua: { icon: "hand", word: "Du'a", say: "Tap Du'a for a quiet moment to ask Allah." },
  };
  const FALLBACK_ICON = "hand";

  /** Interactable id prefix -> table key (the world's objects). */
  const OBJECTS = {
    counter_: "eat",
    wudu_tap_: "wudu",
    home_wudu: "wudu",
    prayer_spot: "pray",
    pray_here: "pray-here",
    minimart_till: "buy",
    barber_chair: "haircut",
    wardrobe_stall: "clothes",
    clinic_desk: "checkup",
    library_desk: "story",
    home_door: "lift",
    home_lift_down: "lift",
    home_bed: "sleep",
    home_wardrobe: "wardrobe",
    home_eat: "eat",
    home_tv: "tv",
    home_majlis: "majlis",
    home_cook: "cook",
    home_leave: "leave",
    recycling_bins: "recycle",
    bus_stop_bench: "sit",
    shuttle_: "shuttle",
  };
  /** A target label (lower case) -> table key, for mission steps, events and quick verbs. */
  const LABELS = {
    photo: "photo",
    push: "push",
    catch: "catch",
    pet: "pet",
    "ice cream": "icecream",
    dates: "dates",
    zamzam: "zamzam",
    talk: "talk",
  };

  /** The key of an object prompt, by its id prefix (null when unknown). */
  function objectKey(id) {
    const hit = Object.keys(OBJECTS).find((k) => id.indexOf(k) === 0);
    return hit ? OBJECTS[hit] : null;
  }

  /** The key of a vehicle or animal prompt ("vehicle:..." / "mount:..."), or null for any other id. */
  function rideKey(t) {
    const id = String(t.id || "");
    if (id === "vehicle:exit" || id === "mount:exit") return "exit";
    if (id.indexOf("mount:hi") === 0) return "say-hi";
    if (id.indexOf("mount:") === 0) return "ride-animal";
    if (id.indexOf("vehicle:") !== 0) return null;
    return String(t.label) === "Drive" ? "drive" : "ride-bike";
  }

  /** The table key for a target (the game's {kind, id, label}); null when the table has no row for it. */
  function keyOf(t) {
    if (!t) return null;
    if (t.kind === "move" && t.move) return t.move;
    const kinds = { hi: "say-hi", item: "pickup", rest: "rest" };
    if (kinds[t.kind]) return kinds[t.kind];
    const ride = rideKey(t);
    if (ride) return ride;
    const byLabel = LABELS[String(t.label || "").toLowerCase()];
    if (t.kind === "npc") return byLabel || (t.label ? null : "talk"); // a quick verb of its own keeps its word
    return (
      (G.CentreActions && G.CentreActions.key(String(t.id || ""))) ||
      objectKey(String(t.id || "")) ||
      byLabel ||
      null
    );
  }

  /**
   * The picture, word and spoken hint for a target. Unknown actions degrade to the hand picture and
   * the target's own label, with no spoken hint, so they still work and still look like the others.
   * @returns {{key:string, icon:string, word:string, say:string, known:boolean}}
   */
  function info(t) {
    const key = keyOf(t);
    const row = key ? TABLE[key] : null;
    if (row) return { key, icon: row.icon, word: row.word, say: row.say, known: true };
    const word = (t && t.label) || "Use";
    const slug = String(word)
      .toLowerCase()
      .replace(/[^a-z]+/g, "-")
      .slice(0, 24);
    return { key: "other-" + slug, icon: FALLBACK_ICON, word, say: "", known: false };
  }

  G.ActionWords = { info, keyOf, TABLE, FALLBACK_ICON };
})((window.KQ = window.KQ || {}));
