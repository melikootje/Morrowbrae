// Morrowbrae text roleplay, client half: speech bubbles over heads and a
// typing marker. Everything it shows comes from the server.
"use strict";

const TYPING_POLL_MS = 300;

/** @type {Set<number>} players currently showing the typing marker */
const typingShown = new Set();

Events.on("rp:bubble", (/** @type {any} */ b) => {
  if (!b || typeof b.playerId !== "number") return;
  typingShown.delete(b.playerId);
  Nametags.setLabel(b.playerId, String(b.text), Number(b.ms) || 7000);
});

Events.on("rp:typing", (/** @type {any} */ t) => {
  if (!t || typeof t.playerId !== "number") return;
  if (t.typing) {
    typingShown.add(t.playerId);
    Nametags.setLabel(t.playerId, "...", 0);
  } else if (typingShown.delete(t.playerId)) {
    Nametags.clearLabel(t.playerId);
  }
});

// Tell the server when the chat box opens or closes, so nearby players see "...".
let wasOpen = false;
setInterval(() => {
  const open = Chat.isOpen();
  if (open === wasOpen) return;
  wasOpen = open;
  Events.emitServer("rp:typing", { typing: open });
}, TYPING_POLL_MS);
