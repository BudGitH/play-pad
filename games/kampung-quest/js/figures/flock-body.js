/* ============================================================================
 * FILE: flock-body.js
 * PURPOSE: Draws the roosters and geese (KQ.Figures.Flock): all roosters are one instanced mesh, all geese another, so
 *          the whole gang costs two draw calls (and two in the shadow pass, or one for round shadows on the low tier).
 * BUSINESS CONTEXT: features/kampung-quest-flock/requirements.md (AC-F14, F15).
 * HOW IT WORKS: like the crowd (crowd-body.js): flock-pose.js writes each bird's 16 bones into one row of a small picture
 *   and the vertex shader reads its row. Colours are painted per corner, the shade between the feathers in them.
 * DEPENDENCIES: THREE (r147), flock-data.js (fetched late, KQ.Files), flock-pose.js, villager-mesh.js (unpack). Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const KINDS = ["rooster", "goose"];
  const WIDTH = 48; // texels a row: three per bone
  /** The cell in which the corners become one for the low and middle tiers (of a bird 1 high). */
  const CELL = 0.034;

  const HEAD = `
    attribute vec3 aBone; attribute vec3 aShare; attribute float iRow;
    uniform highp sampler2D uBones; uniform float uRows;
    vec4 texelOf(float bone, float k) {
      return texture2D(uBones, vec2((bone * 3.0 + k + 0.5) / ${WIDTH}.0, (iRow + 0.5) / uRows));
    }
    vec4 boneRow(float k) {
      return aShare.x * texelOf(aBone.x, k) + aShare.y * texelOf(aBone.y, k) + aShare.z * texelOf(aBone.z, k);
    }`;
  const ROWS = "vec4 ba = boneRow(0.0); vec4 bb = boneRow(1.0); vec4 bc = boneRow(2.0);";
  const NORMAL = `${ROWS}
    vec3 objectNormal = vec3(dot(ba.xyz, normal), dot(bb.xyz, normal), dot(bc.xyz, normal));`;
  const PLACE = `vec4 rest = vec4(position, 1.0);
    vec3 transformed = vec3(dot(ba, rest), dot(bb, rest), dot(bc, rest));`;

  /** Give a material the bones. `lit`: it needs normals and the painted colours. */
  function skinned(mat, uniforms, lit) {
    mat.onBeforeCompile = function (s) {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\n" + HEAD);
      if (!lit) {
        s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", ROWS + PLACE);
        return;
      }
      s.vertexShader = s.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute vec3 aCol; attribute float iTone; varying vec3 vCol;",
        )
        .replace("#include <beginnormal_vertex>", NORMAL)
        .replace("#include <begin_vertex>", PLACE + "\nvCol = pow(aCol, vec3(2.2)) * iTone;");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vCol;")
        .replace(
          "vec4 diffuseColor = vec4( diffuse, opacity );",
          "vec4 diffuseColor = vec4(vCol, opacity);",
        );
    };
    mat.customProgramCacheKey = () => "kq-flock" + (lit ? "" : "-shade");
    return mat;
  }

  /**
   * The same surface with fewer triangles, for the low and middle tiers: corners in one small cell, of one bone, become one corner.
   * @param {Float32Array} p places, @param {Uint8Array} bone three bones a corner, @param {Uint16Array} tris
   */
  function lighter(p, bone, tris) {
    const seen = new Map();
    const stand = Uint16Array.from({ length: p.length / 3 }, function (_, i) {
      const cell = [0, 1, 2].map((k) => Math.round(p[i * 3 + k] / CELL));
      const key = cell.concat(bone[i * 3]).join();
      if (!seen.has(key)) seen.set(key, i);
      return seen.get(key);
    });
    const out = [];
    for (let i = 0; i < tris.length; i += 3) {
      const [a, b, c] = [stand[tris[i]], stand[tris[i + 1]], stand[tris[i + 2]]];
      if (a !== b && b !== c && c !== a) out.push(a, b, c);
    }
    return new THREE.BufferAttribute(Uint16Array.from(out), 1);
  }

  /** The mesh of a kind out of its packed data. */
  function geometry(kind, most) {
    const d = F.FlockData[kind];
    const un = F.VillagerMesh.unpack;
    const g = new THREE.BufferGeometry();
    const p = Float32Array.from(
      un(d.p, Uint16Array),
      (v, i) => d.lo[i % 3] + (v / 65535) * (d.hi[i % 3] - d.lo[i % 3]),
    );
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute(
      "normal",
      new THREE.BufferAttribute(
        Float32Array.from(un(d.q, Int8Array), (v) => v / 127),
        3,
      ),
    );
    g.setAttribute("aCol", new THREE.BufferAttribute(un(d.c, Uint8Array), 3, true));
    g.setAttribute("aBone", new THREE.BufferAttribute(un(d.b, Uint8Array), 3));
    g.setAttribute("aShare", new THREE.BufferAttribute(un(d.w, Uint8Array), 3, true));
    const full = new THREE.BufferAttribute(un(d.t, Uint16Array), 1);
    g.userData = { full, light: lighter(p, g.attributes.aBone.array, full.array) };
    g.setIndex(full);
    ["iRow", "iTone"].forEach((k) =>
      g.setAttribute(
        k,
        new THREE.InstancedBufferAttribute(new Float32Array(most), 1).setUsage(
          THREE.DynamicDrawUsage,
        ),
      ),
    );
    return g;
  }

  /** The soft round shadow under each bird, for the tier without real ones. */
  function rounds(most) {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const x = c.getContext("2d");
    const light = x.createRadialGradient(16, 16, 2, 16, 16, 16);
    light.addColorStop(0, "rgba(0,0,0,0.5)");
    light.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = light;
    x.fillRect(0, 0, 32, 32);
    const mat = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
    });
    Object.assign(mat, { polygonOffset: true, polygonOffsetFactor: -2 });
    return named(
      new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat, most),
      "rounds",
    );
  }

  /** What every mesh of the flock has in common. */
  function named(mesh, name) {
    mesh.name = "flock-" + name;
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return mesh;
  }

  /**
   * The flock's meshes, added to `scene`; needs KQ.Figures.FlockData.
   * @param {number} most the largest gang, @param {THREE.Texture} envMap the figures' studio reflection
   */
  function create(scene, most, envMap) {
    const data = new Float32Array(WIDTH * 4 * most);
    const bones = new THREE.DataTexture(data, WIDTH, most, THREE.RGBAFormat, THREE.FloatType);
    const uniforms = { uBones: { value: bones }, uRows: { value: most } };
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0 });
    if (envMap) Object.assign(mat, { envMap, envMapIntensity: 0.25 });
    skinned(mat, uniforms, true);
    const shade = skinned(
      new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }),
      uniforms,
      false,
    );
    const kit = { bones, most, mat, meshes: {} };
    KINDS.forEach(function (kind) {
      const mesh = named(new THREE.InstancedMesh(geometry(kind, most), mat, most), kind);
      Object.assign(mesh, { receiveShadow: true, customDepthMaterial: shade });
      kit.meshes[kind] = mesh;
      scene.add(mesh);
    });
    kit.rounds = rounds(most);
    scene.add(kit.rounds);
    return kit;
  }

  const place = new THREE.Matrix4();
  const spot = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  const size = new THREE.Vector3();

  /** Put one bird into its mesh as the next instance. */
  function add(kit, b, row) {
    const mesh = kit.meshes[b.kind];
    F.FlockPose.pose(b, kit.bones.image.data, row * WIDTH * 4);
    place.compose(
      spot.set(b.x, b.y + (b.up || 0), b.z),
      quat.setFromAxisAngle(UP, b.h),
      size.setScalar(b.size),
    );
    mesh.setMatrixAt(mesh.count, place);
    mesh.geometry.attributes.iRow.array[mesh.count] = row;
    mesh.geometry.attributes.iTone.array[mesh.count] = 0.93 + 0.1 * b.seed;
    mesh.count += 1;
    place.compose(spot.set(b.x, b.y + 0.015, b.z), quat, size.setScalar(b.size * 0.75));
    kit.rounds.setMatrixAt(kit.rounds.count, place);
    kit.rounds.count += 1;
  }

  /** Draw these birds (each with x, y, z, h, size, kind, seed); `shadows`: real ones, else the round kind;
   *  `fine`: every triangle (the high tier), else the lighter surface. */
  function draw(kit, birds, { shadows, fine }) {
    const all = [...KINDS.map((k) => kit.meshes[k]), kit.rounds];
    all.forEach((m) => (m.count = 0));
    birds.slice(0, kit.most).forEach((b, i) => add(kit, b, i));
    all.forEach(function (m) {
      m.visible = m.count > 0 && (m !== kit.rounds || !shadows);
      m.castShadow = shadows && m !== kit.rounds;
      m.instanceMatrix.needsUpdate = true;
      const { full, light } = m.geometry.userData;
      if (full) m.geometry.setIndex(fine ? full : light);
      const { iRow, iTone } = m.geometry.attributes;
      if (iRow) iRow.needsUpdate = iTone.needsUpdate = true;
    });
    kit.bones.needsUpdate = birds.length > 0;
  }

  F.Flock = { create, draw, ready: () => Boolean(F.FlockData) };
})((window.KQ = window.KQ || {}));
