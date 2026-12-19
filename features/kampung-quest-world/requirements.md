# PLAY-018 — Kampung Quest: a bigger world and more to do

Owner request (2026-12-19): make the playable area about 2x larger in both cities with no invisible box at the old
edge, so the player can cross towns for missions, and make missions, animations and interactions far less fixed.
Choices made by the owner: Singapore gets a **town centre**; Makkah extends along the **Mina / Arafat road**.
Feature tier: Standard. Panels: technical tests only (owner skips the product panel).

## Acceptance criteria

### W — world size

- **W1** Each city's walkable area is at least 2x today's (kampung 144 x 144 m; Makkah x -310..125, z -225..135).
- **W2** The old edge has no wall: the hero walks, rides and drives straight into the new ground. Only the new outer
  edge stops the hero, and it is dressed (skyline, hills, sea or desert) so it never reads as an invisible box.
- **W3** The radar, full map, Places list and Go here cover the new districts (roads drawn, new places listed).
- **W4** Cars, the bus, the crowd, NPCs and world events work in the new districts (no hard-coded 70 m ends).

### S — Singapore town centre

- **S1** A connected town centre district: MRT station (enterable concourse or platform with a train arriving),
  a mall (enterable ground floor with shops), a public library (enterable), a bazaar street (Ramadan-bazaar style
  stalls, food), plus a park connector linking it to the kampung.
- **S2** Bus 21 runs to the town centre with a stop there; the MRT can take the hero between the kampung station and
  the town centre (a short ride scene), as a fast way across.

### M — Makkah east road

- **M1** Mina (tent city), the Jamarat, Muzdalifah and Arafat (Jabal al-Rahmah) sit **east** of the Haram along one
  road, in the true order Haram -> Mina -> Muzdalifah -> Arafat, scaled to be walkable / rideable.
- **M2** The old western zones become desert outskirts (camel yard and oasis stay); missions and the tawaf guide
  that point at the moved sites still work.
- **M3** Religious accuracy rules hold (modest dress, men in ihram bare-headed, no depiction of the Prophet,
  respectful behaviour at the sites).

### P — playability

- **P1** At least 12 new missions per city (24+ total), many spanning districts, using new step kinds where useful
  (e.g. ride the MRT / bus, timed deliveries, find-the-item, help-carry, photograph a set, cook / serve, guide a
  pilgrim). Missions unlock across the day so there is always something new.
- **P2** New interactions with animations in the new places (e.g. tap MRT gate, ride escalator, browse a stall,
  buy and eat bazaar food, borrow a book and read, throw pebbles at the Jamarat with a counted animation, stand in
  dua at Arafat, rest in a Mina tent).
- **P3** NPCs in the new districts do varied things (shoppers, commuters, stall keepers, pilgrims) — not only stand.

### Q — quality

- **Q1** < 400 draw calls on the low tier at phone frustum anywhere (AC-14 sweep covers new POIs); boot time on the
  first frame does not grow (new districts build after the first frame via `G.Defer` or on approach).
- **Q2** All existing specs and `npm run test:kq` stay green; new specs cover W, S, M and P.
- **Q3** Screenshots of each new district and mission are shared with the owner during the build.
