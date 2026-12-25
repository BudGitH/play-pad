/* Kampung Quest — what the displays of the MRT line say (KQ.WorldParts.CentreTrainScreens): over every door and across
   the ceiling of the train the next station with its code, on the cabs where the train goes, on the platforms how long
   until it comes. One small canvas for all of them, drawn again only when a line changes; one mesh in the train and one
   on the platforms. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const [W, H] = [1024, 512];
  const FONT = '"Trebuchet MS", "Segoe UI", Arial, sans-serif';
  const [GREEN, AMBER, WHITE, DARK] = ["#8df06a", "#ffb03a", "#f4f7f8", "#0b0e13"];
  /** Where each picture lies on the canvas: x, y, w, h. */
  const AREA = {
    cross: [0, 0, 640, 104],
    door: [0, 104, 448, 104],
    cab: [0, 208, 416, 104],
    boards: [
      [640, 0, 320, 192],
      [640, 192, 320, 192],
      [0, 312, 320, 192],
      [320, 312, 320, 192],
    ],
  };

  /** One quad of a merged card mesh: its middle, the way it looks (n), its up direction, size and picture. */
  function card(out, c, n, up, w, h, area) {
    const r = new THREE.Vector3().crossVectors(up, n);
    const [ax, ay, aw, ah] = area;
    const u = [(ax + 1) / W, (ax + aw - 1) / W];
    const v = [1 - (ay + ah - 1) / H, 1 - (ay + 1) / H];
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ].forEach(function ([i, j]) {
      const p = c
        .clone()
        .addScaledVector(r, (i - 0.5) * w)
        .addScaledVector(up, (j - 0.5) * h);
      out.pos.push(p.x, p.y, p.z);
      out.uv.push(u[i], v[j]);
    });
  }

  const vec = (x, y, z) => new THREE.Vector3(x, y, z);

  /** The display over door `d` of a car on side `s`: it lies in the slope between wall and ceiling. */
  function overDoor(out, x, s) {
    const n = vec(0, -0.633, -s * 0.774);
    card(out, vec(x, 2.713, s * 1.29), n, vec(0, 0.774, -s * 0.633), 0.86, 0.19, AREA.door);
  }

  /** The line's end on a cab, behind the slope of its windscreen (e = which way the cab looks). */
  function onCab(out, x, e) {
    const at = vec(x + e * 5.13, 3.1, 0);
    card(out, at, vec(e * 0.832, 0.555, 0), vec(-e * 0.555, 0.832, 0), 0.92, 0.23, AREA.cab);
  }

  /** The cards of the train: two across every car's ceiling, one over each door, one on each cab. */
  function trainCards(out) {
    const C = P.CentreTrainCar;
    const up = vec(0, 1, 0);
    C.TRAIN.forEach(function (car) {
      [-1, 1].forEach(function (e) {
        card(out, vec(car.x + e * 0.066, 2.8, 0), vec(e, 0, 0), up, 0.9, 0.146, AREA.cross);
        C.DOORS.forEach((d) => overDoor(out, car.x + d, e));
      });
      if (car.end) onCab(out, car.x, Math.sign(car.x));
    });
  }

  /** The cards of the hanging boards, both faces ({ x, y, z, i }: its hook and its station; ahead = it looks along z). */
  function boardCards(out, boards) {
    boards.forEach((b) =>
      [-1, 1].forEach(function (e) {
        const n = b.ahead ? vec(0, 0, e) : vec(e, 0, 0);
        const at = vec(b.x, b.y - 0.875, b.z).addScaledVector(n, 0.106);
        card(out, at, n, vec(0, 1, 0), 1.16, 0.69, AREA.boards[b.i]);
      }),
    );
  }

  /** One unlit mesh from cards. */
  function meshOf(tex, name, fill) {
    const out = { pos: [], uv: [] };
    fill(out);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(out.pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(out.uv, 2));
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    mesh.name = name;
    mesh.castShadow = false;
    return mesh;
  }

  /** Words that shrink to fit; returns the width used. */
  function words(c, text, x, y, px, max, ink, align) {
    let s = px;
    c.fillStyle = ink;
    c.textAlign = align || "left";
    do c.font = "700 " + s + "px " + FONT;
    while (c.measureText(text).width > max && (s -= 2) > 14);
    c.fillText(text, x, y);
    return Math.min(max, c.measureText(text).width);
  }

  /** The green plate with a station's code. */
  function code(c, text, x, y, h) {
    c.fillStyle = "#1fa84c";
    c.fillRect(x, y - h / 2, h * 2, h);
    words(c, text, x + h, y + 1, h * 0.68, h * 1.8, WHITE, "center");
    return h * 2;
  }

  /** The two pictures inside the train: "Next | code | name", or the station it stands at. */
  function inside(c, s) {
    const lead = s.at ? "This is" : "Next";
    const used = words(c, lead, 18, 52, 44, 180, WHITE);
    const x = 36 + used + code(c, s.stop.code, 28 + used, 52, 56);
    words(c, s.stop.name, x + 8, 52, 54, 560 - x, GREEN);
    if (!s.at) words(c, s.dir > 0 ? "\u25B6" : "\u25C0", 612, 52, 40, 60, GREEN, "center");
    words(c, s.stop.name, 24 + code(c, s.stop.code, 14, 156, 52), 156, 50, 310, GREEN);
  }

  /** The board of one platform. */
  function board(c, s, st, [x, y, w]) {
    words(c, "To " + s.last, x + 14, y + 34, 30, w - 28, WHITE);
    c.fillStyle = "#2b3038";
    c.fillRect(x + 10, y + 62, w - 20, 3);
    words(
      c,
      st.line,
      x + w / 2,
      y + 122,
      62,
      w - 28,
      st.line === "Arriving" ? AMBER : GREEN,
      "center",
    );
  }

  /** Draw every display for state `s`: { at, dir, stop, last, boards: [{ line }] }. */
  function draw(c, s) {
    c.fillStyle = DARK;
    c.fillRect(0, 0, W, H);
    c.textBaseline = "middle";
    inside(c, s);
    words(c, s.last, 208, 262, 66, 390, AMBER, "center");
    s.boards.forEach((st, i) => board(c, s, st, AREA.boards[i]));
  }

  /**
   * Make the displays. boards: where the platforms' boards hang ({ x, y, z, i }).
   * @returns { train, platform (meshes), text() (what they say, as JSON), show(state) }
   */
  function create(boards) {
    const canvas = P.Canvas.canvas(W, H);
    const c = canvas.getContext("2d");
    const tex = P.Canvas.tex(canvas, true);
    let last = "";
    return {
      train: meshOf(tex, "mrtTrainScreens", trainCards),
      platform: meshOf(tex, "mrtTrainBoards", (out) => boardCards(out, boards)),
      text: () => last,
      show(state) {
        const key = JSON.stringify(state);
        if (key === last) return;
        last = key;
        draw(c, state);
        tex.needsUpdate = true;
      },
    };
  }

  P.CentreTrainScreens = { create };
})((window.KQ = window.KQ || {}));
