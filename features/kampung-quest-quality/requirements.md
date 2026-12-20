# Kampung Quest — quality & realism pass (PLAY-018)

**Tier:** Standard · **Personas:** kids 6-12 on a phone in landscape, parent co-player · **Date:** 2026-12-20
Owner feedback (phone screenshots, 2026-12-20): hovering items, clipping interiors, a crude MRT, crude humanoids,
NPCs sitting on bushes / grass, an odd bush at the HDB entrance, stretched cards in landscape, no auto-rotate,
the screen sleeps on the phone's own timer.

## Acceptance criteria

- AC1 **Grounded props** — no world prop floats: every static prop rests on the surface under it (≤ 3 cm gap) or is mounted on a wall/ceiling by design.
- AC2 **No clipping interiors** — mosque wudu area, bus, MRT carriage, homes: no prop penetrates a wall / another prop by more than 2 cm; figures do not pass through furniture.
- AC3 **MRT realism** — the station follows a Singapore elevated MRT station (stylised): concourse with fare gates, a real escalator (truss, side panels, handrails, landings, comb plates), platform with screen doors and canopy, a train with correct proportions.
- AC4 **Moving escalator** — escalator treads animate in their direction of travel; a hero standing on the up escalator is carried up (and on the down one, down) without walking.
- AC5 **Humanoids** — NPC and hero bodies have proportioned limbs, joints that do not show gaps or spikes when posed.
- AC6 **Sensible seating** — no NPC sits anywhere that is not a real seat (bench, stool, chair, bed edge, ledge marked as a seat); never on bushes, grass, planters.
- AC7 **HDB entrance** — no shrub blocks or sits in the walk-in line of an HDB void deck; planting sits in proper planter boxes beside the path.
- AC8 **Landscape cards** — in phone landscape the guided cards (wudu, prayer, ritual) are width-capped (≤ ~560 px) and do not stretch edge to edge; the scene stays visible.
- AC9 **Auto-rotate** — the game follows device rotation (no orientation lock; layout re-fits on rotation).
- AC10 **Idle screen-off** — while playing, the screen is kept on (Screen Wake Lock) and released after 60 s with no input, letting the phone sleep; any input re-acquires it. Paused / hidden tab releases it.

## Out of scope

Product validation (Phase 5) — skipped at the owner's request.

## Added 2026-12-20 (owner + kids)

- AC11 **No pacing** — idle NPCs (home family above all) settle and stay put; no back-and-forth oscillation.
- AC12 **Watch TV together** — at home the hero can sit on the sofa (Makkah: majlis) with the family facing an animated TV; the family joins without clipping.
- AC13 **Parent cooks** — the hero can ask a parent to cook; the parent cooks in the kitchen, then the family eats the free home meal together. Works with 0 coins; offered by the Action control when Hungry at home.
- AC14 **Wardrobe** — switching characters never leaves the previous rig, hair or outfit behind; Cancel restores the earlier look exactly.
- AC15 **Relative scale** — figures and objects share one real-world scale (adult man ≈ 1.70 m, woman ≈ 1.58 m, child 1.15–1.38 m; counter 0.90 m, table 0.75 m, seat 0.45 m, door ≈ 2.1 m, pot ≈ 0.25 m). No prop is out of proportion to the people using it.
