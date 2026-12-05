// Offline test of the text roleplay resource against fake ArcaneMP globals.
// Checks our routing, ranges and pronoun handling; proves nothing about the real game.
// Usage: node tools/simulate-rp.js
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const os = require("node:os");
const assert = require("node:assert/strict");

const RES = path.join(__dirname, "..", "resources", "morrowbrae-rp");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mb-rp-"));
fs.mkdirSync(path.join(tmp, "server"));

const handlers = new Map();
const on = (n, f) => (handlers.get(n) ?? handlers.set(n, []).get(n)).push(f);
const fire = (n, ...a) => (handlers.get(n) ?? []).forEach((f) => f(...a));
const clientHandlers = new Map();
const inbox = new Map(); // player id -> lines
const emitted = [];
const muted = new Set();

function makePlayer(id, nickname, x) {
  return {
    id, nickname, accountId: `acc${id}`.padEnd(32, "0"), virtualWorld: 0,
    position: { x, y: 0, z: 0 }, nametag: "",
    location: () => ({ areaId: "Overland", regionId: "test" }),
    setNametagText(t) { this.nametag = t; },
    emit(name, json) { emitted.push({ to: id, name, payload: JSON.parse(json) }); },
  };
}
// A and B stand 10 m apart; C is 30 m from A.
const A = makePlayer(1, "Ash", 0), B = makePlayer(2, "Bea", 1000), Cc = makePlayer(3, "Cal", 3000);
const players = [A, B, Cc];
for (const p of players) inbox.set(p.id, []);

const localRequire = (m) => (m.startsWith("./") ? requireIn(path.join(RES, "server", m)) : require(m));
const cache = new Map();
function requireIn(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const mod = { exports: {} };
  cache.set(file, mod);
  vm.runInNewContext(fs.readFileSync(file, "utf8"), { ...globals, module: mod, exports: mod.exports, require: localRequire, __dirname: path.join(tmp, "server") });
  return mod.exports;
}
const globals = {
  Events: { on, onClient: (n, f) => clientHandlers.set(n, f) },
  Chat: {
    sendToPlayer: (p, text) => inbox.get(p.id).push(text),
    sendToAll: (text) => players.forEach((p) => inbox.get(p.id).push(text)),
  },
  PlayerManager: { getAll: () => players },
  Voice: { setPlayerMuted: (p, m) => (m ? muted.add(p.id) : muted.delete(p.id)) },
  console: { log() {} }, process, Date, Math, JSON,
};
requireIn(path.join(RES, "server", "main.js"));

const cmd = (p, line) => {
  const [head, ...args] = line.slice(1).split(/\s+/);
  fire("chatCommand", p, line, head, args.filter(Boolean));
};
const last = (p) => inbox.get(p.id).at(-1);
let clock = 0;
const realNow = Date.now;
Date.now = () => realNow() + (clock += 1000); // step past the rate limit

for (const p of players) fire("playerConnect", p);
assert.deepEqual([...muted].sort(), [1, 2, 3], "voice muted for everyone");

cmd(A, "/name Ashling Moor");
cmd(A, "/pronouns she they");
assert.match(inbox.get(A.id).at(-2), /she\/they\. Example: Ashling Moor adjusts her scarf\./);
cmd(A, "/showpronouns on");
assert.equal(A.nametag, "Ashling Moor (she/they)");

fire("chatMessage", A, "Mind the step.");
assert.equal(last(B), 'Ashling Moor says, "Mind the step."', "B within 15 m hears");
assert.notEqual(last(Cc), 'Ashling Moor says, "Mind the step."', "C at 30 m does not");

cmd(B, "/pronouns they");
cmd(B, "/me tuck{s} {their} wand away and {is} ready");
assert.equal(last(A), "* Bea tuck their wand away and are ready");
cmd(Cc, "/pronouns name");
cmd(Cc, "/name Cal Moss");
cmd(Cc, "/s Over here!");
assert.equal(last(A), 'Cal Moss shouts, "Over here!"', "shout reaches 30 m");
cmd(Cc, "/my lantern gutters");
assert.equal(last(Cc), "* Cal Moss' lantern gutters");
cmd(Cc, "/me straighten{s} {their} cuffs");
assert.equal(last(Cc), "* Cal Moss straightens Cal Moss' cuffs");
cmd(A, "/pronouns ve/ver/vis/vis/verself");
cmd(A, "/me rolls up {their} sleeves");
assert.equal(last(B), "* Ashling Moor rolls up vis sleeves");
cmd(A, "/pm Cal meet at the hearthstone");
assert.equal(last(Cc), "[PM from Ashling Moor] meet at the hearthstone");
cmd(B, "/ooc brb");
assert.equal(last(Cc), "[OOC] Bea: brb");
cmd(A, "/examine Bea");
assert.equal(last(A), "No description yet.");
cmd(A, "/report-text the bell tower sign still shows the old name");
assert.match(last(A), /^Thanks\. Report T/);
assert.ok(emitted.some((e) => e.name === "rp:bubble" && e.to === 2), "bubbles sent to listeners");

const lines = fs.readFileSync(fs.readdirSync(path.join(tmp, "data")).map((f) => path.join(tmp, "data", f)).find((f) => f.includes("chatlog")), "utf8").trim().split("\n");
assert.ok(lines.length >= 6, "chat log written");
console.log("simulation-rp: PASS");
