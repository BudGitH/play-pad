// Unit tests of the publishing step (tools/build-site.mjs). Run: npm run test:tools
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { build, hidden, pack, split } from "./build-site.mjs";

const tag = (n) => `    <script src="js/${n}.js"></script>\n`;

/** A tiny game folder; `middle` stands between its scripts. Returns what `pack` makes of it. */
function packed(o = {}) {
  const { middle = "", last = "", style = "", css = "a { color: red }" } = o;
  const { bar = "const all = 470;", names = ["a", "b", "c"] } = o;
  const dir = mkdtempSync(join(tmpdir(), "pack-"));
  mkdirSync(join(dir, "js"));
  names.forEach((n) =>
    writeFileSync(join(dir, "js", n + ".js"), `window.order.push("${n}") // end`),
  );
  writeFileSync(join(dir, "one.css"), css);
  writeFileSync(join(dir, "two.css"), "a { color: blue }");
  const [one, two] = ["one", "two"].map((n) => `    <link rel="stylesheet" href="${n}.css" />\n`);
  const preload = `    <link rel="preload" href="three.min.js" as="script" />\n`;
  const inline = `    <script>\n      ${bar}\n    </script>\n`;
  const [first, ...rest] = names.map(tag);
  const html = [
    one,
    style,
    two,
    preload,
    inline,
    first,
    middle,
    ...rest,
    last,
    "    <script>go()</script>\n",
  ];
  writeFileSync(join(dir, "index.html"), html.join(""));
  try {
    return pack(dir);
  } finally {
    rmSync(dir, { recursive: true });
  }
}

test("the scripts run in their old order, also where one ends in a comment or without a semicolon", () => {
  const { html, files } = packed();
  const names = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  const window = { order: [] };
  names.forEach((n) => new Function("window", files.get(n))(window));
  assert.deepEqual(window.order, ["a", "b", "c"]);
  assert.ok(html.indexOf(names.at(-1)) < html.indexOf("go()"));
});

test("the stylesheets become one, in their old order, and every pack is asked for early", () => {
  const { html, files } = packed();
  const css = [...html.matchAll(/rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(css.length, 1);
  assert.match(files.get(css[0]), /red.*(blue|00f)/s);
  for (const name of files.keys())
    assert.equal(html.includes(`href="${name}" as="script"`), /\.js$/.test(name));
});

test("a pack's name follows its content", () => {
  const names = (o) => [...packed(o).files.keys()].join();
  assert.equal(names(), names());
  assert.notEqual(names(), names({ names: ["a", "b", "d"] }));
});

test("anything unexpected in the page stops the build", () => {
  const stops = (page, why) => assert.throws(() => packed(page), why);
  stops({ middle: "    <script>early()</script>\n" }, /between the game/);
  stops({ middle: `    <script defer src="js/x.js"></script>\n` }, /between the game/);
  stops({ last: `    <script src="js/x.js" defer></script>\n` }, /not packed/);
  stops({ style: "    <style>a { color: green }</style>\n" }, /between the style/);
  stops({ css: "a { background: url(assets/a.webp) }" }, /wrong place/);
  stops({ middle: "    <!-- open\n" }, /does not end/);
  stops({ middle: "    <!<!-- a -->-- b -->\n" }, /inside a comment/);
  stops({ bar: "" }, /loading bar/);
});

test("a script tag in a comment stays dead, a picture inside the stylesheet is fine", () => {
  const middle = `    <!--\n    <script src="js/gone.js"></script>\n    -->\n`;
  const { files } = packed({ middle, css: 'a { background: url("data:image/svg+xml,x") }' });
  assert.ok(![...files.values()].join().includes("gone"));
});

test("split keeps the order and gives runs of about the same size", () => {
  const files = [4, 1, 1, 2, 2, 2].map((size, i) => ({ size, i }));
  const packs = split(files, 3);
  assert.deepEqual(packs.flat(), files);
  packs.forEach((p) => assert.ok(p.reduce((n, f) => n + f.size, 0) <= 5));
});

test("what _redirects hides from visitors is known; other redirects are not touched", () => {
  const text =
    "# x\n/docs    /  302\n/docs/*  /  302\n/old/  /new/  301\n/games/a/CLAUDE.md / 302\n";
  assert.deepEqual(hidden(text), ["docs", "games/a/CLAUDE.md"]);
});

test("the build empties nothing but dist", () => {
  assert.throws(() => build(tmpdir()), /refusing/);
  for (const path of ["..", "../games", "../.git", "../dist-old", "../dist/.."])
    assert.throws(() => build(join(import.meta.dirname, path)), /refusing/);
});
