# PLAY-028 QA report: ten new villagers

Date 2026-12-22. Two independent reviewers (code; product and culture) read the finished work without running it; the building session ran the tests and the picture checks.

| #   | Sev    | Lens     | Finding                                                                                                                      | Resolution                                                                                        |
| --- | ------ | -------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| 1   | MEDIUM | accuracy | Clothes could change in view on the medium and high tiers (limit 40 m, drawn to 55 / 70 m).                                  | Fixed: only when hidden, not drawn, or behind the camera; tested.                                 |
| 2   | MEDIUM | accuracy | A test on the Action control failed: a villager waiting at a block door took a cast neighbour's place as the nearest target. | Fixed: at home villagers are simply hidden; the doors belong to the cast.                         |
| 3   | MEDIUM | accuracy | In Makkah, Suri, Faiz and Bakri strolled onto the street.                                                                    | Fixed: places moved, strolls refuse asphalt; tested.                                              |
| 4   | MEDIUM | visual   | Skin showed through Bakri's tank and at the backs of shoes; a bag strap sank into the back; robes pinched at the knee.       | Fixed in the kit; looked at from four sides.                                                      |
| 5   | MEDIUM | visual   | Eyes and mouth sat lower than on the sheet (up to 8 cm on Bakri and Samad); jaws too square.                                 | Fixed: a measured face lift and a rounder jaw.                                                    |
| 6   | MEDIUM | culture  | Veer's face read as sly; one line named a patka he was not wearing.                                                          | Fixed: softer brows, new line.                                                                    |
| 7   | LOW    | accuracy | A villager who is not drawn could take one of the four meal slots.                                                           | Fixed.                                                                                            |
| 8   | LOW    | quality  | Dead code; a test title said seven faces for six.                                                                            | Fixed.                                                                                            |
| 9   | LOW    | culture  | Bakri's vest is worn open over a bare chest, as on the owner's sheet.                                                        | Kept; he wears baju melayu for Maghrib and Isyak and a thobe in the holy cities. Owner to decide. |
| 10  | LOW    | visual   | `adi_jersey` and `hadi_batik` share a haircut.                                                                               | Open, `docs/IDEAS.md`.                                                                            |

Compliance: no personal data, no third-party asset, no secrets. The likeness of the reference sheet to an existing series is recorded in `requirements.md`.

## Second round (cast, crowd, boy and girl on the kit; prayer hands)

Two new independent reviewers, read-only (code; product and culture from pictures).

| #   | Sev    | Lens     | Finding                                                                                         | Resolution                                                                                            |
| --- | ------ | -------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 11  | HIGH   | owner    | Palms turned the wrong way in sujud and julus; flat, not tilted, in doa.                        | Fixed for everyone on the kit; palm directions tested (AC-13). Dani is not changed (owner to decide). |
| 12  | HIGH   | culture  | In ruku the hands dangled in front of the knees.                                                | Fixed: solved onto the knees for every body; tested.                                                  |
| 13  | MEDIUM | culture  | In julus the hands hovered over the lap.                                                        | Fixed: solved onto the lap as drawn, also past a big belly.                                           |
| 14  | MEDIUM | accuracy | Every change of clothes left one bone texture on the graphics card.                             | Fixed: the old skeleton is disposed.                                                                  |
| 15  | LOW    | accuracy | The boy and girl kept a dim, constant reflection while everyone else follows day and night.     | Fixed in `loop.js`.                                                                                   |
| 16  | LOW    | accuracy | With a flower hijab, a bag took the colours of the flower.                                      | Fixed: the bag keeps its own.                                                                         |
| 17  | MEDIUM | visual   | The kneeling skirt was lit in jagged stripes.                                                   | Fixed: new normals for the folded cloth.                                                              |
| 18  | MEDIUM | visual   | The flower floated off the girl's hijab.                                                        | Already fixed in the kit; the reviewer saw an older picture.                                          |
| 19  | MEDIUM | visual   | Cap brims are thin; the thobe and the jubah differ mostly by the hat.                           | Open, `docs/IDEAS.md`.                                                                                |
| 20  | HIGH   | culture  | The boy's ihram reads as a shirt with one sleeve; the right shoulder is bare outside tawaf too. | Open: the same design as before this change. `docs/IDEAS.md`; owner to decide.                        |
| 21  | HIGH   | accuracy | Grown-ups in passing cars stuck out through the roof.                                           | Fixed: they sink into the cushion and are drawn to fit; tested in every car style.                    |
| 22  | MEDIUM | visual   | The boy's and girl's heads touched the windscreen.                                              | Fixed in `ride-fit.js`. Dani's still does, as before this change (owner to decide).                   |
| 23  | HIGH   | accuracy | Crash when somebody began to pray while still appearing (drawn at almost no size).              | Fixed: hands are always measured at full size; tested.                                                |
