// Offline smoke test: runs the prototype's server and two client scripts against
// tiny fakes of the ArcaneMP globals, then runs /mb-verify. It checks our own logic
// only; it proves nothing about the real game. Usage: node tools/simulate.js
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const os = require("node:os");

const RES = path.join(__dirname, "..", "resources", "morrowbrae-proto");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mb-sim-"));
const chat = [];

function bus() {
  const handlers = new Map();
  return {
    on(name, fn) { (handlers.get(name) ?? handlers.set(name, []).get(name)).push(fn); },
    fire(name, ...args) { for (const fn of handlers.get(name) ?? []) fn(...args); },
  };
}

// ---- server ---------------------------------------------------------------
const serverBus = bus();
const clientHandlers = new Map();
const clients = [];
let policy = { player: true, players: true, npcs: true, characters: true, world: true, floo: true };

const players = [1, 2].map((id) => ({
  id, nickname: `Tester${id}`,
  emit(name, json) { clients[id - 1].bus.fire(name, json ? JSON.parse(json) : undefined); },
  sendChat(text) { chat.push(`[to ${this.nickname}] ${text}`); },
}));

const serverGlobals = {
  Events: {
    on: serverBus.on,
    onClient(name, fn) { clientHandlers.set(name, fn); },
    emitAllClients(name, payload) { for (const c of clients) c.bus.fire(name, payload); },
  },
  Audio: {
    setDialoguePolicy(p) { policy = { ...policy, ...p }; return true; },
    get dialoguePolicy() { return policy; },
  },
  Chat: { sendToAll(text) { chat.push(text); } },
  PlayerManager: { getAll: () => players },
  console, setTimeout, process,
  require: (m) => (m.startsWith("./") ? require(path.join(RES, "server", m)) : require(m)),
  module: {}, __dirname: path.join(tmp, "server"),
};
fs.mkdirSync(serverGlobals.__dirname, { recursive: true });
vm.runInNewContext(fs.readFileSync(path.join(RES, "server", "main.js"), "utf8"), serverGlobals);

// ---- clients --------------------------------------------------------------
function makeClient(player) {
  const b = bus();
  const icons = [{ id: "FT_HW_GreatHall", category: "fasttravel", state: "fast_travel_unlocked", title: "(original title)", titleKey: "k", label: null }];
  const views = new Map();
  const globals = {
    Events: {
      on: b.on,
      emitServer(name, payload) { clientHandlers.get(name)?.(player, payload === undefined ? undefined : JSON.parse(JSON.stringify(payload))); },
    },
    MapIcons: {
      list: () => icons.map((i) => ({ ...i })),
      setLabel(id, title) { const i = icons.find((x) => x.id.toLowerCase() === id.toLowerCase()); if (i) i.label = title; },
    },
    Audio: { get dialoguePolicy() { return policy; } },
    Web: {
      getScreenSize: () => ({ width: 1920, height: 1080 }),
      createView() { const id = views.size + 1; views.set(id, new Map()); setTimeout(() => views.get(id).get("banner:ready")?.(), 10); return id; },
      on(view, name, fn) { views.get(view).set(name, fn); },
      emit(view, name, payload) { if (name === "banner:show") views.get(view).get("banner:shown")?.({ title: payload.title }); return true; },
    },
    console, setInterval: (fn, ms) => setInterval(fn, 20), clearInterval, setTimeout,
  };
  vm.runInNewContext(fs.readFileSync(path.join(RES, "client", "main.js"), "utf8"), globals);
  return { bus: b };
}

for (const p of players) clients.push(makeClient(p));
serverBus.fire("resourceStart", "morrowbrae-proto");
for (const c of clients) c.bus.fire("resourceStart", "morrowbrae-proto");
clients[0].bus.fire("dialogueMuted", { speaker: "floo", line: "IgnatiaFlooTravel_0001" });

setTimeout(() => {
  serverBus.fire("chatCommand", players[0], "/mb-verify", "mb-verify", []);
  setTimeout(() => {
    console.log(chat.join("\n"));
    const pass = chat.some((l) => l.startsWith("PASS"));
    console.log(pass ? "\nsimulation: PASS" : "\nsimulation: FAIL");
    process.exit(pass ? 0 : 1);
  }, 4500);
}, 300);
