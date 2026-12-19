# HUD clutter audit (PLAY-017)

Screen area covered by HUD panels (%, union of boxes) before -> after. 'cards' = without the joystick, Jump and Action control. Centre band = middle 40% of the width x middle 50% of the height; 'centre' lists panels in it (before) / (after), ignoring the player's own controls. Probe: `tests/kq-hud-probe.mjs`; spec: `tests/kampung-quest-hud-clutter.spec.mjs`.

## phone-portrait 390x844

| state      | covered before | covered after | cards before | cards after | centre before            | centre after  |
| ---------- | -------------- | ------------- | ------------ | ----------- | ------------------------ | ------------- |
| exploring  | 33.3           | 29.4          | 25.4         | 21.4        | .kq-greet                | -             |
| azan       | 48.5           | 30.4          | 42.5         | 24.5        | #kqAzan, .kq-greet       | -             |
| dialogue   | 40.7           | 34.8          | 40.7         | 34.8        | .kq-sheet-box            | -             |
| mission    | 40             | 34.5          | 29.7         | 24.8        | #kqNeeds, .kq-toast.gold | -             |
| event      | 37.1           | 31.1          | 27.0         | 21.4        | #kqNeeds                 | -             |
| toasts     | 41             | 31.5          | 30.6         | 21.8        | #kqNeeds, .kq-toast.good | -             |
| wardrobe   | 92.2           | 78            | 92.2         | 78          | #kqNeeds, .kq-sheet-box  | .kq-sheet-box |
| home       | 35.3           | 32.9          | 27.0         | 24.9        | #kqNeeds                 | -             |
| ritual-min | 40.1           | 32.9          | 31.8         | 24.9        | #kqNeeds                 | -             |

## phone-landscape 844x390

| state      | covered before | covered after | cards before | cards after | centre before | centre after  |
| ---------- | -------------- | ------------- | ------------ | ----------- | ------------- | ------------- |
| exploring  | 25.8           | 24.6          | 18.5         | 17.3        | .kq-greet     | -             |
| azan       | 44             | 28.2          | 38.2         | 22.4        | #kqAzan       | -             |
| dialogue   | 43.8           | 31.4          | 43.8         | 31.4        | .kq-sheet-box | -             |
| mission    | 32.4           | 33            | 21.6         | 22.2        | -             | -             |
| event      | 29.8           | 28.2          | 18.9         | 17.3        | -             | -             |
| toasts     | 33.4           | 35.5          | 22.5         | 24.7        | -             | -             |
| wardrobe   | 44.3           | 44.3          | 44.3         | 44.3        | .kq-sheet-box | .kq-sheet-box |
| home       | 26.2           | 28.9          | 18.9         | 21.6        | -             | -             |
| ritual-min | 31.6           | 28.9          | 24.3         | 21.6        | -             | -             |

## ipad-landscape 1180x820

| state      | covered before | covered after | cards before | cards after | centre before | centre after  |
| ---------- | -------------- | ------------- | ------------ | ----------- | ------------- | ------------- |
| exploring  | 15.3           | 12.2          | 11.9         | 8.9         | .kq-greet     | -             |
| azan       | 28.3           | 14.1          | 25.9         | 11.7        | #kqAzan       | -             |
| dialogue   | 20.1           | 14.4          | 20.0         | 14.4        | -             | -             |
| mission    | 16.6           | 15.4          | 12.5         | 11.3        | -             | -             |
| event      | 15.6           | 13            | 11.4         | 8.9         | -             | -             |
| toasts     | 19.1           | 15.2          | 14.8         | 11.1        | -             | -             |
| wardrobe   | 40             | 38.2          | 39.8         | 38.2        | .kq-sheet-box | .kq-sheet-box |
| home       | 14.8           | 13.7          | 11.4         | 10.4        | -             | -             |
| ritual-min | 16.7           | 13.7          | 13.3         | 10.4        | -             | -             |

## ipad-portrait 820x1180

| state      | covered before | covered after | cards before | cards after | centre before      | centre after  |
| ---------- | -------------- | ------------- | ------------ | ----------- | ------------------ | ------------- |
| exploring  | 15.3           | 12.2          | 11.9         | 8.9         | .kq-greet          | -             |
| azan       | 27.2           | 14.1          | 24.7         | 11.7        | #kqAzan, .kq-greet | -             |
| dialogue   | 20.4           | 12.8          | 20.3         | 12.8        | -                  | -             |
| mission    | 16.6           | 15.4          | 12.5         | 11.3        | -                  | -             |
| event      | 15.6           | 13            | 11.4         | 8.9         | -                  | -             |
| toasts     | 17.5           | 14.7          | 13.4         | 10.6        | -                  | -             |
| wardrobe   | 45.3           | 43.4          | 44.7         | 43.4        | .kq-sheet-box      | .kq-sheet-box |
| home       | 14.8           | 13.7          | 11.4         | 10.4        | -                  | -             |
| ritual-min | 16.7           | 13.7          | 13.3         | 10.4        | -                  | -             |

## desktop-1440 1440x900

| state      | covered before | covered after | cards before | cards after | centre before | centre after  |
| ---------- | -------------- | ------------- | ------------ | ----------- | ------------- | ------------- |
| exploring  | 11.3           | 9.2           | 10.5         | 8.5         | .kq-greet     | -             |
| azan       | 21             | 10.6          | 20.9         | 10.6        | #kqAzan       | -             |
| dialogue   | 15.1           | 10.3          | 14.9         | 10.3        | -             | -             |
| mission    | 12.4           | 11.6          | 10.9         | 10.3        | -             | -             |
| event      | 11.6           | 9.9           | 10.2         | 8.5         | -             | -             |
| toasts     | 14.2           | 8             | 12.7         | 6.7         | -             | -             |
| wardrobe   | 32.6           | 31.1          | 32.6         | 31.1        | .kq-sheet-box | .kq-sheet-box |
| home       | 11             | 8.5           | 10.2         | 7.7         | -             | -             |
| ritual-min | 12.4           | 8.5           | 11.6         | 7.7         | -             | -             |

## desktop-1100 1100x620

| state      | covered before | covered after | cards before | cards after | centre before | centre after  |
| ---------- | -------------- | ------------- | ------------ | ----------- | ------------- | ------------- |
| exploring  | 21.5           | 17.6          | 20.1         | 16.2        | .kq-greet     | -             |
| azan       | 40             | 20.1          | 39.9         | 20.1        | #kqAzan       | -             |
| dialogue   | 28.5           | 19.6          | 28.4         | 19.6        | .kq-sheet-box | .kq-sheet-box |
| mission    | 23.6           | 22.1          | 20.9         | 19.5        | -             | -             |
| event      | 22             | 18.8          | 19.4         | 16.2        | -             | -             |
| toasts     | 27.2           | 22.3          | 24.4         | 19.7        | -             | -             |
| wardrobe   | 43.8           | 41.3          | 43.6         | 41.3        | .kq-sheet-box | .kq-sheet-box |
| home       | 20.9           | 16.2          | 19.4         | 14.8        | -             | -             |
| ritual-min | 23.6           | 19.7          | 22.1         | 18.3        | -             | -             |

## What changed

- One message pill (queue in `ui-core.js`) replaces the stacked toasts; the azan card is a corner card in the status column that folds into the status card's glowing Pray icon; the quest tracker (one line + pips) is on every screen; keyboard hints show 11 s then fade (`?` brings them back); the dialogue is a portrait + choices strip; wide landscape sheets are a right panel, portrait sheets a bottom sheet (<= 62% high, grab handle); portrait needs bars live in the status card; NPC bubbles nudge below HUD cards; coins fly to the counter.
- Known trade-offs: on a portrait phone the pill may pass over the status card; on a portrait phone the azan card shows the Arabic line only, and on phones <= 300 px high only the title row (captions stay in the live region); the dialogue strip and sheets the player opened are exempt from the centre-band check; the Action control, joystick and Jump are exempt (they are the player's controls).
