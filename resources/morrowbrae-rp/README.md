# morrowbrae-rp

Text-first roleplay for Morrowbrae. Voice chat is muted for everyone by default
(`voiceMode` in `server/config.js`); players talk by typing.

| Type | Who sees it | Shows as |
| --- | --- | --- |
| plain text | 15 m | `Ashling Moor says, "Mind the step."` + speech bubble |
| `/w text` | 3 m | whisper; bubble shows only "(whispers)" |
| `/s text` | 40 m | shout |
| `/me action` | 15 m | `* Ashling Moor lights a lantern` |
| `/my thing` | 15 m | `* Ashling Moor's lantern gutters` |
| `/do detail` | 15 m | `* The door is locked. (Ashling Moor)` |
| `/looc text` | 15 m | local out of character |
| `/ooc text` | everyone | global out of character |
| `/pm name text` | one player | private message |
| `/roll 2d6` | 15 m | dice |

Profiles are per ArcaneMP account: `/name`, `/pronouns`, `/showpronouns on|off`, `/desc`,
`/examine`, `/typing on|off`. Pronouns are private until the player turns them on.

`/me` and `/do` accept pronoun tokens that use the speaker's own pronouns:
`/me tuck{s} {their} wand away` gives "she tucks her wand away" or "they tuck their wand away".
Tokens: `{they} {them} {their} {theirs} {themself}`, capitalised forms such as `{They}`, and
`{s} {es} {is} {has} {was}` for verb agreement.

Reports: `/report-text` (wrong names or lore in the world) and `/report-player` go to
`data/reports.jsonl`. Moderators (account ids in `config.js`) can `/mute name minutes` and `/unmute`.

Data is kept in `data/` beside the resource: `profiles.json`, `reports.jsonl`, `moderation.jsonl`,
and daily chat logs deleted after 14 days. Tell players that chat is logged for moderation.
