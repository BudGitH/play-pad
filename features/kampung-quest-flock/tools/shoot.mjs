// shoot.mjs — pictures of the flock in the real game (dev only). node shoot.mjs <out> <scene> [hero] [WxH]
//   scenes: ring, run, strip (a run frame by frame), gate, gelam, pasir, lift, close
import { chromium } from "playwright";
import { spawn } from "node:child_process";

const [out, what = "ring", hero = "dani", size = "1280x720"] = process.argv.slice(2);
const port = 5600 + Math.floor(Math.random() * 300);
const server = spawn("node", ["tools/serve.mjs", String(port)], { stdio: "ignore" });
await new Promise((r) => setTimeout(r, 500));
const browser = await chromium.launch({
  executablePath: process.env.PW_CHROMIUM_PATH || undefined,
});
const [width, height] = size.split("x").map(Number);
const page = await browser.newPage({
  viewport: { width, height },
  isMobile: Math.min(width, height) < 900 && width !== 1280,
  hasTouch: Math.min(width, height) < 900 && width !== 1280,
});
page.on("pageerror", (e) => console.log("pageerror", e.stack.slice(0, 500)));
page.on(
  "console",
  (m) =>
    /error|warn/.test(m.type()) &&
    !/GL Driver|GPU stall/.test(m.text()) &&
    console.log(m.type(), m.text().slice(0, 300)),
);
const url = `http://localhost:${port}/games/kampung-quest/index.html?still=1&autoq=0&q=high&enter=0&stream=0&hero=${hero}`;
await page.goto(url);
await page.waitForFunction(() => window.__kq && window.__kq.loaded, null, { timeout: 90000 });
await page.evaluate(() => window.__kq.start(true));
await page.waitForFunction(() => window.__kq.ready, null, { timeout: 60000 });
/** Zohor due, the azan over, the hero at a place, their patience at an end, and `ms` gone by. */
const begin = (o) =>
  page.evaluate(async (q) => {
    const { Game: G, Files, Figures: F } = window.KQ;
    const k = window.__kq;
    k.forcePrayer("zohor");
    G.PrayerFlow.state.azanLive = false;
    G.Audio.stopAzan();
    G.PrayerFlow.collapse();
    await Files.load(F.Flock.file);
    k.place(q.x, q.z, q.h, true);
    k.flockNow();
    k.step(q.ms, true);
    return k.flock();
  }, o);
const snap = (name) => page.screenshot({ path: `${out}/${name}.png` });
const cam = (o) => page.evaluate((q) => Object.assign(window.KQ.Game.Camera.state, q), o);
const step = (ms) => page.evaluate((m) => (window.__kq.step(m, false), window.__kq.flock()), ms);
const START = {
  x: Number(process.env.KQ_X || 4),
  z: Number(process.env.KQ_Z || -31),
  h: Number(process.env.KQ_H || Math.PI / 2),
};

const SCENES = {
  async ring() {
    console.log(JSON.stringify(await begin({ ...START, ms: 36000 })));
    await cam({ dist: 5.2, pitch: 0.42 });
    await step(400);
    await snap(`ring-${hero}-${size}`);
    console.log(JSON.stringify(await page.evaluate(() => window.__kq.stats())));
  },
  async close() {
    await begin({ ...START, ms: 34000 });
    await cam({ dist: 2.6, pitch: 0.16 });
    await step(300);
    await snap(`close-${hero}`);
  },
  async strip() {
    await begin({ ...START, ms: 34000 });
    await cam({ yaw: START.h });
    await page.evaluate(() => (window.__kq.input("run", true), window.__kq.input("up", true)));
    await step(1500);
    for (let i = 0; i < 8; i += 1) {
      await step(67);
      await page.evaluate(() => {
        const s = window.KQ.Game.S;
        const c = window.KQ.Game.Camera.state.cam;
        const p = s.player.pos;
        const h = s.player.heading;
        const [fx, fz] = [Math.sin(h), Math.cos(h)];
        c.position.set(p.x + fz * 2.6 + fx * 2.9, p.y + 1.0, p.z - fx * 2.6 + fz * 2.9);
        c.lookAt(p.x - fx * 0.9, p.y + 0.55, p.z - fz * 0.9);
        c.updateMatrixWorld();
        s.renderer.render(s.scene, c);
      });
      await snap(`strip-${hero}-${i}`);
    }
  },
  async gate() {
    await begin({ x: -6, z: -31, h: -Math.PI / 2, ms: 30000 });
    await page.evaluate(
      () => (window.__kq.place(-16, -31, -Math.PI / 2, true), window.__kq.step(6000, true)),
    );
    await cam({ yaw: Math.PI / 2, dist: 5, pitch: 0.35 });
    console.log(JSON.stringify(await step(300)));
    await snap("gate");
  },
  async gelam() {
    await begin({ x: 255, z: 30, h: -Math.PI / 2, ms: 30000 });
    await page.evaluate(
      () => (window.__kq.place(249.3, 30, -Math.PI / 2, true), window.__kq.step(6000, true)),
    );
    await cam({ yaw: -Math.PI / 2, dist: 6, pitch: 0.3 });
    console.log(JSON.stringify(await step(300)));
    await snap("gelam");
  },
  async pasir() {
    await begin({ x: 875, z: -9, h: Math.PI, ms: 30000 });
    await page.evaluate(
      () => (window.__kq.place(875, -15.6, Math.PI, true), window.__kq.step(6000, true)),
    );
    await cam({ yaw: Math.PI, dist: 6, pitch: 0.3 });
    console.log(JSON.stringify(await step(300)));
    await snap("pasir");
  },
  async lift() {
    await begin({ x: 817.4, z: -52, h: Math.PI, ms: 30000 });
    await page.evaluate(() => {
      const d = window.KQ.Game.Home.home().streets.home_door.call;
      window.__kq.place(d.x, d.z, d.heading, true);
      window.KQ.Game.HomeTrip.upFrom("home_door");
    });
    for (const ms of [2500, 1500, 1500, 1000, 1000, 1000]) {
      console.log(
        JSON.stringify(await step(ms)).slice(0, 110),
        await page.evaluate(() => window.KQ.Game.HomeSeq.name()),
      );
      await snap("lift-" + Math.round(Math.random() * 1e6));
    }
    await page.evaluate(() => window.__kq.step(20000, true));
    console.log(JSON.stringify(await step(300)));
    await snap("lift-home");
  },
};
await SCENES[what]();
await browser.close();
server.kill();
