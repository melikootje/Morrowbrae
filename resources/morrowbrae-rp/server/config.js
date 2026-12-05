// Morrowbrae text roleplay settings. Server-only.
// Distances are world centimetres (100 = 1 metre).
"use strict";

module.exports = {
  // "off": every player is muted in voice chat; the server is text-first.
  // "on": ArcaneMP's proximity voice works as normal alongside text.
  voiceMode: "off",

  ranges: {
    whisper: 300, //  3 m
    say: 1500, //     15 m
    emote: 1500, //   15 m, /me /my /do
    shout: 4000, //   40 m
    looc: 1500, //    15 m, local out-of-character
    roll: 1500,
    typing: 1500, //  who sees the "..." typing marker
  },

  maxLineLength: 500, // characters per post; longer posts are refused with a hint
  minMsBetweenPosts: 700,
  bubbleMs: 7000, // speech bubble over the speaker's head

  // Account ids (32 hex characters, from player.accountId) with moderator commands.
  // Find yours in the server log line "joined: <name> account <id>".
  moderators: [],

  chatLogRetentionDays: 14,

  colours: {
    say: 0xf2ead8ff,
    whisper: 0xb9c4d0ff,
    shout: 0xffd27aff,
    emote: 0xd8b4f0ff,
    scene: 0x9fd3c7ff,
    ooc: 0x9aa0a6ff,
    system: 0xc9b27cff,
    pm: 0x8ab4f8ff,
  },
};
