# Reference: Pasir Ris and Ta'if

What the two towns were made from. **No photograph, map tile, logo or brand is in this repository or in the game** (the plan is our own drawing from the map's data): every shape is modelled in `features/kampung-quest-environment/models/{pasir,taif}_set.py`, every sign drawn by `js/world/env-art*.js`.

| Page                                     | What it shows                                                                      |
| ---------------------------------------- | ---------------------------------------------------------------------------------- |
| [reference.png](reference.png)           | Both towns, drawn before modelling: sides, sizes, palettes                         |
| [pasir-ris-plan.png](pasir-ris-plan.png) | The game's plan laid over the real map                                             |
| [playground-483.png](playground-483.png) | The playground by Block 483 (tower house, slides, climbing wall, track ride, disc) |

## The plan of Pasir Ris

Open data, not guesswork: building outlines and roads from **OpenStreetMap** (© OpenStreetMap contributors, ODbL), block outlines from HDB's "Existing Building" set, station exits (LTA) and parks (NParks), all on data.gov.sg. `../tools/{osm,zones,plan}.py` read them and draw the plan; the downloads themselves are not kept here.

Real metres to game metres: `X = 560 + 0.22·x`, `Z = −45 + 0.2·(z − 36)`, from the station, east and south positive. So the town is about a fifth of its real size: order, bearings and neighbours are true, distances are not. Buildings are not shrunk as much as the ground between them. Two things follow the game and not the map: the station lies on the game's own straight train line, and the roads are straight.

Not used: OneMap's search and the Overpass service refused or were overloaded; Grab Maps needs an account key.

## What we are sure of, and from where

| Subject          | Fact used                                                                                                                                                 | Source                                                                                                                                                                                          |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pasir Ris 8      | Homes above a mall, beside the station, with a bus interchange and a plaza                                                                                | [EdgeProp](https://www.edgeprop.sg/property-news/pasir-ris-8-integrated-development-revitalise-pasir-ris-town), [Land Transport Guru](https://landtransportguru.net/pasir-ris-bus-interchange/) |
| Station          | The eastern end of the East-West Line                                                                                                                     | [Wikipedia](https://en.wikipedia.org/wiki/Pasir_Ris_MRT_station)                                                                                                                                |
| Downtown East    | Colourful canopies, food, bowling, arcade, a resort and a water park                                                                                      | [DP Architects](https://www.dpa.com.sg/?p=992), [Time Out](https://timeout.com/singapore/things-to-do/downtown-east), [NTUC Club](https://www.ntucclub.com/our-brands/lifestyle/wild-wild-wet)  |
| Pasir Ris Park   | Mangroves with a boardwalk, a bird tower, a maze, a kitchen garden, a playground, ponies                                                                  | [NParks](https://www.nparks.gov.sg/visit/parks/pasir-ris-park), [Roots](https://www.roots.gov.sg/places/places-landing/Places/landmarks/Pasir-Ris-Heritage-Trail/Mangrove-Forest)               |
| Block 483        | Pasir Ris Drive 4, 12 storeys, finished 1989, homes and shops                                                                                             | [HDB Property Information](https://data.gov.sg/datasets/d_17f5382f26140b1fdae0ba2ef6239d2f/view)                                                                                                |
| Block colours    | White with pink, grey and green                                                                                                                           | The owner's photograph of the block next to it                                                                                                                                                  |
| 483's playground | The pieces of play equipment                                                                                                                              | [PlaySG listing](https://playsg.sg/p/hdb-1374173-103959729). **Not certain:** that it stands north of the block's west end, and that nothing has changed there in 2026                          |
| Ta'if            | About 1,879 m above the sea; a cable car on the mountain road at Al Hada; roses; fruit and honey                                                          | [Wikipedia](https://en.wikipedia.org/wiki/Taif), [Wikivoyage](https://en.wikivoyage.org/wiki/Al_Hada), [Saudipedia on the roses](https://saudipedia.com/en/rose-distillation)                   |
| Roses            | 12,000 to 18,000 roses for a tola of rose oil; the season runs from mid-March to the end of April; picked early in the morning, before the sun is on them | [Arab News](https://www.arabnews.com/node/373206), [Saudipedia](https://saudipedia.com/en/rose-distillation)                                                                                    |
| Shubra palace    | Four floors, about 150 rooms, today a museum                                                                                                              | [Wikipedia](https://en.wikipedia.org/wiki/Shubra_Palace), [Saudipedia](https://saudipedia.com/en/the-historical-shubra-palace)                                                                  |
| Miqat            | Qarn al-Manazil, near Ta'if                                                                                                                               | [Saudipedia](https://saudipedia.com/en/qarn-al-manazil)                                                                                                                                         |

Made up for the game: the cable car's lower station stands at the edge of Makkah (the real one is at the foot of the mountain); what lies inside the palace's showcases; every shop; the mosque of Ta'if and the horse and camel yards.
