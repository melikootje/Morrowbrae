// Pronoun sets and the one template function every server string goes through.
"use strict";

/** @typedef {{ subject: string, object: string, possessive: string, possessivePronoun: string, reflexive: string, plural: boolean }} PronounSet */
/** @typedef {{ sets: PronounSet[], nameOnly: boolean }} Pronouns */

/** @type {Record<string, PronounSet>} */
const PRESETS = {
  she: { subject: "she", object: "her", possessive: "her", possessivePronoun: "hers", reflexive: "herself", plural: false },
  he: { subject: "he", object: "him", possessive: "his", possessivePronoun: "his", reflexive: "himself", plural: false },
  they: { subject: "they", object: "them", possessive: "their", possessivePronoun: "theirs", reflexive: "themself", plural: true },
  it: { subject: "it", object: "it", possessive: "its", possessivePronoun: "its", reflexive: "itself", plural: false },
  xe: { subject: "xe", object: "xem", possessive: "xyr", possessivePronoun: "xyrs", reflexive: "xemself", plural: false },
  ze: { subject: "ze", object: "hir", possessive: "hir", possessivePronoun: "hirs", reflexive: "hirself", plural: false },
  fae: { subject: "fae", object: "faer", possessive: "faer", possessivePronoun: "faers", reflexive: "faerself", plural: false },
};

/** @type {Pronouns} */
const DEFAULT = { sets: [PRESETS.they], nameOnly: false };

const WORD = /^[\p{L}'-]{1,16}$/u;

/**
 * Parses what a player typed after "/pronouns".
 * Accepts presets ("she", "she they", "she/they"), "name" for name only,
 * or one custom set of five forms: "ve/ver/vis/vis/verself".
 * @param {string[]} args
 * @returns {Pronouns | string} the pronouns, or an error message
 */
function parse(args) {
  const words = args.join(" ").toLowerCase().split(/[\s,]+/).filter(Boolean);
  if (words.length === 0) return "Try /pronouns she, /pronouns they, /pronouns she they, /pronouns name, or five custom forms like ve/ver/vis/vis/verself.";
  if (words.length === 1 && (words[0] === "name" || words[0] === "none")) return { sets: [], nameOnly: true };

  // One custom set written as five slash-separated forms.
  if (words.length === 1 && words[0].split("/").length === 5) {
    const parts = words[0].split("/");
    if (!parts.every((p) => WORD.test(p))) return "Custom pronouns may use letters, apostrophes and hyphens, up to 16 characters each.";
    const [subject, object, possessive, possessivePronoun, reflexive] = parts;
    return { sets: [{ subject, object, possessive, possessivePronoun, reflexive, plural: false }], nameOnly: false };
  }

  // Presets, written as "she they" or "she/they" or "she/her".
  const keys = words.flatMap((w) => w.split("/"));
  const sets = [];
  for (const key of keys) {
    const preset = PRESETS[key];
    if (preset) {
      if (!sets.includes(preset)) sets.push(preset);
      continue;
    }
    // Allow the second half of a pair such as "she/her" or "he/him".
    if (Object.values(PRESETS).some((p) => p.object === key || p.possessive === key)) continue;
    return `Unknown pronoun "${key}". Presets: ${Object.keys(PRESETS).join(", ")}. For others, give five forms: subject/object/possessive/possessive-pronoun/reflexive.`;
  }
  return sets.length ? { sets: sets.slice(0, 3), nameOnly: false } : "No pronouns recognised.";
}

/** "she/her", "she/they", "ve/ver", or "name only". @param {Pronouns} p */
function label(p) {
  if (p.nameOnly || p.sets.length === 0) return "name only";
  if (p.sets.length === 1) return `${p.sets[0].subject}/${p.sets[0].object}`;
  return p.sets.map((s) => s.subject).join("/");
}

/** @param {string} s */
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/**
 * Fills a template with one character's name and pronouns.
 * Tokens: {name} {they} {them} {their} {theirs} {themself}, capitalised forms
 * such as {They} and {Their}, and verb helpers {s} {es} {is} {are} {has} {was}
 * that agree with the pronoun ("{they} look{s}" -> "she looks", "they look").
 * The first set is used; name-only players get their name everywhere.
 * @param {string} template
 * @param {{ name: string, pronouns: Pronouns }} who
 */
function render(template, who) {
  const set = who.pronouns.nameOnly ? null : who.pronouns.sets[0] ?? null;
  const possessiveName = /s$/i.test(who.name) ? `${who.name}'` : `${who.name}'s`;
  const plural = set ? set.plural : false;
  /** @type {Record<string, string>} */
  const forms = {
    name: who.name,
    they: set ? set.subject : who.name,
    them: set ? set.object : who.name,
    their: set ? set.possessive : possessiveName,
    theirs: set ? set.possessivePronoun : possessiveName,
    themself: set ? set.reflexive : who.name,
    s: plural ? "" : "s",
    es: plural ? "" : "es",
    is: plural ? "are" : "is",
    are: plural ? "are" : "is",
    has: plural ? "have" : "has",
    was: plural ? "were" : "was",
  };
  return template.replace(/\{([A-Za-z]+)\}/g, (whole, key) => {
    const lower = key.toLowerCase();
    if (!(lower in forms)) return whole;
    const value = forms[lower];
    return key[0] === key[0].toUpperCase() && key !== key.toLowerCase() ? cap(value) : value;
  });
}

module.exports = { PRESETS, DEFAULT, parse, label, render };
