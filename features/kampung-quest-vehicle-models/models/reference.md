# Vehicles: calibration, conflicts and match

The three sheets in `../reference/` were supplied by the project's owner on 2026-12-23; who drew them is not recorded.

The side view is the authority for lengths and heights, the front view for widths and faces. Every view has one uniform scale; where a view disagrees with the side view, its rows are read through a table of features (`FRONT_Y`, `REAR_Y` in each script) instead of being stretched. Alignment pictures: `../screens/planes-*.jpg` (red lines: the side view's heights).

## Size

| Vehicle | Scaled by             | Model (m), length × width × height | Published (m)                     | Difference                                  |
| ------- | --------------------- | ---------------------------------- | --------------------------------- | ------------------------------------------- |
| Seal    | height 1.460          | 4.70 × 1.88 × 1.46                 | 4.80 × 1.875 × 1.46, wb 2.92      | length -2.3 %, wheelbase +5 % (as drawn)    |
| Alphard | length 4.945          | 4.94 × 1.85 × 1.80 (+ aerial)      | 4.945 × 1.85 × 1.88-1.95, wb 3.00 | height -4 to -8 %, wheelbase +1 %           |
| Dyna    | wheelbase 2.50        | 4.44 × 1.70 × 2.08                 | about 4.69 × 1.70 × 1.99          | length -5.5 %, height +4.5 %                |
| SG Bus  | wheel size and height | 10.95 × 2.55 × 3.08                | the real MAN A24: about 18 long   | drawn with two axles and one door: followed |
| V-Strom | mean of three sizes   | 2.07 × 0.88 × 1.38                 | 2.18 × 0.88 × 1.355, wb 1.44      | length -5 %, height +2 %, wheelbase -2 %    |

Published sizes were read from public pages on 2026-12-23 (carexpert.com.au and carsguide.com.au for the Seal, Wikipedia and carsales.com.au for the Alphard, toyota-global.com for the Dyna, bikeswiki.com for the V-Strom, landtransportguru.net for the A24). They check the scale only: the shape is the sheet's.

**ID. Buzz and MOBOT e-bike (PLAY-046, sheet D).**

| Vehicle  | Scaled by           | Model (m)                     | Published (m)                                                                                                                                    | Difference               |
| -------- | ------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------ |
| ID. Buzz | 10.8 mm per px      | 4.62 long, 2.01 high, wb 3.04 | [Volkswagen UK](https://www.volkswagen-vans.co.uk/en/electric-and-hybrid/electric-models/id-buzz/technical-specifications.html), short wheelbase | length -2 %, height +4 % |
| MOBOT S3 | wheels of the sheet | 1.51 long                     | 1.477 long ([MOBOT](https://mobot.sg/shop/electric-bicycles-ebike/mobot-s3-electric-bicycle/))                                                   | length +2 %              |

## Conflicts between the views (over 2 %)

| Vehicle | Conflict                                                                                                                | Followed                                                     |
| ------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Seal    | Front view 11.0 % too low for its width; rear view up to 3.4 %; top view 7-10 % short                                   | Heights from the side, widths from the front                 |
| Alphard | Front view 18.5 % too low; rear up to 3.6 %; the cabin is narrower from the front than from the rear                    | Heights from the side, cabin width from the rear             |
| Dyna    | Rear view up to 8.4 %; the 3/4 rear shows a solid head-board, the rear view open bars; mirrors at two heights           | Side view; open bars with the window; mirrors level          |
| Bus     | Rear view up to 8.8 %, front 3.9 %; sheet A has no bellows from above and different details                             | Sheet C, side view                                           |
| V-Strom | Rear view 5.1 %, front 3.6 %; fairing width 0.56 / 0.48 / 0.32 m in front / rear / top; silencer missing from the front | Front view for widths; silencer from the rear and side views |

- **ID. Buzz:** the front view is lower than the side view for its width (its roof line sits at another height). Heights from the side, widths from the front and rear.
- **MOBOT:** the handlebar is 6.7 cm higher from the side than from the front, which is drawn in perspective. Side view followed; everything else agrees to 2 cm.

## Not drawn, so assumed

- **Seal, Alphard, Dyna:** the cabin beyond what the windows show, and the underside.
- **Bus:** the right side (windows, driver's window), the inside beyond the seats and poles.
- **ID. Buzz:** the cabin beyond what the windows show, the open side doors and the underside.
- **MOBOT:** the left side of the frame and the fold; it does not fold in the game.
- **V-Strom:** the left side (generator cover, chain, side stand).

## Outline error (`check.py`, mm)

| Vehicle | Side, mean / 95 % | Front     | Rear       | 95 % side, of the length |
| ------- | ----------------- | --------- | ---------- | ------------------------ |
| Seal    | 8.1 / 21          | 12.0 / 43 | 16.2 / 46  | 0.5 %                    |
| Alphard | 7.3 / 25          | 21.5 / 70 | 18.6 / 54  | 0.5 %                    |
| Dyna    | 36.4 / 162        | 21.6 / 52 | 60.1 / 159 | 3.6 % (see below)        |
| SG Bus  | 24.3 / 52         | 30.3 / 85 | 51.0 / 187 | 0.5 %                    |
| V-Strom | 19.0 / 64         | 14.9 / 43 | 14.8 / 46  | 3.1 % (see below)        |

The Dyna's side error is the open space under its deck, where the drawing's outline is lost in shadow; the V-Strom's is the see-through frame, spokes and cables. The rear views of the lorry and bus are drawn in perspective. Laid over each other, both differ only in those gaps, which the cut-out of the drawing filled with shadow; the body lines agree. AC-1's 2 % is therefore not reached on paper by these two.

**PLAY-046.** Measured as overlap (intersection over union) instead: the MOBOT 0.86 from the side with the frame's gaps filled (0.71 with every gap and cable counted), 0.59 front and 0.75 rear, where a bicycle is a few thin tubes in perspective. The ID. Buzz was judged beside its sheet, `../screens/buzz-match.jpg`; the e-bike in `../screens/mobot-match.jpg`.

## Driver's fit (`fit.py`)

Real heroes in poses solved with the game's own reach code (`poses.json`, `../tools/export-drivers.mjs`).

| Vehicle | Head to roof, Dani / boy / girl | Touching, apart from seat, wheel and grips                                                                |
| ------- | ------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Seal    | 4.4 / 2.7 / 4.7 cm              | none (girl: one triangle of the robe's hem on the floor)                                                  |
| Alphard | 7.6 / 4.5 / 6.4 cm              | none                                                                                                      |
| Dyna    | 3.9 / 2.9 / 7.0 cm              | none                                                                                                      |
| SG Bus  | 29 / 29 / 36 cm                 | none                                                                                                      |
| V-Strom | open                            | knees against the tank, the girl's robe over the seat: solved in the game (`ride-fit.js`), tested by AC-4 |

The heroes are 1.4 m tall with large heads, so the driver sits low and leans back (Seal 21°, Alphard 14°), and the V-Strom is shown at 75 % of real size.
