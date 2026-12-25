# Notes: causes found

- **Radar:** the route existed but was drawn on the full map only; off the radar the target was an arrow of the same shape as the hero.
- **Paths:** 4 places in Madinah had no way at all in the walk graph (the townspeople never need them). `Sim.Nav.mend` adds the missing links once per world (17 to 41 ms measured in the dev container).
- **Wardrobe on phones:** header, tabs and the "My looks" row did not scroll, which left 78 px (360 x 560) for the outfits. The looks scroll with them now.
- **Visit card on small phones:** 66 px were left for the words.
- **Mat:** it was 1.2 cm thick and the mosque's carpet lies 1.2 cm above the floor, so both were at the same height. Road paint and paving are also drawn pulled toward the camera (`polygonOffset` up to -4), which beats 1.2 cm from a few metres away.
