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
