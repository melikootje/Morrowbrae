# Morrowbrae

An original-setting, transgender-inclusive ArcaneMP server for Hogwarts Legacy, for a private group.

**Fan project.** Requires your own copy of Hogwarts Legacy. Not affiliated with or endorsed by
Warner Bros. Games, Avalanche Software, Portkey Games or ArcaneMP. Renaming things in our server
does not change who owns the game, its art, its voices or its world. This repository holds only our
own code and text: never commit game files, extracted assets, audio or the ArcaneMP client.

## What is here

| Path | What it is |
| --- | --- |
| `resources/morrowbrae-proto/` | Prototype ArcaneMP resource (server + client + web-view banner) |
| `resources/morrowbrae-proto/server/glossary.js` | The canonical Morrowbrae glossary and prototype content |
| `resources/morrowbrae-rp/` | Text-first roleplay: local speech, emotes, OOC, profiles, pronouns, reports; voice muted |
| `tools/simulate.js`, `tools/simulate-rp.js` | Offline tests of our own logic against fake ArcaneMP globals |
| `docs/linux-testing.md` | Running the server natively and the client through Proton on Linux |
| `TESTING.md` | How to run the prototype with two players and what counts as a pass |

The planning brief (inventory, glossary, inclusion design, architecture, milestones, rights checklist)
lives in the shared Morrowbrae doc.

## Checks

```sh
npm install
npm run check          # type-checks both halves against @hogwartsmp/types 1.16.4
npm test               # offline simulations
```

Match `@hogwartsmp/types` to the ArcaneMP release your server runs.
