import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalogs = {
  en: JSON.parse(await readFile(path.join(root, "assets", "i18n", "catalog.en.json"), "utf8")),
  cs: JSON.parse(await readFile(path.join(root, "assets", "i18n", "catalog.cs.json"), "utf8"))
};
const storage = new Map();
const requested = [];
let replacedWith = null;

globalThis.location = {
  href: "https://garden.example/?lang=cs",
  search: "?lang=cs",
  replace(value) { replacedWith = value; },
  reload() { throw new Error("reload should not be needed"); }
};
globalThis.localStorage = {
  getItem(key) { return storage.has(key) ? storage.get(key) : null; },
  setItem(key, value) { storage.set(key, String(value)); }
};
globalThis.fetch = async url => {
  const match = String(url).match(/catalog\.([^.]+(?:-[^.]+)?)\.json$/u);
  const locale = match && match[1];
  requested.push(locale);
  return locale && catalogs[locale]
    ? { ok: true, async json() { return catalogs[locale]; } }
    : { ok: false, status: 404, async json() { return {}; } };
};

const require = createRequire(import.meta.url);
const i18n = require(path.join(root, "lib", "i18n.js"));
await i18n.bootstrap();

assert.equal(i18n.locale, "cs");
assert.deepEqual(requested, ["en", "cs"]);
assert.notEqual(i18n.translateValue("Garden"), "Garden");
assert.match(i18n.translateValue("Page 2 of 5"), /2/u);
assert.match(i18n.translateValue("Page 2 of 5"), /5/u);
assert.equal(i18n.t("language.label", null, "Language").length > 0, true);
assert.equal(i18n.number(1234.5).includes(","), true);
assert.equal(i18n.normalizeLocale("pl-PL"), "pl");
assert.equal(i18n.normalizeLocale("PL_pl"), "pl");

i18n.setLocaleAndReload("pt");
assert.equal(storage.get(i18n.STORAGE_KEY), "pt-BR");
assert.match(replacedWith, /[?&]lang=pt-BR(?:&|$)/u);

console.log("i18n runtime tests passed.");

// Reverse lookup of English runtime text (the game composes English, the page shows the
// player's language). Catch-all and wrong templates must not hide or mix up text.
i18n.clearMissing();
assert.equal(i18n.translateValue("1 share"), "1 žeton", "a message with a placeholder is matched with its plural form");
assert.equal(i18n.translateValue("12 shares"), "12 žetonů");
assert.match(
  i18n.translateValue("Camille will add cherries to the pantry plan and note what remains for others."),
  /: třešně\./u,
  "a name the game lower-cases is still found, and stays lower-case"
);
assert.equal(
  i18n.translateValue("Learned practice · safe rainwater chain · woody-bed monitoring"),
  `${i18n.t("systems.learned", { practice: "" }).replace(/\s*$/u, "")} ${i18n.translateValue("safe rainwater chain")} · ${i18n.translateValue("woody-bed monitoring")}`,
  "each item of a list joined with · is translated"
);
assert.equal(i18n.translateValue("Chapter 1: At the edge of Menet"), i18n.t("story.chapterAria", { number: 1, title: i18n.translateValue("At the edge of Menet") }),
  "a count placeholder only takes a number, so a chapter title is not split at \"of\"");
assert.equal(i18n.translateValue("🔥 Hot-bed idea"), `🔥 ${i18n.translateValue("Hot-bed idea")}`, "an emoji before a known text is kept");
const spring = i18n.translateValue("Spring");
const summer = i18n.translateValue("Summer");
assert.equal(i18n.translateValue("🌸 Spring · ☀️ Summer"), `🌸 ${spring} · ☀️ ${summer}`, "every item of an emoji list is translated");
assert.equal(
  i18n.translateValue("🗓️ Not now — carrots and beets are sown while the soil is warm, so the roots can size up before the cold. Plantable: 🌸 Spring · ☀️ Summer").endsWith(`🌸 ${spring} · ☀️ ${summer}`),
  true,
  "a season list inside a sentence is translated item by item"
);
const unknownSentence = "Choose a path that nobody has walked before today";
assert.equal(i18n.translateValue(unknownSentence), unknownSentence, "an unknown sentence is not half translated by a short template");
assert.equal(i18n.translateValue("Water cannot jump there yet."), "Water cannot jump there yet.");
const reported = i18n.missing.map(entry => entry.value);
assert.ok(reported.includes(unknownSentence) && reported.includes("Water cannot jump there yet."), "untranslated sentences are reported, not hidden by catch-all templates");
const localized = `${i18n.translateValue("Spring")} — ${i18n.t("common.current", null, "current")}`;
i18n.clearMissing();
i18n.translateValue(localized);
assert.deepEqual(i18n.missing, [], "text already in the player's language is not reported");

// Starting with a slow or broken connection: both catalogues are asked for at once,
// each once more when it fails, and the page never mixes two languages.
{
  const { default: vm } = await import("node:vm");
  const source = await readFile(path.join(root, "lib", "i18n.js"), "utf8");
  // what: for each locale, the answers in turn (true: the catalogue, false: a failure)
  const start = async (lang, what) => {
    const asked = [];
    const waiting = [];
    const kept = new Map();
    const page = {
      URL, URLSearchParams, Intl, console: { warn() {}, info() {} }, setTimeout: run => setTimeout(run, 0),
      location: { href: `https://garden.example/?lang=${lang}`, search: `?lang=${lang}` },
      localStorage: { getItem: key => kept.get(key) || null, setItem: (key, value) => kept.set(key, value) },
      document: { documentElement: { dataset: {} }, readyState: "complete", querySelector: () => null },
      fetch: url => new Promise((resolve, reject) => {
        const locale = /catalog\.(.+)\.json$/u.exec(String(url))[1];
        asked.push(locale);
        waiting.push(() => what[locale].shift() ? resolve({ ok: true, json: async () => catalogs[locale] }) : reject(new TypeError("network")));
      })
    };
    page.document.createTreeWalker = () => ({ nextNode: () => null });
    vm.createContext(page);
    vm.runInContext(source, page);
    const started = page.PermacultureI18n.bootstrap().then(() => null, error => error);
    const together = asked.slice();
    let error;
    started.then(value => { error = value; });
    while (error === undefined) { waiting.splice(0).forEach(answer => answer()); await new Promise(resolve => setTimeout(resolve, 1)); }
    return { asked, together, error, i18n: page.PermacultureI18n, page, kept };
  };
  const both = await start("cs", { en: [true], cs: [true] });
  assert.deepEqual(both.together, ["en", "cs"], "both catalogues are asked for side by side, English first");
  assert.equal(both.i18n.translateValue("Garden"), "Zahrada");
  const again = await start("cs", { en: [false, true], cs: [false, true] });
  assert.equal(again.error, null, "a catalogue that failed once is asked for again");
  assert.equal(again.i18n.translateValue("Garden"), "Zahrada");
  assert.deepEqual((await start("en", { en: [true] })).asked, ["en"], "an English player asks for English only");
  const noEnglish = await start("cs", { en: [false, false], cs: [true] });
  assert.match(String(noEnglish.error), /locale_english_missing/, "without English another language does not start half translated");
  assert.equal(noEnglish.i18n.t("boot.error.retry", null, "Try again"), catalogs.cs.messages["boot.error.retry"], "the retry speaks the player's language when that catalogue is here");
  const noOwn = await start("cs", { en: [true], cs: [false, false] });
  assert.equal(noOwn.error, null);
  assert.equal(noOwn.i18n.locale, "en", "without the player's language the visit is an English one, and says so");
  assert.equal(noOwn.page.document.documentElement.lang, "en");
  assert.equal(noOwn.i18n.translateValue("Garden"), "Garden");
  assert.equal(noOwn.kept.size, 0, "the player's choice is not changed");
  const englishAlone = await start("en", { en: [false, false] });
  assert.equal(englishAlone.error, null, "an English game starts with the words in its own source");
}

// the loading line in lib/i18n.js says what each catalogue says, before any catalogue arrives
{
  const { readdir } = await import("node:fs/promises");
  const source = await readFile(path.join(root, "lib", "i18n.js"), "utf8");
  for (const file of (await readdir(path.join(root, "assets", "i18n"))).filter(name => /^catalog\..+\.json$/u.test(name))) {
    const catalog = JSON.parse(await readFile(path.join(root, "assets", "i18n", file), "utf8"));
    const locale = file.slice("catalog.".length, -".json".length);
    const text = (catalog.messages || catalog)["boot.preparing"];
    assert.ok(source.includes(JSON.stringify(locale) + ": " + JSON.stringify(text)), `BOOT_PREPARING in lib/i18n.js says what ${file} says`);
  }
}

console.log("i18n reverse lookup tests passed.");
