# Test plan (PLAY-042)

| AC     | Test                                                                                                                          |
| ------ | ----------------------------------------------------------------------------------------------------------------------------- |
| B1, B2 | `tests/kampung-quest-published.spec.mjs`: builds the copy, plays both places from it and from the sources, compares the towns |
| B3     | Slow-phone simulation, HTTP/2 with 60 ms delay, 10 Mbit/s, 3x CPU; two rounds each (table below)                              |
| B4     | Every other spec runs on the sources                                                                                          |
| B5     | `tools/build-site.test.mjs`: order, comments at the end of a file, a script between the tags, an unknown tag, no loading bar  |
| B6     | The same spec: every page of the site opens from the copy; hidden paths are not in it, headers and licences are               |
| B7     | By design: the sources are the site                                                                                           |

## Times (Singapore, s to an enabled Start)

| Visit  | Sources  | Published copy |
| ------ | -------- | -------------- |
| First  | 8.7, 8.6 | 7.2, 6.9       |
| Return | 7.4, 7.3 | 6.1, 6.3       |

Not measured: real phones. The goal of 5 s needs more than packing: the layout of far places before Start is next.
