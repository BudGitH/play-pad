// Shared by the specs of the two new towns (PLAY-036): play a mission by following its arrow.
/** Page side: do mission `id` the way the arrow leads, telling each thing done; where the arrow led to nothing. */
export function followArrow(id) {
  const G = window.KQ.Game;
  const { missions } = G.S.sim;
  const bad = [];
  G.MissionFlow.accept(window.KQ.Sim.MISSIONS_FLEX.find((m) => m.id === id));
  for (let i = 0; i < 30 && missions.progress(); i += 1) {
    const o = missions.progress().options[0];
    const at = G.MissionFlow.targetPos();
    if (!at) bad.push(o.type + " " + o.target);
    else
      window.__kq.place(
        at.x,
        at.z - (o.type === "talk" || o.type === "deliver" ? 1.1 : 0),
        0,
        true,
      );
    if (["talk", "deliver"].includes(o.type)) G.MissionFlow.talk(G.S.npcs.byId[o.target]);
    else window.__kq.notify({ type: o.type, target: o.target, item: o.item });
    window.__kq.step(200, true);
  }
  const over = !missions.progress();
  for (let i = 0; i < 20 && !G.Party.debug().open; i += 1) {
    document.querySelector(".kq-bubble-actions .primary")?.click();
    window.__kq.step(100, true);
  }
  const party = G.Party.debug().open;
  document.querySelector(".kq-party-acts .primary")?.click();
  window.__kq.step(500, true);
  return { bad, over, party };
}
