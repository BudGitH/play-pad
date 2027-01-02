/* Kampung Quest — tileable procedural grunge atlas (KQ.WorldParts.Grunge), one 512² RGBA
   DataTexture that the Surface shader patch multiplies over every world material:
     R  macro blotches (plaster / paint / paving colour variation, breaks photo tiling)
     G  vertical rain streaks and water stains (fading downwards, wraps vertically)
     B  fine grime and speckle (dirt in corners, worn paint, oil spots)
     A  low-frequency puddle mask (wet patches on roads, paving and wudu tiles)
   Pure maths, so identical on file:// and http(s). */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const N = 512;

  /** Vertical streak field (wrapping in both axes). */
  function streakField() {
    const f = new Float32Array(N * N);
    const r = P.rng(913);
    for (let k = 0; k < 150; k++) {
      const x0 = Math.floor(r() * N);
      const y0 = Math.floor(r() * N);
      const w = 1 + Math.floor(r() * 5);
      const len = 30 + r() * 260;
      const amp = 0.25 + r() * 0.75;
      for (let t = 0; t < len; t++) {
        const fade = Math.pow(1 - t / len, 1.6) * amp;
        const y = (y0 + t) % N;
        for (let d = 0; d < w; d++)
          f[y * N + ((x0 + d) % N)] += fade * (d === 0 || d === w - 1 ? 0.6 : 1);
      }
    }
    return f;
  }

  /** For every texel along one side: its cell, the next cell and the smooth step between them, `period` cells a side. */
  function cellsOf(period) {
    const cells = { a: new Uint16Array(N), b: new Uint16Array(N), f: new Float64Array(N) };
    for (let i = 0; i < N; i++) {
      const x = (i / N) * period;
      const xi = Math.floor(x);
      const f = x - xi;
      cells.a[i] = xi % period;
      cells.b[i] = (xi + 1) % period;
      cells.f[i] = f * f * (3 - 2 * f);
    }
    return cells;
  }

  /** Add one octave of the noise lattice `g` to the whole tile. */
  function addOctave(out, g, period, amp) {
    const { a, b, f } = cellsOf(period);
    for (let y = 0; y < N; y++) {
      const [top, low, fy] = [a[y] * 256, b[y] * 256, f[y]];
      for (let x = 0; x < N; x++) {
        const fx = f[x];
        const up = g[top + a[x]] * (1 - fx) + g[top + b[x]] * fx;
        const down = g[low + a[x]] * (1 - fx) + g[low + b[x]] * fx;
        out[y * N + x] += amp * (up * (1 - fy) + down * fy);
      }
    }
  }

  /** Fractal sum of `oct` periodic octaves, the first of `base` cells a side, for the whole tile. */
  function field(seed, base, oct) {
    const r = P.rng(seed);
    const g = new Float32Array(256 * 256).map(() => r());
    const out = new Float64Array(N * N);
    for (let i = 0; i < oct; i++) addOctave(out, g, base * 2 ** i, 0.5 ** (i + 1));
    const whole = 1 - Math.pow(0.5, oct);
    for (let i = 0; i < out.length; i++) out[i] /= whole;
    return out;
  }

  /** Fill the RGBA bytes, in steps. */
  function* fill(data, streaks) {
    yield;
    const macro = field(11, 4, 4);
    yield;
    const fine = field(23, 16, 3);
    yield;
    const wet = field(37, 3, 3);
    yield;
    const sp = P.rng(5);
    const byte = (v) => Math.round(Math.min(1, v) * 255);
    for (let k = 0; k < N * N; k++) {
      const i = k * 4;
      const speck = sp() < 0.04 ? sp() * 0.2 : 0.1;
      data[i] = byte(Math.max(0, (macro[k] - 0.5) * 1.6 + 0.5));
      data[i + 1] = byte(streaks[k] * 0.7);
      data[i + 2] = byte(fine[k] * 0.8 + speck);
      data[i + 3] = byte(wet[k]);
    }
  }

  let cached = null;
  /** The shared grunge texture (built once), in steps: a generator that returns it. */
  function* texture() {
    if (cached) return cached;
    const data = new Uint8Array(N * N * 4);
    yield* fill(data, streakField());
    const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    t.name = "kqGrunge";
    cached = t;
    return t;
  }

  P.Grunge = { texture };
})((window.KQ = window.KQ || {}));
