// Small JSON file storage for profiles, reports and chat logs. Server-only.
// Good enough for a private group; swap for MySQL (Foundations' hmp-mysql) if it grows.
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const DATA = typeof __dirname === "string" ? path.join(__dirname, "..", "data") : path.join(process.cwd(), "morrowbrae-rp-data");
fs.mkdirSync(DATA, { recursive: true });

/** @param {string} name */
function readJson(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA, name), "utf8"));
  } catch {
    return fallback;
  }
}

/** Writes to a temporary file first so a crash never leaves half a file. @param {string} name @param {unknown} value */
function writeJson(name, value) {
  const file = path.join(DATA, name);
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(value, null, 2));
  fs.renameSync(`${file}.tmp`, file);
}

/** @param {string} name @param {unknown} record */
function appendLine(name, record) {
  fs.appendFileSync(path.join(DATA, name), `${JSON.stringify(record)}\n`);
}

/** Deletes chat logs older than the retention period. @param {number} days */
function pruneLogs(days) {
  const cutoff = Date.now() - days * 864e5;
  for (const file of fs.readdirSync(DATA)) {
    const m = /^chatlog-(\d{4}-\d{2}-\d{2})\.jsonl$/.exec(file);
    if (m && Date.parse(m[1]) < cutoff) fs.unlinkSync(path.join(DATA, file));
  }
}

const today = () => new Date().toISOString().slice(0, 10);

module.exports = { DATA, readJson, writeJson, appendLine, pruneLogs, today };
