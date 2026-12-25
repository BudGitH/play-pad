// build-site.mjs — makes the published copy of the site in dist/ (PLAY-042). Cloudflare Pages runs it on every deploy.
//
// The copy is the repository as it is, but for Kampung Quest's start page: its ~480 small scripts are joined into a few
// minified packs, and its stylesheets into one, so that a phone asks for a handful of files instead of 500. The sources
// stay the truth: development, tests and file:// use them as they are, and nothing generated here is committed.
//
//   node tools/build-site.mjs [out]     (out: dist, always emptied first; it must lie inside the repository)
//
// Packs are named by their content, so a browser keeps them for good (_headers: /games/kampung-quest/pack/*) and a new
// release has new names. Anything unexpected in the page stops the build: Cloudflare then keeps the last good release.
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { transformSync } from "esbuild";

const ROOT = resolve(import.meta.dirname, "..");
const GAME = "games/kampung-quest";
/** How many packs the scripts are split into: enough for the loading bar to move and for parsing beside the download. */
const PACKS = 4;
/** Never part of the site. */
const NOT_SITE = [".git", "node_modules", "dist", "test-results", "playwright-report"];
/** Syntax every browser that runs the game knows; nothing is turned into older code. */
const TARGET = "es2020";

const SCRIPT = /^[ \t]*<script src="(js\/[^"?]+\.js)"><\/script>[ \t]*\n/gm;
const STYLE = /^[ \t]*<link rel="stylesheet" href="([^"?/]+\.css)" \/>[ \t]*\n/gm;

/** How many scripts the loading bar expects (the small script in index.html). */
const BAR = /const all = \d+;/;

const hashOf = (text) => createHash("sha256").update(text).digest("hex").slice(0, 10);

/** Split a list of { size } into `count` runs of about the same size, keeping the order. */
export function split(files, count) {
  const total = files.reduce((sum, f) => sum + f.size, 0);
  const packs = Array.from({ length: count }, () => []);
  let before = 0;
  for (const f of files) {
    packs[Math.min(count - 1, Math.floor((before / total) * count))].push(f);
    before += f.size;
  }
  return packs.filter((p) => p.length);
}

/** Put `tags` where the first match of `pattern` stands and take the other matches away. */
function swap(html, pattern, tags) {
  let first = true;
  return html.replace(pattern, function () {
    const out = first ? tags : "";
    first = false;
    return out;
  });
}

/** Read, minify and measure one source file. A top-level name keeps its name (`transform` treats it as a script). */
function minified(dir, name, loader) {
  const { code } = transformSync(readFileSync(join(dir, name), "utf8"), {
    loader,
    minify: true,
    target: TARGET,
    legalComments: "inline",
    sourcefile: name,
  });
  return { name, code, size: code.length };
}

/**
 * The start page with packs in place of its own scripts and stylesheets.
 * @param dir the game's folder. @returns { html, files: Map(path in the game's folder -> text) }
 */
export function pack(dir) {
  const html = readFileSync(join(dir, "index.html"), "utf8");
  const files = new Map();
  const put = (stem, ext, text) => {
    const name = `pack/${stem}-${hashOf(text)}.${ext}`;
    files.set(name, text);
    return name;
  };
  const scripts = [...html.matchAll(SCRIPT)].map((m) => minified(dir, m[1], "js"));
  const styles = [...html.matchAll(STYLE)].map((m) => minified(dir, m[1], "css"));
  if (!scripts.length || !styles.length) throw new Error("index.html: no scripts or styles found");
  const js = split(scripts, PACKS).map((p, i) =>
    put(`code-${i + 1}`, "js", p.map((f) => f.code.trimEnd()).join("\n;") + "\n"),
  );
  const css = put("style", "css", styles.map((f) => f.code).join(""));
  let out = swap(html, SCRIPT, js.map((n) => `    <script src="${n}"></script>\n`).join(""));
  out = swap(out, STYLE, `    <link rel="stylesheet" href="${css}" />\n`);
  out = out.replace(
    /^([ \t]*)<link rel="preload" href="three\.min\.js" as="script" \/>\n/m,
    (line, pad) =>
      line + js.map((n) => `${pad}<link rel="preload" href="${n}" as="script" />\n`).join(""),
  );
  // the loading bar counts scripts: the packs, three.min.js and the first model files
  if (!BAR.test(out)) throw new Error("index.html: the loading bar's script count is not there");
  out = out.replace(BAR, `const all = ${js.length + 6};`);
  check(html, out, js);
  return { html: out, files };
}

/** Nothing may stand between two packed scripts that the packs would jump over, and none may be left behind. */
function check(html, out, packs) {
  if (/<script[^>]*src="js\//.test(out)) throw new Error("index.html: a script tag was not packed");
  const from = html.indexOf('<script src="js/');
  const to = html.lastIndexOf('<script src="js/');
  const between = html.slice(from, to).replace(/<!--[\s\S]*?-->/g, "");
  if (between.replace(/<script src="js\/[^"]+"><\/script>/g, "").trim())
    throw new Error(
      "index.html: something stands between the game's scripts; packing would change the order",
    );
  packs.forEach((n) => {
    if (out.split(`src="${n}"`).length !== 2) throw new Error(`index.html: ${n} is not there once`);
  });
}

/** What visitors cannot reach anyway: the paths that _redirects sends to the front page ("/docs / 302"). */
export function hidden(redirects) {
  return [...redirects.matchAll(/^\/(\S+)[ \t]+\/[ \t]+302[ \t]*$/gm)]
    .map((m) => m[1])
    .filter((path) => !path.includes("*"));
}

/** Copy the site to `out` and pack the game there. */
export function build(out) {
  const inside = relative(ROOT, out);
  if (!inside || inside.startsWith("..")) throw new Error(`refusing to empty ${out}`);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const leaveOut = new Set(NOT_SITE.concat(hidden(readFileSync(join(ROOT, "_redirects"), "utf8"))));
  const wanted = (from) => !leaveOut.has(relative(ROOT, from).split(sep).join("/"));
  readdirSync(ROOT)
    .filter((name) => !leaveOut.has(name))
    .forEach((name) =>
      cpSync(join(ROOT, name), join(out, name), { recursive: true, filter: wanted }),
    );
  const game = join(out, GAME);
  const { html, files } = pack(join(ROOT, GAME));
  files.forEach((text, name) => {
    mkdirSync(dirname(join(game, name)), { recursive: true });
    writeFileSync(join(game, name), text);
  });
  writeFileSync(join(game, "index.html"), html);
  for (const need of ["index.html", "_headers", "_redirects"])
    if (!existsSync(join(out, need))) throw new Error(`${need} is missing in the copy`);
  return files;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const files = build(resolve(ROOT, process.argv[2] || "dist"));
  files.forEach((text, name) => console.warn(`${name}  ${Math.round(text.length / 1024)} KB`));
}
