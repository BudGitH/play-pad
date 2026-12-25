/* ============================================================================
 * FILE: crowd-body.js
 * PURPOSE: The people of the crowd as instanced, skinned bodies: their geometry, the shader that poses and colours
 *          them, and the hidden rig of each body that works out the poses.
 * BUSINESS CONTEXT: features/kampung-quest-villagers/requirements.md (AC-11): a hundred people in the street, in the
 *   neighbours' style, for about twenty draw calls.
 * HOW IT WORKS: each body of crowd-cast.js is one thinned mesh (crowd-body-data.js) and one hidden villager rig, so
 *   the crowd walks, prays and sits with exactly the poses of the neighbours. A pose becomes 16 bone matrices
 *   (the 15 of the kit and one for what is on the head); crowd-kit.js writes them into a small picture, one row per
 *   person, and the vertex shader reads its row. Two vec4 per instance carry the colours, face, print and girth.
 * DEPENDENCIES: crowd-cast.js, crowd-body-data.js, crowd-paint.js, folk-builds.js, villager-rig.js, animator.js,
 *   THREE (r147). Loaded after folk-cast.js; crowd-kit.js reaches it at run time. Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const BONES = 16;
  const HEAD_BONE = 15;
  /** Texels per row of the bone picture: three per bone. */
  const WIDTH = BONES * 3;
  /** Body parts whose place the props and the bags need, in the order of the kit's slots. */
  const SLOTS =
    "hips legL legR kneeL kneeR torso head head armL armR foreL foreR handL handR".split(" ");
  /** What a zone is coloured by, and how bright: [class, gain]. Classes are read in the shader. */
  const CLASS = { skin: 0, top: 1, low: 2, head: 3, hair: 4, shoe: 5, white: 6, dark: 7 };
  Object.assign(CLASS, { arm: 8, shin: 9, face: 10, print: 11, sleeve: 12 });
  const ZONE = {
    skin: ["skin", 1],
    ear: ["skin", 0.96],
    face: ["face", 1],
    top: ["print", 1],
    sleeve: ["sleeve", 1],
    trim: ["top", 0.72],
    over: ["top", 0.97],
    low: ["low", 1],
    low2: ["low", 0.74],
    hair: ["hair", 1],
    acc2: ["hair", 1],
    tie: ["hair", 0.6],
    hat: ["head", 1],
    hat2: ["head", 0.8],
    sole: ["shoe", 0.7],
    strap: ["shoe", 1],
    dark: ["dark", 1],
    arm: ["arm", 1],
    shin: ["shin", 1],
  };
  /** The belly of a stout person: its height as a share of the way from hip to neck, its spread (m). */
  const BELLY = [0.22, 0.15];

  // ---------- meshes ----------
  const opened = {};
  /** A packed mesh as plain arrays, the way VillagerMesh.compose returns them. */
  function open(group, id) {
    const key = group + ":" + id;
    if (opened[key]) return opened[key];
    const K = F.CrowdBodyData;
    const d = K[group][id];
    const un = F.VillagerMesh.unpack;
    const q = un(d.p, Uint16Array);
    const zone = Array.from(un(d.z, Uint8Array));
    const m = {
      position: Array.from(q, (v, i) => K.lo[i % 3] + (v / 65535) * (K.hi[i % 3] - K.lo[i % 3])),
      normal: Array.from(un(d.q, Int8Array), (v) => v / 127),
      uv: Array.from(un(d.uv, Uint16Array), (v) => v / 65535),
      zone: zone.map((z) => z & 127),
      hung: zone.map((z) => z >> 7),
      light: Array.from(un(d.l, Uint8Array), (v) => v / 255),
      bones: Array.from(un(d.b, Uint8Array)),
      shares: Array.from(un(d.w, Uint8Array)),
      index: Array.from(un(d.t, Uint16Array)),
    };
    opened[key] = m;
    return m;
  }

  /** A soft band of light round the crown of a head of hair. */
  function sheen(m, i) {
    const band = Math.exp(-(((m.normal[i * 3 + 1] - 0.55) / 0.26) ** 2));
    return 0.85 + 0.9 * band;
  }

  /** Per corner: half the light, how a skirt hangs, the belly, the colour class (all 0..1). */
  function looksOf(m, hang, waist) {
    const out = new Uint8Array(m.zone.length * 4);
    const names = F.CrowdBodyData.zones;
    m.zone.forEach(function (z, i) {
      const [cls, gain] = ZONE[names[z]] || ["white", 1];
      const light = (0.12 + 0.88 * m.light[i]) * gain * (cls === "hair" ? sheen(m, i) : 1);
      const y = m.position[i * 3 + 1];
      const front = Math.max(0, Math.min(1, (m.position[i * 3 + 2] + 0.02) / 0.1));
      const belly = waist ? Math.exp(-(((y - waist) / BELLY[1]) ** 2)) * front : 0;
      out[i * 4] = Math.min(255, Math.round(light * 127));
      out[i * 4 + 1] = Math.round((hang ? hang[i][0] : 0) * 255);
      out[i * 4 + 2] = Math.round(belly * 255);
      out[i * 4 + 3] = CLASS[cls];
    });
    return out;
  }

  /** The three strongest shares of each corner, adding up to the whole: the fourth is a trace and costs as much. */
  function threeShares(shares) {
    const out = new Uint8Array(shares);
    for (let i = 0; i < out.length; i += 4) {
      const sum = out[i] + out[i + 1] + out[i + 2];
      out[i + 1] = Math.round((out[i + 1] * 255) / sum);
      out[i + 2] = Math.round((out[i + 2] * 255) / sum);
      out[i] = 255 - out[i + 1] - out[i + 2];
      out[i + 3] = 0;
    }
    return out;
  }

  /** The instanced geometry of a mesh; `person` = its hidden rig (none for a head piece). */
  function geometry(m, person) {
    const J = person && person.rig.villager.J;
    const hang = person && F.villagerHang(m, J);
    const waist = J && J.legL[1] + BELLY[0] * (J.head[1] - J.legL[1]);
    const n = m.zone.length;
    const g = new THREE.BufferGeometry();
    const bones = person ? new Uint8Array(m.bones) : new Uint8Array(n * 4).fill(HEAD_BONE);
    g.setAttribute("position", new THREE.Float32BufferAttribute(m.position, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(m.normal, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(m.uv, 2));
    g.setAttribute("aBone", new THREE.BufferAttribute(bones, 4));
    g.setAttribute("aShare", new THREE.BufferAttribute(threeShares(m.shares), 4, true));
    g.setAttribute("aLook", new THREE.BufferAttribute(looksOf(m, hang, waist), 4));
    const seat = new Float32Array(n * 2);
    if (person && person.skirt) hang.forEach((h, i) => seat.set([h[1], h[2]], i * 2));
    g.setAttribute("aSeat", new THREE.BufferAttribute(seat, 2));
    g.setIndex(m.index);
    return g;
  }

  // ---------- the hidden rigs ----------
  const people = {};
  /** One body of the crowd: { id, rig, skirt } with its hidden rig, built on first use. */
  function person(id) {
    if (people[id]) return people[id];
    const B = F.CrowdCast.BODIES[id];
    const key = "crowd_" + id;
    F.VillagerBuilds[key] = F.folkBuild(B.kind, B.own);
    const spec = { id: key, name: "", skin: "#ffffff", face: {}, scale: 1 };
    spec.skirt = B.skirt ? { upper: "#ffffff" } : null;
    spec.head = { type: "villager", human: true };
    spec.villager = { build: key, wear: B.wear, mesh: open("bodies", id) };
    const rig = F.build(spec).userData.rig;
    people[id] = { id, rig, skirt: Boolean(B.skirt), hats: {}, contours: {} };
    return people[id];
  }

  /** The hidden rig of the body an outfit is worn on (seats and beds are fitted to it). */
  const rigFor = (o, kid) =>
    person(F.CrowdCast.bodyOf(kid === undefined ? o : Object.assign({}, o, { kid }))).rig;

  /** Takes a head piece, drawn on the man's head, to the head of another body: stretched to its height. */
  function hatFit(p) {
    if (p.hatFit) return p.hatFit;
    const man = person("tee").rig;
    const tall = (rig) => rig.villager.J.head && F.VillagerBuilds[rig.spec.id].y;
    const span = (rig) => tall(rig)[6] - tall(rig)[5];
    const wide = p.rig.villager.headScale / man.villager.headScale;
    p.hatFit = new THREE.Matrix4()
      .makeScale(1, span(p.rig) / span(man) / wide, 1)
      .multiply(man.villager.inverses[F.VillagerKit.bones.indexOf("head")]);
    return p.hatFit;
  }

  /** The outline of a head with its hat on, for the prayer postures (the forehead rests on the floor, not the hat in it). */
  function contour(p, hat) {
    const key = hat || "";
    if (p.contours[key]) return p.contours[key];
    // a head cloth hangs down the back: it folds under the forehead instead of holding the head up
    if (!hat || hat === "ghutra") return (p.contours[key] = p.rig.villager.contour);
    const g = new THREE.BufferGeometry();
    const m = open("pieces", hat);
    g.setAttribute("position", new THREE.Float32BufferAttribute(m.position, 3));
    g.applyMatrix4(hatFit(p));
    const own = p.rig.villager.parts.head.attributes.position.array;
    const all = Array.from(g.attributes.position.array).concat(Array.from(own));
    g.setAttribute("position", new THREE.Float32BufferAttribute(all, 3));
    return (p.contours[key] = F.headContour(g, false));
  }

  const tmp = new THREE.Matrix4();
  /** Write a matrix as three rows of four. */
  function rows(out, at, e) {
    for (let r = 0; r < 3; r += 1)
      for (let c = 0; c < 4; c += 1) out[at + r * 4 + c] = e[c * 4 + r];
  }

  /**
   * One pose of one body: { parts: 14 part matrices, bones: 16 bones as 3 x 4, mode } in the figure's own space.
   * mode: how a skirt hangs (0 standing, 1 walking, 2 seated, 3 kneeling).
   */
  function pose(id, name, phase, hat) {
    const p = person(id);
    const { rig } = p;
    const fn = F.POSES[name];
    const back = Boolean(fn && fn.capBack);
    rig.dims.headContour = contour(p, back ? hat : null);
    F.pose(rig, name, phase, 1);
    rig.group.updateMatrixWorld(true);
    const out = { parts: new Float32Array(SLOTS.length * 16), bones: new Float32Array(BONES * 12) };
    SLOTS.forEach((k, i) => out.parts.set(rig[k].matrixWorld.elements, i * 16));
    F.VillagerKit.bones.forEach(function (k, i) {
      rows(
        out.bones,
        i * 12,
        tmp.multiplyMatrices(rig[k].matrixWorld, rig.villager.inverses[i]).elements,
      );
    });
    tmp.copy(rig.head.matrixWorld);
    rows(out.bones, HEAD_BONE * 12, tmp.multiply(hatFit(p)).elements);
    const L = rig.villager;
    const worn = rig.villagerBody.geometry;
    out.mode = Math.max(0, [L.geo, L.stride, L.seated, L.knelt].indexOf(worn));
    return out;
  }

  // ---------- the shader ----------
  const HEAD_GLSL = `
    attribute vec4 aBone; attribute vec4 aShare; attribute vec4 aLook; attribute vec2 aSeat;
    attribute vec4 iTint; attribute vec4 iWear;
    uniform highp sampler2D uBones; uniform float uRows;
    varying vec3 vTint; varying vec3 vCell;
    float bitsOf(float v, float from, float n) { return mod(floor(v / from + 0.0001), n); }
    vec3 hexOf(float v) {
      vec3 c = vec3(floor(v / 65536.0), bitsOf(v, 256.0, 256.0), mod(v, 256.0)) / 255.0;
      return pow(c, vec3(2.2));
    }
    vec4 texelOf(float bone, float k) {
      return texture2D(uBones, vec2((bone * 3.0 + k + 0.5) / ${WIDTH}.0, (iWear.w + 0.5) / uRows));
    }
    void addBone(float bone, float w, inout vec4 a, inout vec4 b, inout vec4 c) {
      if (w <= 0.0) return;
      a += w * texelOf(bone, 0.0); b += w * texelOf(bone, 1.0); c += w * texelOf(bone, 2.0);
    }
    // choose the packed colour first and unpack it once: this runs for every corner of every person
    vec3 tintOf(float k, float code) {
      if (k == 5.0 && bitsOf(code, 1024.0, 2.0) > 0.5) return hexOf(iTint.x); // shoes off: skin
      if (k == 5.0) return vec3(0.045, 0.026, 0.018);
      if (k == 6.0) return vec3(0.9);
      if (k == 7.0) return vec3(0.012);
      float c = iTint.x;
      if (k == 1.0 || k > 10.5 || (k == 8.0 && bitsOf(code, 256.0, 2.0) > 0.5)) c = iTint.y;
      else if (k == 2.0 || (k == 9.0 && bitsOf(code, 512.0, 2.0) > 0.5)) c = iTint.z;
      else if (k == 3.0) c = iTint.w;
      else if (k == 4.0) c = iWear.x;
      return hexOf(c);
    }
    vec3 cellOf(float k, float code) {
      vec2 grid = vec2(COLS, ROWS);
      vec2 at = clamp(uv, 0.006, 0.994);
      if (k == 10.0) {
        float f = mod(code, 8.0);
        return vec3((at + vec2(mod(f, 4.0), grid.y - 1.0 - floor(f / 4.0))) / grid, 1.0);
      }
      float p = bitsOf(code, 8.0, 8.0);
      if (k < 10.5 || p < 0.5) return vec3(0.0);
      if (k == 12.0) at *= vec2(0.28, 0.79);
      return vec3((at + vec2(p, 0.0)) / grid, 1.0);
    }`;
  const SKIN_GLSL = `
    vec4 ba = vec4(0.0); vec4 bb = vec4(0.0); vec4 bc = vec4(0.0);
    float mode = bitsOf(iWear.y, 64.0, 4.0);
    float free = mode == 1.0 ? aLook.y / 255.0 : 0.0;
    vec3 legs = step(0.5, aBone.xyz) * step(aBone.xyz, vec3(6.5)); // a hung skirt follows the hips instead
    vec3 share = aShare.xyz * (1.0 - legs * free);
    addBone(aBone.x, share.x, ba, bb, bc);
    addBone(aBone.y, share.y, ba, bb, bc);
    addBone(aBone.z, share.z, ba, bb, bc);
    addBone(0.0, dot(aShare.xyz, legs) * free, ba, bb, bc);
    vec3 up = vec3(equal(aBone.xyz, vec3(8.0))) + vec3(equal(aBone.xyz, vec3(15.0)));
    float headed = dot(aShare.xyz, up);
    vec3 objectNormal = vec3(dot(ba.xyz, normal), dot(bb.xyz, normal), dot(bc.xyz, normal));`;
  const PLACE_GLSL = `
    vec4 bent = vec4(position, 1.0);
    if (mode > 1.5) bent.z += mode < 2.5 ? aSeat.x : aSeat.y;
    bent.z += max(0.0, iWear.z - 1.05) * 0.75 * aLook.z / 255.0;
    // a stout body is wider, its head is not
    bent.xz /= mix(1.0, iWear.z, min(1.0, headed));
    vec3 transformed = vec3(dot(ba, bent), dot(bb, bent), dot(bc, bent));
    vTint = tintOf(aLook.w, iWear.y) * (aLook.x / 127.0);
    vCell = cellOf(aLook.w, iWear.y);`;
  const PAINT_GLSL = `
    vec4 diffuseColor = vec4(vTint, opacity);
    if (vCell.z > 0.5) {
      vec4 ink = texture2D(uPaint, vCell.xy);
      vec3 seen = pow(vTint, vec3(1.0 / 2.2)) * (1.0 - ink.a) + ink.rgb;
      diffuseColor.rgb = pow(seen, vec3(2.2));
    }`;

  /** The satin material of the crowd; `bones` = the picture crowd-kit.js writes the poses into. */
  function material(bones, envMap) {
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0 });
    if (envMap) Object.assign(mat, { envMap, envMapIntensity: 0.2 });
    mat.name = "kq-crowd";
    const paint = F.CrowdPaint.texture(F.VillagerBuilds[person("tee").rig.spec.id]);
    const { COLS, ROWS } = F.CrowdPaint;
    const head = HEAD_GLSL.replace("COLS", COLS.toFixed(1)).replace("ROWS", ROWS.toFixed(1));
    mat.onBeforeCompile = function (s) {
      Object.assign(s.uniforms, {
        uBones: { value: bones },
        uRows: { value: bones.userData.rows },
        uPaint: { value: paint },
      });
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\n" + head)
        .replace("#include <beginnormal_vertex>", SKIN_GLSL)
        .replace("#include <begin_vertex>", PLACE_GLSL);
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform sampler2D uPaint; varying vec3 vTint; varying vec3 vCell;",
        )
        .replace("vec4 diffuseColor = vec4( diffuse, opacity );", PAINT_GLSL);
    };
    mat.customProgramCacheKey = () => "kq-crowd";
    return mat;
  }

  F.CrowdBody = { BONES, WIDTH, open, geometry, person, rigFor, pose, material };
})((window.KQ = window.KQ || {}));
