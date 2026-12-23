# PLAY-030 test plan

| AC   | How it is checked                                                                                                                                      |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AC-1 | `wardrobe-more.test.mjs` (shelves), `kampung-quest-wardrobe-variety.spec.mjs` (headings), `kampung-quest-wardrobe.spec.mjs` (tile counts, eight tabs)  |
| AC-2 | `wardrobe-looks.test.mjs`, `hero-gender.test.mjs` (every combination), `wardrobe-more.test.mjs` (400 surprises a hero)                                 |
| AC-3 | `kampung-quest-hero-kit.spec.mjs` (boy, girl), `kampung-quest-wardrobe-variety.spec.mjs` (Dani), `kampung-quest-dani-default.spec.mjs` (extras, palms) |
| AC-4 | `wardrobe-more.test.mjs`, `kampung-quest-wardrobe-variety.spec.mjs` (save and reload)                                                                  |
| AC-5 | `wardrobe-more.test.mjs`, `kampung-quest-wardrobe-variety.spec.mjs`                                                                                    |
| AC-6 | `kampung-quest-wardrobe-variety.spec.mjs`                                                                                                              |
| AC-7 | `kampung-quest-wardrobe-variety.spec.mjs`                                                                                                              |
| AC-8 | `wardrobe-looks.test.mjs`, `wardrobe-more.test.mjs`                                                                                                    |

By eye: contact sheets from `tools/shoot.mjs` (needs `node tools/serve.mjs 5599`), each new outfit from the front and the back, and most in walk, run, ruku, sujud, julus and sit. A test cannot tell a good-looking fold from a bad one.
