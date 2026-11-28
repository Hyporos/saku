# Name round: detail

## A card

| Field | What |
| --- | --- |
| Name | as written |
| Language | the source language, or "Coined English" |
| Meaning | with its source (Wiktionary, a named dictionary) |
| Say it | stressed syllable in capitals: "FAR-wand" |
| .com, .app | free or taken, from `rdap.sh`, with the date on the page |
| Conflicts found | apps, sites, live marks; "No app, site or US mark found." when none |
| Verdict | Clear, Caution or Avoid, and one line why |
| Earlier round | where it came from, if anywhere |
| Links | "Check EU" and "Check worldwide" (below) |

## Domain checks

`rdap.sh` asks each registry directly: `.com` and `.net` at Verisign (`rdap.verisign.com`), `.app`, `.dev` and `.page` at Google Registry (`pubapi.registry.google`), anything else through `rdap.org`. HTTP 404 means free, 200 taken, anything else unknown (retry later; never report unknown as free).

## Tap-to-check links

- EU (TMview): `https://www.tmdn.org/tmview/#/tmview/results?page=1&pageSize=30&criteria=C&basicSearch=<name>`
- Worldwide (WIPO Global Brand Database): the long `branddb.wipo.int/en/similarname/results` link that `rdap.sh --links` prints.

They open the owner's browser on the search; they never run from a script.

## Words on the page

- "Clear" means nothing in the way was found by the checks listed, on that date; say so once on the page.
- Never "available" or "safe".
- Trademark notes name the class and the country ("a live US class 9 mark for radio remotes").
