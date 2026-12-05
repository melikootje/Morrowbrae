// Morrowbrae text roleplay, server half.
// Plain chat is in-character speech heard nearby; slash commands cover emotes,
// whispers, shouts, out-of-character talk, profiles, pronouns and reports.
"use strict";

const C = require("./config.js");
const P = require("./pronouns.js");
const S = require("./store.js");

const RESOURCE = "morrowbrae-rp";

/** @typedef {{ name: string, pronouns: import("./pronouns.js").Pronouns, showPronouns: boolean, description: string, typing: boolean }} Profile */

/** @type {Record<string, Profile>} account id -> profile */
const profiles = S.readJson("profiles.json", {});
/** @type {Map<number, number>} player id -> last post time */
const lastPost = new Map();
/** @type {Map<string, number>} account id -> text-muted until (ms) */
const textMuted = new Map();

// ---- profiles -----------------------------------------------------------------

/** @param {Player} player @returns {Profile} */
function profileOf(player) {
  let p = profiles[player.accountId];
  if (!p) {
    p = { name: cleanName(player.nickname) || "Newcomer", pronouns: P.DEFAULT, showPronouns: false, description: "", typing: true };
    profiles[player.accountId] = p;
  }
  return p;
}

const saveProfiles = () => S.writeJson("profiles.json", profiles);

/** @param {string} raw */
function cleanName(raw) {
  const name = raw.replace(/\s+/g, " ").trim();
  return /^[\p{L}][\p{L}' .-]{1,31}$/u.test(name) ? name : "";
}

/** @param {Player} player */
function applyNametag(player) {
  const p = profileOf(player);
  player.setNametagText(p.showPronouns ? `${p.name} (${P.label(p.pronouns)})` : p.name);
}

/** @param {string} template @param {Player} player */
const say = (template, player) => P.render(template, { name: profileOf(player).name, pronouns: profileOf(player).pronouns });

// ---- who hears what -------------------------------------------------------------

/** @param {Player} player */
const areaOf = (player) => player.location()?.areaId || "Overland";

/** Players in the same world and map within `range` cm, the speaker included. @param {Player} from @param {number} range */
function nearby(from, range) {
  const a = from.position;
  const area = areaOf(from);
  return PlayerManager.getAll().filter((p) => {
    if (p.virtualWorld !== from.virtualWorld || areaOf(p) !== area) return false;
    const b = p.position;
    return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) <= range;
  });
}

/** @param {Player[]} to @param {string} text @param {number} colour */
function sendTo(to, text, colour) {
  for (const p of to) Chat.sendToPlayer(p, text, { color: colour });
}

/** @param {Player} player @param {string} text */
const system = (player, text) => Chat.sendToPlayer(player, text, { color: C.colours.system });

/** @param {Player} speaker @param {Player[]} to @param {string} text */
function bubble(speaker, to, text) {
  const payload = JSON.stringify({ playerId: speaker.id, text: text.length > 90 ? `${text.slice(0, 87)}...` : text, ms: C.bubbleMs });
  for (const p of to) p.emit("rp:bubble", payload);
}

/** @param {Player} player @param {string} channel @param {string} text @param {number} heardBy */
function log(player, channel, text, heardBy) {
  S.appendLine(`chatlog-${S.today()}.jsonl`, { t: new Date().toISOString(), account: player.accountId, name: profileOf(player).name, channel, text, heardBy });
}

/** Rate limit, length limit and text mutes. Returns cleaned text or null. @param {Player} player @param {string} text */
function admit(player, text) {
  const until = textMuted.get(player.accountId) ?? 0;
  if (until > Date.now()) {
    system(player, `You are muted for ${Math.ceil((until - Date.now()) / 60000)} more minute(s).`);
    return null;
  }
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return null;
  if (clean.length > C.maxLineLength) {
    system(player, `That post is ${clean.length} characters; the limit is ${C.maxLineLength}. Split it into two posts.`);
    return null;
  }
  const now = Date.now();
  if (now - (lastPost.get(player.id) ?? 0) < C.minMsBetweenPosts) return null;
  lastPost.set(player.id, now);
  return clean;
}

// ---- in-character channels ----------------------------------------------------------

/** @param {Player} player @param {string} text @param {"say" | "whisper" | "shout"} kind */
function speak(player, text, kind) {
  const clean = admit(player, text);
  if (!clean) return;
  const verb = { say: "says", whisper: "whispers", shout: "shouts" }[kind];
  const range = kind === "say" ? C.ranges.say : C.ranges[kind];
  const to = nearby(player, range);
  const name = profileOf(player).name;
  sendTo(to, `${name} ${verb}, "${clean}"`, C.colours[kind]);
  bubble(player, to, kind === "whisper" ? "(whispers)" : `"${clean}"`);
  log(player, kind, clean, to.length);
}

/** @param {Player} player @param {string} text @param {"me" | "my" | "do"} kind */
function emote(player, text, kind) {
  const clean = admit(player, text);
  if (!clean) return;
  const body = P.render(clean, { name: profileOf(player).name, pronouns: profileOf(player).pronouns });
  const name = profileOf(player).name;
  const possessive = /s$/i.test(name) ? `${name}'` : `${name}'s`;
  const line = kind === "me" ? `* ${name} ${body}` : kind === "my" ? `* ${possessive} ${body}` : `* ${body} (${name})`;
  const to = nearby(player, C.ranges.emote);
  sendTo(to, line, kind === "do" ? C.colours.scene : C.colours.emote);
  if (kind !== "do") bubble(player, to, `* ${body}`);
  log(player, kind, clean, to.length);
}

// ---- commands ------------------------------------------------------------------------

/** @param {string} query */
function findPlayer(query) {
  const q = query.toLowerCase();
  const all = PlayerManager.getAll();
  const exact = all.filter((p) => profileOf(p).name.toLowerCase() === q);
  if (exact.length === 1) return exact[0];
  const partial = all.filter((p) => profileOf(p).name.toLowerCase().startsWith(q));
  return partial.length === 1 ? partial[0] : null;
}

/** @param {Player} player */
const isModerator = (player) => C.moderators.includes(player.accountId);

const HELP = [
  "Text roleplay: type normally to speak in character (15 m).",
  "/me <action>  /my <thing>  /do <scene detail>  /w <whisper>  /s <shout>",
  "/ooc <global out of character>  /looc <local out of character>  /pm <name> <message>  /roll [2d6]",
  "/name <character name>  /pronouns <she | he | they | she they | name | a/b/c/d/e>  /showpronouns on|off",
  "/desc <short description>  /examine <name>  /typing on|off  /report-text <what is wrong>  /report-player <name> <reason>",
  "In /me and /do you can write {they} {them} {their} {themself} and {s}: '/me tuck{s} {their} wand away'.",
];

/** @type {Record<string, (player: Player, args: string[], rest: string) => void>} */
const commands = {
  help: (p) => HELP.forEach((l) => system(p, l)),
  rphelp: (p) => HELP.forEach((l) => system(p, l)),
  me: (p, _a, rest) => emote(p, rest, "me"),
  my: (p, _a, rest) => emote(p, rest, "my"),
  do: (p, _a, rest) => emote(p, rest, "do"),
  w: (p, _a, rest) => speak(p, rest, "whisper"),
  whisper: (p, _a, rest) => speak(p, rest, "whisper"),
  s: (p, _a, rest) => speak(p, rest, "shout"),
  shout: (p, _a, rest) => speak(p, rest, "shout"),

  ooc: (p, _a, rest) => {
    const clean = admit(p, rest);
    if (!clean) return;
    Chat.sendToAll(`[OOC] ${profileOf(p).name}: ${clean}`, { color: C.colours.ooc });
    log(p, "ooc", clean, PlayerManager.getAll().length);
  },
  looc: (p, _a, rest) => {
    const clean = admit(p, rest);
    if (!clean) return;
    const to = nearby(p, C.ranges.looc);
    sendTo(to, `[LOOC] ${profileOf(p).name}: ${clean}`, C.colours.ooc);
    log(p, "looc", clean, to.length);
  },
  pm: (p, args) => {
    const target = args[0] ? findPlayer(args[0]) : null;
    const clean = admit(p, args.slice(1).join(" "));
    if (!target) return system(p, "No single character matches that name. Use more of the name.");
    if (!clean) return;
    Chat.sendToPlayer(target, `[PM from ${profileOf(p).name}] ${clean}`, { color: C.colours.pm });
    Chat.sendToPlayer(p, `[PM to ${profileOf(target).name}] ${clean}`, { color: C.colours.pm });
    log(p, "pm", clean, 1);
  },
  roll: (p, args) => {
    const m = /^(\d{1,2})?d(\d{1,3})$/i.exec(args[0] ?? "1d20");
    if (!m) return system(p, "Use /roll, /roll d6 or /roll 2d6.");
    const count = Math.min(Number(m[1] ?? 1), 10);
    const sides = Math.max(2, Math.min(Number(m[2]), 100));
    const dice = Array.from({ length: count }, () => 1 + Math.floor(Math.random() * sides));
    const total = dice.reduce((a, b) => a + b, 0);
    sendTo(nearby(p, C.ranges.roll), `* ${profileOf(p).name} rolls ${count}d${sides}: ${dice.join(" + ")} = ${total}`, C.colours.scene);
  },

  name: (p, _a, rest) => {
    const name = cleanName(rest);
    if (!name) return system(p, "Names are 2 to 32 characters: letters, spaces, apostrophes, full stops and hyphens.");
    profileOf(p).name = name;
    saveProfiles();
    applyNametag(p);
    system(p, `Your character is now ${name}.`);
  },
  pronouns: (p, args) => {
    const parsed = P.parse(args);
    if (typeof parsed === "string") return system(p, parsed);
    profileOf(p).pronouns = parsed;
    saveProfiles();
    applyNametag(p);
    system(p, `Pronouns set to ${P.label(parsed)}. ${say("Example: {Name} adjust{s} {their} scarf.", p)}`);
    if (!profileOf(p).showPronouns) system(p, "They are private until you type /showpronouns on.");
  },
  showpronouns: (p, args) => {
    profileOf(p).showPronouns = (args[0] ?? "").toLowerCase() === "on";
    saveProfiles();
    applyNametag(p);
    system(p, profileOf(p).showPronouns ? "Pronouns shown on your nametag and in /examine." : "Pronouns hidden.");
  },
  desc: (p, _a, rest) => {
    const text = rest.replace(/\s+/g, " ").trim().slice(0, 300);
    profileOf(p).description = text;
    saveProfiles();
    system(p, text ? "Description saved. Others see it with /examine." : "Description cleared.");
  },
  examine: (p, args) => {
    const target = args[0] ? findPlayer(args.join(" ")) : null;
    if (!target) return system(p, "No single character matches that name.");
    const t = profileOf(target);
    system(p, `${t.name}${t.showPronouns ? ` (${P.label(t.pronouns)})` : ""}`);
    system(p, t.description || "No description yet.");
  },
  typing: (p, args) => {
    profileOf(p).typing = (args[0] ?? "").toLowerCase() !== "off";
    saveProfiles();
    system(p, profileOf(p).typing ? "Others nearby see when you are typing." : "Typing marker off.");
  },

  "report-text": (p, _a, rest) => {
    const loc = p.location();
    const id = `T${Date.now().toString(36)}`;
    S.appendLine("reports.jsonl", { id, kind: "text", t: new Date().toISOString(), account: p.accountId, region: loc?.regionId ?? "", area: loc?.areaId ?? "", position: { x: p.position.x, y: p.position.y, z: p.position.z }, message: rest.slice(0, 500) });
    system(p, `Thanks. Report ${id} saved for the team.`);
  },
  "report-player": (p, args) => {
    const target = args[0] ? findPlayer(args[0]) : null;
    const id = `P${Date.now().toString(36)}`;
    S.appendLine("reports.jsonl", { id, kind: "player", t: new Date().toISOString(), account: p.accountId, target: target?.accountId ?? args[0] ?? "", reason: args.slice(1).join(" ").slice(0, 500) });
    system(p, `Report ${id} saved privately for moderators.`);
  },

  // Moderators only.
  mute: (p, args) => {
    if (!isModerator(p)) return;
    const target = args[0] ? findPlayer(args[0]) : null;
    const minutes = Math.max(1, Math.min(Number(args[1]) || 10, 1440));
    if (!target) return system(p, "Usage: /mute <name> [minutes]");
    textMuted.set(target.accountId, Date.now() + minutes * 60000);
    system(target, `A moderator muted your text chat for ${minutes} minute(s).`);
    system(p, `Muted ${profileOf(target).name} for ${minutes} minute(s).`);
    S.appendLine("moderation.jsonl", { t: new Date().toISOString(), by: p.accountId, action: "mute", target: target.accountId, minutes });
  },
  unmute: (p, args) => {
    if (!isModerator(p)) return;
    const target = args[0] ? findPlayer(args[0]) : null;
    if (!target) return system(p, "Usage: /unmute <name>");
    textMuted.delete(target.accountId);
    system(p, `Unmuted ${profileOf(target).name}.`);
  },
};

// ---- events ----------------------------------------------------------------------------

Events.on("resourceStart", (/** @type {string} */ name) => {
  if (name !== RESOURCE) return;
  S.pruneLogs(C.chatLogRetentionDays);
  for (const p of PlayerManager.getAll()) setUp(p);
  console.log(`text roleplay ready; voice ${C.voiceMode}; data in ${S.DATA}`);
});

Events.on("resourceStop", (/** @type {string} */ name) => {
  if (name !== RESOURCE) return;
  // Voice mutes outlast the resource, so undo them.
  for (const p of PlayerManager.getAll()) Voice.setPlayerMuted(p, false);
  saveProfiles();
});

/** @param {Player} player */
function setUp(player) {
  if (C.voiceMode === "off") Voice.setPlayerMuted(player, true);
  applyNametag(player);
}

Events.on("playerConnect", (/** @type {Player} */ player) => {
  console.log(`joined: ${player.nickname} account ${player.accountId}`);
  const isNew = !profiles[player.accountId];
  setUp(player);
  if (isNew) saveProfiles();
  system(player, "Morrowbrae is a text roleplay server. Type to speak in character; /help lists the rest.");
  if (isNew) system(player, "Set your character with /name and /pronouns. Pronouns stay private unless you choose /showpronouns on.");
});

Events.on("playerDisconnected", (/** @type {Player} */ player) => {
  lastPost.delete(player.id);
});

// Any listener here stops ArcaneMP relaying chat itself, so plain chat becomes local speech.
Events.on("chatMessage", (/** @type {Player} */ player, /** @type {string} */ message) => speak(player, message, "say"));

Events.on("chatCommand", (/** @type {Player} */ player, /** @type {string} */ message, /** @type {string} */ command, /** @type {string[]} */ args) => {
  const handler = commands[command.toLowerCase()];
  if (!handler) return; // other resources may own it
  const rest = message.replace(/^\/\S+\s*/, "");
  handler(player, args, rest);
});

// Typing marker, relayed only to players close enough to read the post.
Events.onClient("rp:typing", (player, payload) => {
  if (!profileOf(player).typing) return;
  const typing = /** @type {any} */ (payload)?.typing === true;
  const json = JSON.stringify({ playerId: player.id, typing });
  for (const p of nearby(player, C.ranges.typing)) if (p !== player) p.emit("rp:typing", json);
});
