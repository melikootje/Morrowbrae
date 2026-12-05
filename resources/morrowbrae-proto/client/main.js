// Morrowbrae prototype, client half (sandboxed V8 on each player's PC).
// Draws only what the server sends: one map tooltip, a welcome banner and
// region banners. Reports what it actually applied so the server can compare players.

"use strict";

const RESOURCE = "morrowbrae-proto";
const BANNER_URL = "fw://resources/morrowbrae-proto/ui/banner.html";
const LABEL_CHECK_EVERY_MS = 5000;
const LABEL_CHECK_TRIES = 36; // three minutes: icons appear as the world streams in
const DUMP_CHUNK = 400;

/** @type {any} */
let config = null;
const state = {
  iconFound: false,
  labelSeen: /** @type {string | null} */ (null),
  bannerShown: false,
  bannerTitle: /** @type {string | null} */ (null),
  flooLinesMuted: 0,
  recentMuted: /** @type {string[]} */ ([]),
};

// ---- helpers ----------------------------------------------------------------

/** FNV-1a, enough to show two clients hold identical state. @param {string} s */
function digestOf(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/** @param {string} id */
function findIcon(id) {
  const want = id.toLowerCase();
  return MapIcons.list().find((icon) => icon.id.toLowerCase() === want) ?? null;
}

// ---- banner web view --------------------------------------------------------

let bannerView = -1;
let bannerReady = false;
/** @type {{ title: string, body: string } | null} */
let pendingBanner = null;

function ensureBanner() {
  if (bannerView !== -1) return;
  const screen = Web.getScreenSize();
  const width = 640;
  bannerView = Web.createView(BANNER_URL, { width, height: 160, x: Math.max(0, Math.round((screen.width - width) / 2)), y: 48, zIndex: 10, focus: false });
  Web.on(bannerView, "banner:ready", () => {
    bannerReady = true;
    if (pendingBanner) showBanner(pendingBanner);
  });
  Web.on(bannerView, "banner:shown", (/** @type {any} */ payload) => {
    state.bannerShown = true;
    state.bannerTitle = typeof payload?.title === "string" ? payload.title : null;
  });
}

/** @param {{ title: string, body: string }} banner */
function showBanner(banner) {
  ensureBanner();
  if (!bannerReady) {
    pendingBanner = banner; // an event sent before the page listens is lost
    return;
  }
  pendingBanner = null;
  Web.emit(bannerView, "banner:show", banner);
}

// ---- map tooltip ------------------------------------------------------------

function applyLabels() {
  for (const label of config.mapLabels) MapIcons.setLabel(label.id, label.title, label.description);
  let tries = 0;
  const timer = setInterval(() => {
    tries += 1;
    const first = config.mapLabels[0];
    const icon = first ? findIcon(first.id) : null;
    if (icon) {
      // Re-apply once the icon exists, in case a label set before streaming was dropped.
      if (icon.label !== first.title) MapIcons.setLabel(first.id, first.title, first.description);
      const again = findIcon(first.id);
      state.iconFound = true;
      state.labelSeen = again ? again.label : null;
    }
    if ((state.iconFound && state.labelSeen === first?.title) || tries >= LABEL_CHECK_TRIES) clearInterval(timer);
  }, LABEL_CHECK_EVERY_MS);
}

// ---- report -----------------------------------------------------------------

function report() {
  if (!config) return;
  const first = config.mapLabels[0];
  const floo = Audio.dialoguePolicy.floo;
  const labelMatches = !!first && state.labelSeen === first.title;
  const summary = JSON.stringify([config.version, first?.id, state.iconFound, state.labelSeen, floo, state.bannerTitle]);
  Events.emitServer("mb:report", {
    version: config.version,
    iconId: first?.id ?? null,
    iconFound: state.iconFound,
    labelSeen: state.labelSeen,
    labelMatches,
    floo,
    bannerTitle: state.bannerTitle,
    bannerShown: state.bannerShown,
    flooLinesMuted: state.flooLinesMuted,
    digest: digestOf(summary),
  });
}

// ---- events -----------------------------------------------------------------

Events.on("resourceStart", (/** @type {string} */ name) => {
  if (name !== RESOURCE) return;
  Events.emitServer("mb:ready");
});

Events.on("mb:config", (/** @type {any} */ payload) => {
  config = payload;
  applyLabels();
  showBanner(config.banner);
});

Events.on("mb:banner", (/** @type {any} */ payload) => showBanner(payload));
Events.on("mb:report-request", () => report());

Events.on("playerRegionChanged", (/** @type {string} */ region) => {
  if (!config) return;
  const name = config.regionNames[region];
  if (name) showBanner({ title: name, body: "" });
  else Events.emitServer("mb:region", { region }); // inventory: unknown region, never shown to the player
});

// Evidence that the server's policy really silenced the announcer on this PC.
Events.on("dialogueMuted", (/** @type {any} */ line) => {
  if (line.speaker === "floo") state.flooLinesMuted += 1;
  state.recentMuted.push(`${line.speaker}:${line.line}`);
  if (state.recentMuted.length > 10) state.recentMuted.shift();
});

Events.on("mb:dump-request", () => {
  const icons = MapIcons.list().map((i) => ({ id: i.id, category: i.category, state: i.state, title: i.title, titleKey: i.titleKey }));
  if (icons.length === 0) {
    Events.emitServer("mb:dump-part", { icons: [], last: true });
    return;
  }
  for (let start = 0; start < icons.length; start += DUMP_CHUNK) {
    Events.emitServer("mb:dump-part", { icons: icons.slice(start, start + DUMP_CHUNK), last: start + DUMP_CHUNK >= icons.length });
  }
});
