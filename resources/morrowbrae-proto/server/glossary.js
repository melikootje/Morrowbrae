// Morrowbrae glossary and prototype content. Server-only: never shipped to clients.
// Clients receive only the parts they need, through the "mb:config" event.
//
// Canon note: every name here is original to Morrowbrae. The keys on the left
// (icon ids, region strings) are the game's internal identifiers, used only to
// find what to rename. They are never shown to players.

"use strict";

const GLOSSARY_VERSION = "0.1.0";

/** Terms used in our own UI and story text. British spelling. */
const TERMS = {
  school: "Morrowbrae College",
  student: "scholar",
  students: "scholars",
  teacher: "tutor",
  village: "Brackenford",
  forest: "the Hushwood",
  travelNetwork: "the Hearthway",
  travelPoint: "hearthstone",
  hallRed: "Kiln Hall",
  hallYellow: "Loom Hall",
  hallBlue: "Lens Hall",
  hallGreen: "Root Hall",
  diningHall: "the Long Hall",
};

/**
 * Map icon tooltips to retitle. `id` is the game's MapIcons id.
 * PROTOTYPE: "FT_HW_GreatHall" is the beacon name ArcaneMP's docs give for the
 * castle's main hall fast-travel point. It still needs confirming in game:
 * run /mb-dump and check data/icons-*.json for the real id if the test reports
 * "icon not found".
 */
const MAP_LABELS = [
  {
    id: "FT_HW_GreatHall",
    title: "Long Hall Hearthstone",
    description: "Where scholars eat, argue and occasionally sleep through announcements.",
  },
];

/**
 * Region strings from the client's playerRegionChanged event, mapped to our names.
 * Empty on purpose: the prototype logs every region it sees to data/regions.json,
 * and we fill this table from that log rather than guessing internal names.
 */
const REGION_NAMES = {};

/** Original text for the welcome banner. */
const BANNER = {
  title: "Welcome to Morrowbrae College",
  body: "Prototype build. Map names are changing; tell us what still looks wrong with /report-text later on.",
};

/** Dialogue categories this prototype silences on every client. */
const DIALOGUE_POLICY = { floo: false };

module.exports = { GLOSSARY_VERSION, TERMS, MAP_LABELS, REGION_NAMES, BANNER, DIALOGUE_POLICY };
