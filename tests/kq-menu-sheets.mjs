// The menus of Kampung Quest and the screens they are looked at on; used by the -menus and -signs specs.

export const VIEWS = {
  "phone upright": [390, 664],
  "phone sideways": [844, 340],
  "small phone upright": [360, 560],
  "small phone sideways": [667, 331],
  tablet: [820, 1106],
  laptop: [1366, 620],
};

/** How each sheet is opened (runs in the page). */
export const SHEETS = {
  pause: () => window.KQ.Game.Actions.handle("pause"),
  settings: function () {
    window.KQ.Game.Actions.handle("pause");
    [...document.querySelectorAll(".kq-line .kq-stop")].pop().click();
  },
  missions: () => window.KQ.Game.Actions.handle("missions"),
  bag: () => window.KQ.Game.Actions.handle("bag"),
  map: () => window.KQ.Game.Actions.handle("map"),
  "how to play": () => window.KQ.Game.Screens.howTo({}),
  credits: () => window.KQ.Game.Screens.credits({}),
  region: () => window.KQ.Game.Region.openSheet({}),
  "prayer day": () => window.KQ.Game.PrayerUI.dayCard({ sim: window.KQ.Game.S.sim }),
  "food stall": () => window.KQ.Game.Services.stall("counter_prata"),
  minimart: () => window.KQ.Game.Services.minimart("minimart"),
  dialogue: () =>
    window.KQ.Game.Dialogue.open({
      name: "Pakcik Ghani",
      lines: ["Assalamualaikum! ".repeat(14)],
      choices: ["Yes, I will help", "Tell me more first", "Not now, thank you"].map((label) => ({
        label,
      })),
    }),
  "shop visit": () => window.KQ.Game.ShopVisit.start("clinic"),
};
