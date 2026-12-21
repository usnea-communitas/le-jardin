// The finale and the season album. The finale: once the guided journey's first
// cycle is complete, at a calm moment, the player's own garden comes alive and
// says what the player really did; it can be skipped, leads to the reflection,
// plays again from there, stands still under reduced motion, says the ending's
// words once and never comes back by itself. The album (lib/album.js): a small
// picture of the garden at each season change, kept in the save and the garden
// file, compared under a slider in the Garden Book and in the reflection.
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { chromium } from "./load-playwright.mjs";

const require = createRequire(import.meta.url);
const workshop = require("../lib/workshop.js");
const gardenFile = require("../lib/garden-file.js");
const { RESIDENTS } = require("../lib/wildlife.js");

const baseUrl = process.env.GAME_URL || "http://127.0.0.1:8787/";
const at = query => new URL(query, baseUrl).href;
const check = (condition, message, evidence) => {
  if (!condition) throw new Error(message + (evidence === undefined ? "" : "\nEvidence: " + JSON.stringify(evidence, null, 2)));
  console.log("PASS  " + message);
};

const OWN = workshop.PERSONAL_SAVE_KEY;
const element = (id, type, x, y, placedAtTurn = 0, more = {}) => ({ id, type, x, y, placedAtTurn, ...more });
// five acts are done and nothing has been given yet: the gift completes the cycle
const almost = {
  placed: [element("p1", "mulch", 30, 46), element("p2", "herbspiral", 37, 42), element("p3", "rain", 62, 34, 1), element("p4", "bughotel", 16, 62, 1), element("p5", "pollinator", 48, 64, 1)],
  shares: 7, budget: 210, pool: 65, goodwill: 0, given: 0, sharedActs: 0, awarded: [], market: [],
  storySeen: true, introSeen: true, mode: "guided", journeyMoments: ["soil", "water", "food", "shelter", "challenge"], gardenEffects: { rain: 1 },
  discovered: ["mulch+herbspiral"], seenWildlife: ["worm", "fungi", "bee", "butterfly", "bird", "hedgehog", "ladybug", "beetle", "frog", "mushroom"], muted: false, playerName: "", season: "Summer", seasonTurns: 1,
  seedStock: { crop_potato: 2 }, harvestEver: true, gatesPlayed: { rain: 1 }, finaleSeen: false,
  unlocksSeen: ["sharing", "seedbank", "kitchen", "askgarden", "seedsaved"],
  // read already: an unread chapter comes back a moment after `quiet`, over the
  // button a slower engine (WebKit in CI) is about to click
  residentBeatsSeen: RESIDENTS.flatMap(resident => resident.beats.map(beat => beat.id))
};
const { finaleSeen, ...withoutFinale } = almost;
const finishedLongAgo = { ...withoutFinale, sharedActs: 2, journeyMoments: [...almost.journeyMoments, "share"] };

const browser = await chromium.launch({ headless: true });
const errors = [];
let apiCalls = 0;
const quiet = {
  gardenWhisper: null, gardenWhisperQueue: [], unlockCard: null, residentStory: null, pestStory: null, gardenReflection: null, gardenReflectionQueue: [],
  guildCard: null, guildCardQueue: [], arrivalQueue: [], returnQueue: [], inspectCritter: null, visit: null, gardenCinematic: null, gate: null
};
const finale = page => page.locator('[data-pg-dialog="garden-finale"]');
const visible = locator => locator.waitFor({ state: "visible", timeout: 12000 });
const gone = locator => locator.waitFor({ state: "detached", timeout: 5000 });
const state = (page, key) => page.evaluate(k => window.__PERMAGARDEN_APP__.state[k], key);
const set = (page, patch) => page.evaluate(p => new Promise(resolve => window.__PERMAGARDEN_APP__.setState(p, resolve)), patch);
const saved = (page, key = OWN) => page.evaluate(k => JSON.parse(localStorage.getItem(k) || "null"), key);
const focused = page => page.evaluate(() => document.activeElement && (document.activeElement.dataset.testid || document.activeElement.id));

async function ready(page) {
  await page.waitForFunction(() => window.__PERMAGARDEN_APP__ && window.__PERMAGARDEN_APP__.state, null, { timeout: 15000 });
}
// counts what the garden says, and says nothing aloud
async function listen(page) {
  await page.evaluate(() => {
    const app = window.__PERMAGARDEN_APP__;
    window.__said = [];
    app.speakGarden = id => { window.__said.push(id); return null; };
  });
}
async function open(save, { query = "?lang=en", viewport = { width: 1440, height: 900 }, reducedMotion = "no-preference" } = {}) {
  const context = await browser.newContext({ viewport, reducedMotion, acceptDownloads: true });
  const page = await context.newPage();
  page.on("pageerror", error => errors.push("pageerror: " + error.message));
  page.on("console", message => { if (message.type() === "error" && !/status=2152398850/.test(message.text())) errors.push("console: " + message.text()); });
  await page.route("**/api/garden-reflection", route => { apiCalls += 1; return route.fulfill({ status: 503, contentType: "application/json", body: "{}" }); });
  await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
  await ready(page);
  await page.evaluate(([key, value]) => { localStorage.clear(); localStorage.setItem(key, value); }, [OWN, JSON.stringify(save)]);
  await page.goto(at(query), { waitUntil: "domcontentloaded" });
  await ready(page);
  await page.waitForFunction(count => window.__PERMAGARDEN_APP__?.state?.placed.length === count, save.placed.length, { timeout: 15000 });
  await listen(page);
  return { context, page };
}
async function nextSeason(page) {
  const turn = await state(page, "seasonTurns");
  await set(page, quiet);
  await page.evaluate(() => { const app = window.__PERMAGARDEN_APP__, order = ["Spring", "Summer", "Autumn", "Winter"]; app._applySeasonNow(order[(order.indexOf(app.state.season) + 1) % 4]); });
  await page.waitForFunction(n => window.__PERMAGARDEN_APP__.state.seasonTurns === n && !window.__PERMAGARDEN_APP__._seasonChanging, turn + 1, { timeout: 8000 });
  await page.waitForTimeout(100);
  await set(page, quiet);
}

try {
  // 1. The gift completes the cycle; the finale waits for a calm moment.
  {
    const { context, page } = await open(almost);
    await page.waitForTimeout(3500);
    check(await finale(page).count() === 0, "no finale before the cycle is complete");
    await page.evaluate(() => window.__PERMAGARDEN_APP__.shareSeed("crop_potato"));
    await page.waitForTimeout(100);
    await set(page, { ...quiet, plantType: "crop_potato" });
    await page.waitForTimeout(3500);
    check(await finale(page).count() === 0 && !(await state(page, "finaleSeen")), "the finale does not interrupt a planting in hand");
    await set(page, { ...quiet, plantType: null, bookOpen: true, bookTab: "elements", bookLeaf: 0 });
    await page.waitForTimeout(3000);
    check(await finale(page).count() === 0, "nor does it open over another dialog");
    await set(page, { ...quiet, bookOpen: false });
    await visible(finale(page));
    check(true, "at a calm moment the finale opens by itself");
    check(await focused(page) === "pg-finale-title", "the focus is on its title", await focused(page));
    const lines = await page.locator(".pg-finale-lines li").allInnerTexts();
    check(lines.length === 6, "six lines, one for each act", lines);
    check(/Mulch.*\+.*Herb spiral|Herb spiral.*\+.*Mulch/i.test(lines[0]), "the soil line names the relationship in this garden", lines[0]);
    check(/Rain harvesting/.test(lines[1]) && /Bug hotel/.test(lines[3]) && /Flower strip/i.test(lines[3]) && /Potato/i.test(lines[4]), "the lines name this garden's rain, habitat and first gift", lines);
    const standing = await page.locator(".pg-finale .pg-gp-item").count();
    check(standing === almost.placed.length, "the picture holds the player's own elements", standing);
    check((await page.getByTestId("finale-leave").innerText()).includes("Skip"), "it can be skipped from the first moment");
    await page.waitForFunction(() => window.__PERMAGARDEN_APP__.state.gardenFinale?.done, null, { timeout: 16000 });
    check((await page.evaluate(() => window.__said.filter(id => id === "ending").length)) === 1, "the ending's words are said once, at the end of the scene");
    await page.keyboard.press("Tab");
    check(await focused(page) === "finale-reflect", "the first Tab reaches the way to the reflection", await focused(page));
    await page.keyboard.press("Enter");
    await gone(finale(page));
    await visible(page.locator('[data-pg-dialog="summary"], .pg-summary-map').first());
    await page.waitForTimeout(400);
    check((await page.evaluate(() => window.__said.filter(id => id === "ending").length)) === 1, "the reflection opens without saying them again");

    // again, from the reflection
    await page.getByTestId("finale-replay").click();
    await visible(finale(page));
    check(await page.getByTestId("finale-leave").count() === 0 && /Back to my reflection/.test(await page.getByTestId("finale-reflect").innerText()), "played again from the reflection, it leads back there");
    await page.keyboard.press("Escape");
    await gone(finale(page));
    await page.waitForFunction(() => document.activeElement?.dataset.testid === "finale-replay", null, { timeout: 3000 });
    check(await state(page, "showSummary"), "Escape returns to the reflection and to its button");
    await page.evaluate(() => window.__PERMAGARDEN_APP__.closeSummary());

    // once
    const kept = await saved(page);
    check(kept.finaleSeen === true && kept.firstGift.kind === "seed" && kept.firstGift.key === "crop_potato" && kept.gardenAlbum.length === 1, "the save keeps that it was seen, the first gift and a picture", { seen: kept.finaleSeen, gift: kept.firstGift, album: kept.gardenAlbum });
    await page.reload({ waitUntil: "domcontentloaded" });
    await ready(page);
    await page.waitForTimeout(500);
    await set(page, quiet);
    await page.waitForTimeout(5000);
    check(await finale(page).count() === 0, "after a reload it does not come again");
    await context.close();
  }

  // 2. Skipping, reduced motion and a garden from before the finale.
  {
    const { context, page } = await open({ ...almost, journeyMoments: finishedLongAgo.journeyMoments, sharedActs: 2 }, { reducedMotion: "reduce", viewport: { width: 390, height: 844 } });
    await set(page, quiet);
    await visible(finale(page));
    await page.waitForTimeout(200);
    const still = await page.evaluate(() => {
      const root = document.querySelector(".pg-finale");
      return { done: window.__PERMAGARDEN_APP__.state.gardenFinale.done, moving: root.getAnimations({ subtree: true }).length, video: root.querySelectorAll("video").length,
        hidden: [...root.querySelectorAll(".pg-finale-lines li, .pg-gp-item, blockquote")].filter(node => getComputedStyle(node).opacity !== "1").length, wide: root.scrollWidth > root.clientWidth };
    });
    check(still.done && !still.moving && !still.video && !still.hidden && !still.wide, "with reduced motion everything is there at once and nothing moves", still);
    check(/2 gifts have gone out/.test(await page.locator(".pg-finale-lines").innerText()), "a first gift the game does not know is not made up");
    const small = await page.evaluate(() => [...document.querySelectorAll(".pg-finale button")].map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round(r.bottom)]; }));
    check(small.every(([w, h, bottom]) => w >= 44 && h >= 44 && bottom <= 844), "on a phone both buttons are in sight and large enough", small);
    await page.getByTestId("finale-leave").click();
    await gone(finale(page));
    await page.waitForTimeout(1500);
    check(!(await state(page, "showSummary")) && !(await page.evaluate(() => window.__said.includes("ending"))), "skipped, it goes back to the garden and stays silent");
    await context.close();

    const old = await open(finishedLongAgo);
    await set(old.page, quiet);
    await old.page.waitForTimeout(5000);
    await set(old.page, quiet);
    await old.page.waitForTimeout(2500);
    check(await state(old.page, "finaleSeen") === true && await finale(old.page).count() === 0, "a garden finished before the game had a finale is not interrupted");
    await set(old.page, quiet);
    await old.page.getByTestId("reflection-button").first().click();
    await visible(old.page.getByTestId("finale-replay"));
    check(true, "its reflection offers the scene");
    await old.context.close();
  }

  // 3. The album: a picture at each season change, compared in the book.
  {
    const { context, page } = await open({ ...almost, finaleSeen: true, seasonTurns: 0 });
    await set(page, { ...quiet, bookOpen: true, bookTab: "album", bookLeaf: 0 });
    check(/Your garden today/.test(await page.locator(".pg-book").innerText()) && await page.getByTestId("album-slider").count() === 0, "before the first season change the album shows today's garden");
    await set(page, { bookOpen: false });
    await nextSeason(page);
    await page.evaluate(() => { const app = window.__PERMAGARDEN_APP__; app.setState(s => ({ placed: [...s.placed, { id: "p6", type: "compost", x: 24, y: 70, placedAtTurn: 1 }, { id: "p7", type: "birdbath", x: 74, y: 60, placedAtTurn: 1 }] })); });
    await set(page, quiet);
    const first = (await saved(page)).gardenAlbum;
    check(first.length === 1 && first[0].season === "Summer" && first[0].turn === 0 && JSON.stringify(first[0].items) === JSON.stringify(almost.placed.map(p => [p.type, p.x, p.y])), "the season that ended is kept as types and places only", first);
    await set(page, { bookOpen: true, bookTab: "album", bookLeaf: 0 });
    const slider = page.getByTestId("album-slider");
    await visible(slider);
    check(/New since then: 2 elements/.test(await page.getByTestId("album-change").innerText()), "one sentence says what is new", await page.getByTestId("album-change").innerText());
    const edge = () => page.evaluate(() => { const box = document.querySelector(".pg-compare-view").getBoundingClientRect(), line = document.querySelector(".pg-compare-edge").getBoundingClientRect(); return Math.round((line.left + line.width / 2 - box.left) / box.width * 100); });
    // the book puts the focus on its close button as it opens: take it from there
    await page.waitForFunction(() => document.activeElement?.closest(".pg-book"));
    await page.waitForTimeout(200);
    await slider.focus();
    const leaf = await state(page, "bookLeaf");
    for (let i = 0; i < 10; i += 1) await page.keyboard.press("ArrowRight");
    check(await slider.inputValue() === "60" && Math.abs(await edge() - 60) <= 1 && await state(page, "bookLeaf") === leaf, "arrow keys move the edge and do not turn the page", { value: await slider.inputValue(), edge: await edge() });
    check(await slider.getAttribute("aria-valuetext") === "Then 60%" && !!(await slider.getAttribute("aria-label")), "the slider has a name and says its value");
    await page.keyboard.press("Home");
    check(Math.abs(await edge()) <= 1, "Home shows only today's garden");
    await set(page, { bookOpen: false });

    await nextSeason(page);
    await set(page, { bookOpen: true, bookTab: "album", bookLeaf: 0 });
    await page.getByTestId("album-pick").selectOption("1");
    check(/The same elements|No longer|New since/.test(await page.getByTestId("album-change").innerText()) && await state(page, "albumThen") === 1, "another season can be chosen", await page.getByTestId("album-change").innerText());
    await set(page, { bookOpen: false, showSummary: true });
    check(await page.locator('.pg-summary-album [data-testid="album-slider"]').count() === 1, "the reflection compares the same two gardens");
    await set(page, { showSummary: false });
    for (let i = 0; i < 12; i += 1) await nextSeason(page);
    const album = (await saved(page)).gardenAlbum;
    check(album.length === 12 && album[0].turn === 0 && album[11].turn === 13 && JSON.stringify(album).length < 8000, "the album keeps the first and the latest eleven, and stays small", { turns: album.map(p => p.turn), size: JSON.stringify(album).length });

    // the garden file carries it
    await set(page, quiet);
    await page.getByTestId("garden-file-open").click();
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("garden-file-save").click()]);
    const inFile = JSON.parse(gardenFile.unpack(await readFile(await download.path(), "utf8")).garden).gardenAlbum;
    check(JSON.stringify(inFile) === JSON.stringify(album), "the garden file carries the album");
    await page.keyboard.press("Escape");

    // a workshop on the same device has its own
    await page.goto(at("?workshop=1&lang=en&act=3"), { waitUntil: "domcontentloaded" });
    await ready(page);
    await page.getByTestId("workshop-begin").waitFor({ state: "visible", timeout: 15000 });
    await Promise.all([page.waitForNavigation({ waitUntil: "domcontentloaded" }), page.getByTestId("workshop-begin").click()]);
    await ready(page);
    await page.waitForFunction(() => window.__PERMAGARDEN_APP__?.state?.placed.length > 0, null, { timeout: 15000 });
    check((await state(page, "gardenAlbum")).length === 0, "a workshop starts with an empty album");
    await nextSeason(page);
    check((await saved(page, workshop.SAVE_KEY)).gardenAlbum.length === 1 && JSON.stringify((await saved(page)).gardenAlbum) === JSON.stringify(album), "it keeps its own pictures and leaves the player's alone");
    await context.close();
  }

  // 4. A damaged album is cleaned, and starting over clears it.
  {
    const picture = { season: "Spring", turn: 0, items: [["mulch", 30, 46], ["toString", 1, 1], ["rain", "x", 3], ["compost", 900, -4]], pairs: -3, neighbours: "many" };
    const { context, page } = await open({ ...almost, finaleSeen: true, gardenAlbum: [picture, null, { season: "Monsoon", turn: 1, items: [] }, { ...picture, turn: 99 }], firstGift: { kind: "constructor", key: "name" } });
    check(JSON.stringify(await state(page, "gardenAlbum")) === JSON.stringify([{ season: "Spring", turn: 0, items: [["mulch", 30, 46], ["compost", 100, 0]], pairs: 0, neighbours: 0 }]) && await state(page, "firstGift") === null, "a damaged album keeps only what is whole", await state(page, "gardenAlbum"));
    await set(page, quiet);
    page.once("dialog", dialog => dialog.accept());
    await page.evaluate(() => window.__PERMAGARDEN_APP__.resetGarden());
    await page.waitForTimeout(300);
    check((await state(page, "gardenAlbum")).length === 0 && !(await state(page, "finaleSeen")) && ((await saved(page))?.gardenAlbum || []).length === 0, "starting over clears the album and the finale");
    await context.close();
  }

  check(apiCalls === 0, "nothing was sent to the Living Lesson API", apiCalls);
  check(errors.length === 0, "no errors in the console", errors);
  console.log("Finale and season album journey passed.");
} finally {
  await browser.close();
}
