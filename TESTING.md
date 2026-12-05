# Prototype test (milestone M1)

The prototype is done when two players on the same server both see the renamed tooltip and the
original banner text, and neither hears the Floo announcer. `/mb-verify` checks this and prints PASS.

## What the prototype does

1. **Renames one server-controlled location:** the castle hall's fast-travel icon tooltip on the map
   becomes "Long Hall Hearthstone" (`MapIcons.setLabel`). Quest text and menus still use the
   game's name; only the map tooltip changes.
2. **Shows original UI text:** a Morrowbrae welcome banner in a web view, and (once
   `REGION_NAMES` is filled) a banner when entering a renamed region.
3. **Suppresses one category of original spoken lore:** the Floo Network announcer, who names
   original places, through the server's `Audio.setDialoguePolicy({ floo: false })`. A muted line
   has no sound and no subtitle.
4. **Verifies two players see the same thing:** each client reports what it actually applied; the
   server compares the reports.

It also logs every map region string it meets to `data/regions.json` and can dump every map icon
to `data/icons-*.json` (`/mb-dump`). Those files start the real inventory.

## Setup

1. Follow ArcaneMP's local server guide and get two clients from the same release connected first
   (milestone M0). On Linux, follow `docs/linux-testing.md`: the server runs natively and the
   client runs through Proton.
2. Copy `resources/morrowbrae-proto/` (and `resources/morrowbrae-rp/` for text roleplay) into the server's `resources/` folder.
3. Leave `mod.curseforge.mods` in `server.json` as `[]`. The prototype needs no client mods.
4. Restart the server. The log should show
   `glossary 0.1.0; dialogue policy applied: true {... "floo":false}`.

## Test steps

| # | Do | Expect |
| --- | --- | --- |
| 1 | Player A joins | Banner "Welcome to Morrowbrae College" for about 8 seconds |
| 2 | Player B joins | Same banner |
| 3 | Both open the map and hover the castle hall's Floo Flame | Tooltip "Long Hall Hearthstone" |
| 4 | Both fast-travel once | No announcer voice, no announcer subtitle |
| 5 | A types `/mb-verify` | Chat lists both players, same digest, then `PASS` |
| 6 | Walk around for 5 minutes, then check `data/regions.json` on the server | Region strings listed, none shown to players |

## If it fails

- **"icon FT_HW_GreatHall not found":** the id is a guess from ArcaneMP's docs. Type `/mb-dump`
  while standing in the castle, open the newest `data/icons-*.json`, find the hall's fast-travel
  icon (category `fasttravel`), put its `id` in `server/glossary.js` and restart.
- **Label not shown but icon found:** note it; it means labels must be applied later or by a
  different id. Report the server log and both clients' `logs/ArcaneMP.log`.
- **Announcer still talks:** check the server log line above; then check whether the voice is the
  announcer or a townsperson (`world` speaker).
- **No banner:** check the client log for `browserLoadingFailed`; the resource folder name must be
  `morrowbrae-proto`, because the page address includes it.
- **`require` fails on the server:** move `glossary.js` contents into the top of `server/main.js`.

Record results (date, ArcaneMP release, pass or fail, notes) in the brief's milestone table.

## Text roleplay checks (morrowbrae-rp)

| # | Do | Expect |
| --- | --- | --- |
| 7 | Both hold push-to-talk (V) and speak | Nobody hears voice |
| 8 | A types `/name` and `/pronouns`, then `/showpronouns on` | A's nametag shows the name and pronouns for B |
| 9 | A types a line standing next to B | B sees `A says, "..."` in chat and a bubble over A |
| 10 | B walks about 20 m away; A types again | B no longer receives it; `/s` still reaches B |
| 11 | B opens the chat box near A | A sees "..." over B until B sends or closes it |
| 12 | A types `/me tuck{s} {their} wand away` | Text uses A's own pronouns |
