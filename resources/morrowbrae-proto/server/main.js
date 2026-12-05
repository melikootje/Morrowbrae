// Morrowbrae prototype, server half (Node.js).
// Owns the glossary and the dialogue policy, sends each client what to draw,
// and compares what every client reports back.

"use strict";

const fs = require("node:fs");
const path = require("node:path");
const G = require("./glossary.js");

const RESOURCE = "morrowbrae-proto";
const VERIFY_WAIT_MS = 4000;
const MAX_DUMP_ICONS = 5000;

/** @type {Map<number, any>} latest report per player id */
const reports = new Map();
/** @type {Set<string>} region strings seen this session */
const seenRegions = new Set();

// ---- files ---------------------------------------------------------------

function dataDir() {
  // __dirname is .../resources/morrowbrae-proto/server; fall back to the server's
  // working directory if the runtime does not provide it.
  const base = typeof __dirname === "string" ? path.join(__dirname, "..", "data") : path.join(process.cwd(), "morrowbrae-data");
  fs.mkdirSync(base, { recursive: true });
  return base;
}

/** @param {string} name @param {unknown} value */
function writeJson(name, value) {
  const file = path.join(dataDir(), name);
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
  return file;
}

// ---- config sent to clients -----------------------------------------------

function clientConfig() {
  return {
    version: G.GLOSSARY_VERSION,
    mapLabels: G.MAP_LABELS,
    regionNames: G.REGION_NAMES,
    banner: G.BANNER,
    expected: { floo: G.DIALOGUE_POLICY.floo },
  };
}

// ---- lifecycle ------------------------------------------------------------

Events.on("resourceStart", (/** @type {string} */ name) => {
  if (name !== RESOURCE) return;
  const ok = Audio.setDialoguePolicy(G.DIALOGUE_POLICY);
  console.log(`glossary ${G.GLOSSARY_VERSION}; dialogue policy applied: ${ok}`, JSON.stringify(Audio.dialoguePolicy));
});

Events.on("resourceStop", (/** @type {string} */ name) => {
  if (name !== RESOURCE) return;
  // The policy belongs to the server, not the resource, so put it back ourselves.
  Audio.setDialoguePolicy({ floo: true });
});

Events.on("playerDisconnected", (/** @type {Player} */ player) => {
  reports.delete(player.id);
});

// The client asks for its config once its script is running, so late joiners get it too.
Events.onClient("mb:ready", (player) => {
  player.emit("mb:config", JSON.stringify(clientConfig()));
});

// ---- reports from clients (treated as claims, validated) ------------------

/** @param {unknown} v @param {number} max */
const str = (v, max = 200) => (typeof v === "string" ? v.slice(0, max) : null);

Events.onClient("mb:report", (player, payload) => {
  const r = /** @type {Record<string, unknown>} */ (payload && typeof payload === "object" ? payload : {});
  reports.set(player.id, {
    nickname: player.nickname,
    at: Date.now(),
    version: str(r.version, 32),
    iconId: str(r.iconId, 64),
    iconFound: r.iconFound === true,
    labelSeen: str(r.labelSeen),
    labelMatches: r.labelMatches === true,
    floo: r.floo === false ? false : r.floo === true ? true : str(r.floo, 16),
    bannerTitle: str(r.bannerTitle),
    bannerShown: r.bannerShown === true,
    flooLinesMuted: Number.isFinite(r.flooLinesMuted) ? Number(r.flooLinesMuted) : 0,
    digest: str(r.digest, 16),
  });
});

Events.onClient("mb:region", (player, payload) => {
  const region = str(/** @type {any} */ (payload)?.region, 128);
  if (!region || seenRegions.has(region)) return;
  seenRegions.add(region);
  writeJson("regions.json", [...seenRegions].sort());
  console.log(`new region from ${player.nickname}: ${region}`);
});

/** @type {Map<number, any[]>} */
const dumps = new Map();
Events.onClient("mb:dump-part", (player, payload) => {
  const p = /** @type {any} */ (payload) || {};
  if (!Array.isArray(p.icons)) return;
  const list = dumps.get(player.id) ?? [];
  for (const icon of p.icons) {
    if (list.length >= MAX_DUMP_ICONS) break;
    list.push({ id: str(icon?.id, 128), category: str(icon?.category, 64), state: str(icon?.state, 64), title: str(icon?.title), titleKey: str(icon?.titleKey, 128) });
  }
  dumps.set(player.id, list);
  if (p.last === true) {
    const file = writeJson(`icons-${Date.now()}.json`, list);
    dumps.delete(player.id);
    player.sendChat(`Saved ${list.length} map icons on the server: ${path.basename(file)}`);
  }
});

// ---- verification -----------------------------------------------------------

const COMPARED = ["version", "iconId", "iconFound", "labelSeen", "labelMatches", "floo", "bannerTitle", "bannerShown", "digest"];

function verify() {
  const expected = clientConfig();
  const list = [...PlayerManager.getAll()].filter((p) => reports.has(p.id)).map((p) => reports.get(p.id));
  const lines = [];
  const problems = [];

  if (list.length < 2) problems.push(`need reports from 2 players, have ${list.length}`);
  for (const r of list) {
    if (r.version !== expected.version) problems.push(`${r.nickname}: glossary ${r.version}`);
    if (!r.iconFound) problems.push(`${r.nickname}: icon ${r.iconId} not found (run /mb-dump)`);
    if (!r.labelMatches) problems.push(`${r.nickname}: tooltip shows "${r.labelSeen}"`);
    if (r.floo !== false) problems.push(`${r.nickname}: Floo announcer not muted (${r.floo})`);
    if (!r.bannerShown) problems.push(`${r.nickname}: banner not shown`);
    lines.push(`${r.nickname}: label="${r.labelSeen}" floo=${r.floo} banner=${r.bannerShown} mutedFloo=${r.flooLinesMuted} digest=${r.digest}`);
  }
  for (const key of COMPARED) {
    const values = new Set(list.map((r) => JSON.stringify(r[key])));
    if (values.size > 1) problems.push(`players differ on ${key}`);
  }
  return { pass: problems.length === 0, lines, problems };
}

/** @type {Record<string, (player: Player, args: string[]) => void>} */
const commands = {
  "mb-verify": () => {
    reports.clear();
    Events.emitAllClients("mb:report-request");
    Chat.sendToAll("Morrowbrae check: collecting reports from every player...", { author: "Morrowbrae" });
    setTimeout(() => {
      const result = verify();
      for (const line of result.lines) Chat.sendToAll(line, { author: "Morrowbrae" });
      for (const line of result.problems) Chat.sendToAll(`problem: ${line}`, { author: "Morrowbrae" });
      Chat.sendToAll(result.pass ? "PASS: every player sees the same result." : "FAIL: see problems above.", { author: "Morrowbrae" });
      const file = writeJson(`verify-${Date.now()}.json`, { at: new Date().toISOString(), ...result, reports: [...reports.values()] });
      console.log(`verify ${result.pass ? "PASS" : "FAIL"}, saved ${file}`);
    }, VERIFY_WAIT_MS);
  },
  "mb-dump": (player) => {
    player.emit("mb:dump-request", JSON.stringify({}));
    player.sendChat("Collecting map icons from your client...");
  },
  "mb-banner": (player) => {
    player.emit("mb:banner", JSON.stringify(G.BANNER));
  },
};

Events.on("chatCommand", (/** @type {Player} */ player, /** @type {string} */ _message, /** @type {string} */ command, /** @type {string[]} */ args) => {
  const handler = commands[command.toLowerCase()];
  if (handler) handler(player, args);
});
