import http from "node:http";
import path from "node:path";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import playwright from "./load-playwright.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const supportedLocales = ["cs", "de", "fr", "es", "pt-BR", "pl", "ru", "zh-CN"];
const localeArgumentIndex = process.argv.indexOf("--locale");
const targetLocale = localeArgumentIndex >= 0 ? process.argv[localeArgumentIndex + 1] : "cs";
if (!supportedLocales.includes(targetLocale)) {
  throw new Error(
    `Unsupported --locale ${JSON.stringify(targetLocale)}. Expected one of: ${supportedLocales.join(", ")}.`
  );
}
const browserLocales = {
  cs: "cs-CZ",
  de: "de-DE",
  fr: "fr-FR",
  es: "es-ES",
  "pt-BR": "pt-BR",
  pl: "pl-PL",
  ru: "ru-RU",
  "zh-CN": "zh-CN"
};

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".webm": "video/webm"
};

async function staticResponse(request, response) {
  try {
    const url = new URL(request.url || "/", "http://127.0.0.1");
    const relative = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname).replace(/^[/\\]+/, "");
    const filename = path.resolve(root, relative);
    if (filename !== root && !filename.startsWith(root + path.sep)) throw new Error("outside_root");
    const info = await stat(filename);
    if (!info.isFile()) throw new Error("not_file");
    response.writeHead(200, {
      "Content-Type": mime[path.extname(filename).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    response.end(await readFile(filename));
  } catch (_) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
  }
}

const server = http.createServer((request, response) => void staticResponse(request, response));
await new Promise((resolve, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", resolve);
});
const address = server.address();
const baseUrl = `http://127.0.0.1:${address.port}/`;

const types = [
  "compost", "hugel", "rain", "mulch", "bughotel", "arch", "herbspiral",
  "pollinator", "greenhouse", "seedbank", "birdbath", "birdhouse", "bench",
  "sign", "appletree", "kitchen", "crop_potato", "crop_root", "crop_leafy",
  "crop_cabbage", "crop_herb"
];
const guilds = [
  "hotbed", "dripcorner", "foodforest", "pollinatorpair", "seedlibrary",
  "classroom", "nectarcover", "pestpatrol"
];
const wildlife = [
  "worm", "winecap", "oyster", "field", "bee", "butterfly", "bird",
  "hedgehog", "ladybug", "beetle"
];
const challenges = [
  "mulch", "compost", "hugel", "rain", "kitchen", "ladybug", "bee",
  "shelter", "pexeso", "seeds", "quiz"
];
const challengeTargets = {
  mulch: "Summer",
  compost: "Autumn",
  hugel: "Spring",
  rain: "Spring",
  kitchen: "Autumn",
  ladybug: "Summer",
  bee: "Autumn",
  shelter: "Winter",
  pexeso: "Spring",
  seeds: "Autumn",
  quiz: "Summer"
};

const placed = types.map((type, index) => ({
  id: `audit-${type}`,
  type,
  x: 10 + (index % 6) * 15,
  y: 24 + Math.floor(index / 6) * 19,
  stage: 3,
  placedAtTurn: 0,
  paidMethod: "barter",
  paidAmount: 1
}));

const savedState = {
  placed,
  shares: 28,
  budget: 480,
  pool: 82,
  goodwill: 10,
  given: 12,
  awarded: [],
  market: [],
  lastCommunityCheck: null,
  storySeen: true,
  introSeen: true,
  mode: "guided",
  journeyMoments: ["soil", "water", "food", "shelter", "share", "challenge"],
  gardenEffects: Object.fromEntries(challenges.map(key => [key, 1])),
  lastChallengeKey: "quiz",
  gardenReflectionsSeen: [],
  acknowledgedGardenReflectionsV2: [],
  pendingGardenReflections: [],
  pendingGardenWhispers: [],
  pendingGuildCards: [],
  pendingArrivals: [],
  livingLessonExperiment: null,
  livingLessonHistory: [],
  communityMemory: [
    {
      id: "audit-community-1",
      person: "Camille",
      // as the game writes it: the offer's text in lower case
      text: "Camille offered raked autumn leaves from the village path. Taking it records help received as well as help given."
    },
    {
      id: "audit-community-2",
      person: "Noa",
      text: "Noa offered seeds labelled with where and when they thrived. Taking it records help received as well as help given."
    }
  ],
  reflectionOpened: true,
  reflectionNote: "",
  endingSeen: false,
  discovered: guilds,
  guildVoicePlayed: true,
  seenWildlife: wildlife,
  sharedActs: 4,
  rewardedGiftTypes: ["compost", "mulch", "herbspiral"],
  seasonTurns: 8,
  seedAllowance: {},
  seedStock: {
    crop_potato: 2,
    crop_root: 2,
    crop_leafy: 2,
    crop_cabbage: 2,
    crop_herb: 2
  },
  unlocksSeen: ["sharing", "seedbank", "kitchen", "askgarden", "seedsaved"],
  grownHarvests: 12,
  preservedCount: 7,
  muted: true,
  playerName: "Alex",
  season: "Summer",
  springBonusDone: true,
  autumnHarvestDone: true,
  rakeRewardDone: true,
  springForageDone: true,
  springSprouts: 0,
  leafPiles: 0,
  cherryPicks: 0,
  returnQueue: [],
  basket: {
    cherries: 3,
    potato: 2,
    root: 2,
    leafy: 2,
    cabbage: 2,
    herb: 2
  },
  materials: { planks: 1, window: 1, bricks: 1, straw: 1 },
  harvestEver: true,
  gatesPlayed: Object.fromEntries(challenges.map(key => [key, 1])),
  guests: wildlife,
  visitsDone: Object.fromEntries(wildlife.map(key => [key, "won"])),
  visitSeason: "Summer",
  pendingVisit: null,
  lastSystemChange: null,
  payWith: "shares",
  residentBeatsSeen: [],
  residentSeasons: { hedgehog: 4, bee: 4, worm: 4 },
  residentWinters: { hedgehog: 2, bee: 2, worm: 2 },
  pestActive: null,
  pestSeasons: {},
  pestCleared: {},
  pestRelief: {},
  pestBeatsSeen: [],
  pestLastSettled: null,
  _n: 40,
  _g: 8
};

const browser = await playwright.chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
  locale: browserLocales[targetLocale]
});
await context.addInitScript(({ key, state }) => {
  localStorage.setItem(key, JSON.stringify(state));
}, { key: "permagarden_v2", state: savedState });
const page = await context.newPage();
const browserErrors = [];
let activeScenario = "bootstrap";
page.on("pageerror", error => browserErrors.push(`pageerror: ${error.message}`));
page.on("console", message => {
  if (
    message.type() === "error" ||
    (message.type() === "warning" && /\[dc-runtime\]|\[template\]|never resolved/u.test(message.text()))
  ) browserErrors.push(`console ${message.type()}: ${message.text()}`);
});

const quietState = {
  story: false,
  intro: false,
  headerMenuOpen: false,
  bookOpen: false,
  kitchenOpen: false,
  seedbankOpen: false,
  livingLesson: null,
  residentStory: null,
  pestStory: null,
  unlockCard: null,
  gardenWhisper: null,
  gardenWhisperReplay: null,
  gardenReflection: null,
  gardenCinematic: null,
  gate: null,
  visit: null,
  inspectCritter: null,
  arrivalQueue: [],
  returnQueue: [],
  guildCard: null,
  guildReview: false,
  showGuilds: false,
  showSummary: false,
  toast: null
};

async function settle() {
  await page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  ));
  await page.waitForTimeout(25);
}

async function setState(patch) {
  await page.evaluate(({ quiet, next }) => {
    const app = window.__PERMAGARDEN_APP__;
    for (const key of [
      "_residentStoryT", "_pestStoryT", "_unlockT", "_whisperStartT",
      "_reflectionT", "_cinematicVoiceT", "_gateIv"
    ]) {
      if (app[key]) {
        clearTimeout(app[key]);
        clearInterval(app[key]);
      }
      app[key] = null;
    }
    // A challenge's board holds React elements (icons). Built here, in the page, as
    // the game builds it; sent from Node they would arrive as plain objects.
    if (next.gate && next.gate.d === "init") {
      next = { ...next, gate: { ...next.gate, d: app.gateDefs()[next.gate.key].init(app.state, next.gate.target) } };
    }
    app.setState({ ...quiet, ...next });
  }, { quiet: quietState, next: patch });
  await settle();
}

const scenarios = [];
const missing = new Map();

async function capture(label) {
  const result = await page.evaluate(() => {
    const dialog = [...document.querySelectorAll("[data-pg-dialog]")].find(element => {
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      return style.display !== "none" && style.visibility !== "hidden" &&
        box.width > 1 && box.height > 1;
    });
    const root = document.documentElement;
    const rect = dialog?.getBoundingClientRect();
    const clipped = dialog
      ? [...dialog.querySelectorAll("button,h1,h2,h3,label")]
        .filter(element => {
          const style = getComputedStyle(element);
          const box = element.getBoundingClientRect();
          return box.width > 1 && box.height > 1 &&
            style.whiteSpace === "nowrap" &&
            style.overflowX === "hidden" &&
            element.scrollWidth > element.clientWidth + 3;
        })
        .map(element => (element.textContent || element.getAttribute("aria-label") || "").trim().slice(0, 120))
        .filter(Boolean)
      : [];
    // A dialog, a progress bar or a labelled element with an empty accessible name
    // (an aria-label that came out empty, or a dialog with no label at all).
    const unnamed = [...document.querySelectorAll('[role="dialog"],[role="progressbar"],[aria-label]')]
      .filter(element => {
        const box = element.getBoundingClientRect();
        if (box.width <= 1 || box.height <= 1 || element.closest('[aria-hidden="true"]')) return false;
        if (element.hasAttribute("aria-labelledby")) {
          return !element.getAttribute("aria-labelledby").split(/\s+/)
            .some(id => (document.getElementById(id)?.textContent || "").trim());
        }
        return !(element.getAttribute("aria-label") || "").trim();
      })
      .map(element => element.getAttribute("data-pg-dialog") || element.className || element.tagName.toLowerCase());
    const result = {
      unnamed,
      missing: window.PermacultureI18n?.missing || [],
      overflow: root.scrollWidth > window.innerWidth + 1,
      dialogOverflow: rect
        ? rect.left < -1 || rect.right > window.innerWidth + 1 || rect.top < -1 || rect.bottom > window.innerHeight + 1
        : false,
      clipped
    };
    window.PermacultureI18n?.clearMissing?.();
    return result;
  });
  scenarios.push({
    label,
    overflow: result.overflow,
    dialogOverflow: result.dialogOverflow,
    clipped: result.clipped,
    unnamed: result.unnamed
  });
  for (const entry of result.missing) {
    if (!missing.has(entry.value)) missing.set(entry.value, { count: 0, scenarios: new Set() });
    const saved = missing.get(entry.value);
    saved.count += entry.count;
    saved.scenarios.add(label);
  }
}

async function scenario(label, patch) {
  activeScenario = label;
  await setState(patch);
  await capture(label);
}

try {
  await page.goto(`${baseUrl}?lang=${encodeURIComponent(targetLocale)}`, { waitUntil: "networkidle" });
  await page.waitForFunction(locale =>
    window.__PERMAGARDEN_APP__ && window.PermacultureI18n?.locale === locale,
  targetLocale);
  await capture("startup");

  for (const mode of ["guided", "explore"]) {
    for (const season of ["Spring", "Summer", "Autumn", "Winter"]) {
      await scenario(`main:${mode}:${season}`, {
        mode,
        // as the game does when switching modes: the explore view opens the
        // design panel (systems, learned practices), the guided view folds it
        insightsExpanded: mode === "explore",
        season,
        springSprouts: season === "Spring" ? 3 : 0,
        cherryPicks: season === "Summer" ? 3 : 0,
        leafPiles: season === "Autumn" ? 3 : 0
      });
    }
  }
  await scenario("header-menu", { headerMenuOpen: true });
  await scenario("intro", { intro: true });

  for (let index = 0; index < 7; index += 1) {
    await scenario(`story:${index + 1}`, {
      story: true,
      storyStarted: true,
      storyPaused: true,
      storyScene: index,
      storyToIntro: true
    });
  }

  for (const type of types) {
    await scenario(`selected:${type}`, { selectedPlacedId: `audit-${type}` });
  }

  const bookTabs = ["elements", "wildlife", "guilds", "principles", "balance", "keeping"];
  for (const tab of bookTabs) {
    const leaves = await page.evaluate(bookTab => {
      const app = window.__PERMAGARDEN_APP__;
      return app.bookLeafCount(bookTab);
    }, tab);
    for (let leaf = 0; leaf < leaves; leaf += 1) {
      await scenario(`book:${tab}:${leaf}`, { bookOpen: true, bookTab: tab, bookLeaf: leaf });
    }
  }

  await scenario("kitchen:overview", { kitchenOpen: true });
  for (const key of ["cherries", "potato", "root", "leafy", "cabbage", "herb"]) {
    await scenario(`kitchen:${key}`, { kitchenOpen: true, kitchenPick: key });
  }
  await scenario("seedbank:overview", { seedbankOpen: true });
  for (const key of ["crop_potato", "crop_root", "crop_leafy", "crop_cabbage", "crop_herb"]) {
    await scenario(`seedbank:${key}`, { seedbankOpen: true, seedPick: key });
  }

  const residentBeats = await page.evaluate(() =>
    window.__PERMAGARDEN_APP__.residentStories.flatMap(resident =>
      resident.beats.map((beat, index) => ({
        id: beat.id,
        resident: resident.key,
        residentName: resident.name,
        title: beat.title,
        text: beat.text,
        art: `assets/residents/${beat.id}.webp`,
        index: index + 1,
        total: resident.beats.length
      }))
    )
  );
  for (const beat of residentBeats) {
    await scenario(`resident:${beat.id}`, { residentStory: beat });
  }

  const pestBeats = await page.evaluate(() =>
    window.__PERMAGARDEN_APP__.pestPressures.flatMap(pest =>
      pest.beats.map((beat, index) => ({
        id: beat.id,
        pest: pest.key,
        pestName: pest.name,
        noun: pest.noun,
        title: beat.title,
        text: beat.text,
        art: `assets/pests/${beat.id}.webp`,
        index: index + 1,
        total: pest.beats.length,
        resolved: index === pest.beats.length - 1,
        reading: pest.reading,
        relief: pest.relief,
        reliefWhy: pest.reliefWhy,
        allyName: pest.allyName
      }))
    )
  );
  for (const beat of pestBeats) {
    await scenario(`pest:${beat.id}`, {
      pestStory: beat,
      pestActive: beat.pest,
      pestSeasons: { [beat.pest]: 3 },
      pestCleared: beat.resolved ? { [beat.pest]: true } : {}
    });
  }

  for (const key of ["sharing", "seedbank", "kitchen", "askgarden", "seedsaved"]) {
    await scenario(`unlock:${key}`, { unlockCard: key });
  }

  for (const count of [3, 5]) {
    const reflection = await page.evaluate(value =>
      window.__PERMAGARDEN_APP__.reflectionForCount(value), count);
    await scenario(`reflection:${reflection.id}`, { gardenReflection: reflection });
  }

  await scenario("guild-list", { showGuilds: true });
  for (const key of guilds) {
    await scenario(`guild:${key}`, { guildCard: key, guildReview: true });
  }
  await scenario(`guild:${guilds[0]}:discovered`, { guildCard: guilds[0], guildReview: false });

  for (const key of wildlife) {
    await scenario(`visit:${key}:ask`, {
      visit: { key, status: "ask", picked: [] },
      visitSeason: "Summer"
    });
    await scenario(`visit:${key}:won`, {
      visit: { key, status: "won", picked: [0, 1, 2] },
      visitSeason: "Summer"
    });
    await scenario(`arrival:${key}`, { inspectCritter: key });
  }
  await scenario("arrival:return-single", { returnQueue: ["bee"], season: "Spring" });
  await scenario("arrival:return-batch", { returnQueue: ["bee", "bird", "butterfly"], season: "Spring" });
  await scenario("arrival:new-batch", { arrivalQueue: ["worm", "bee", "bird"] });
  await scenario("arrival:new-single", { arrivalQueue: ["worm"] });

  for (const key of challenges) {
    const gate = { key, target: challengeTargets[key], status: "brief", d: "init" };
    await scenario(`challenge:${key}:brief`, { gate });
    await scenario(`challenge:${key}:play`, { gate: { ...gate, status: "play" } });
    await scenario(`challenge:${key}:won`, { gate: { ...gate, status: "won", effectNew: true } });
  }

  for (const season of ["Spring", "Summer", "Autumn", "Winter"]) {
    const cinematic = await page.evaluate(value => {
      const passage = window.__PERMAGARDEN_APP__.seasonPassages[value];
      return {
        season: value,
        title: passage.title,
        text: passage.voice,
        image: passage.image,
        loop: ""
      };
    }, season);
    await scenario(`cinematic:${season}`, { gardenCinematic: cinematic, season });
  }

  for (const key of ["soil", "water", "food", "shelter", "share", "challenge"]) {
    const text = await page.evaluate(value =>
      window.__PERMAGARDEN_APP__.journeyModel().steps.find(step => step.key === value)?.voice || "", key);
    await scenario(`whisper:${key}`, { gardenWhisper: { key, text } });
  }

  // The strip that says what to do now, in every state of the journey: each act,
  // a chosen element, a missing relationship with and without a pair to name,
  // looking back, and every step towards a flourishing garden.
  const journey = savedState.journeyMoments;
  const thing = (type, x = 20, y = 40, stage = 1) => ({ id: `now-${type}`, type, x, y, stage, placedAtTurn: 0 });
  const near = [thing("compost"), thing("rain", 40, 60), thing("crop_leafy", 50, 60), thing("bughotel", 88, 80)];
  const now = {
    mode: "guided", season: "Summer", seasonTurns: 1, discovered: [], placed: near, basket: {}, cherryPicks: 0, sharedActs: 1, harvestEver: true,
    journeyMoments: journey, gardenEffects: { mulch: 1 }, endingSeen: false, unlocksSeen: savedState.unlocksSeen
  };
  const looked = [...savedState.unlocksSeen, "firstcycle"];
  const early = { ...now, journeyMoments: [], sharedActs: 0 };
  const connected = [thing("rain", 40, 60), thing("herbspiral", 50, 60), thing("bughotel", 80, 70), thing("pollinator", 88, 70)];
  const states = {
    soil: { ...early, placed: [] },
    place: { ...early, placed: [], plantType: "compost" },
    water: { ...early, placed: near.slice(0, 1) },
    food: { ...early, placed: near.slice(0, 2) },
    shelter: { ...early, placed: near.slice(0, 3) },
    pick: { ...early, cherryPicks: 3 },
    share: { ...early, basket: { cherries: 1 } },
    grow: early,
    season: { ...early, sharedActs: 1 },
    pair: { ...now, placed: [near[0], thing("rain", 10, 80), thing("crop_leafy", 90, 30), near[3]] },
    "no-pair": { ...now, placed: [thing("sign"), thing("bench", 80, 80), thing("compost")] },
    reflect: now,
    "connection-pair": { ...now, unlocksSeen: looked, placed: [...near, thing("herbspiral", 90, 20)] },
    connections: { ...now, unlocksSeen: looked },
    gifts: { ...now, unlocksSeen: looked, placed: [near[0], ...connected], basket: { cherries: 1 } },
    harvest: { ...now, unlocksSeen: looked, placed: [near[0], ...connected, thing("crop_leafy", 20, 70, 3)], harvestEver: false, sharedActs: 2 },
    challenges: { ...now, unlocksSeen: looked, placed: [near[0], ...connected], sharedActs: 2 },
    seasons: { ...now, unlocksSeen: looked, placed: [near[0], ...connected], sharedActs: 2, gardenEffects: savedState.gardenEffects },
    resilience: { ...now, unlocksSeen: looked, placed: [near[0], ...connected], sharedActs: 2, seasonTurns: 8, gardenEffects: { mulch: 1, compost: 1, rain: 1 } },
    certificate: { ...now, placed: [...placed, ...connected], seasonTurns: 8, sharedActs: 2, gardenEffects: savedState.gardenEffects }
  };
  const strips = {};
  for (const [name, state] of Object.entries(states)) {
    await scenario(`now:${name}`, { plantType: null, ...state });
    strips[name] = await page.evaluate(() => {
      const strip = document.querySelector('[data-testid="now-strip"]');
      return { text: strip?.innerText || "", key: window.__PERMAGARDEN_APP__.journeyNudge()?.key };
    });
  }
  const expected = { pair: "relationship", "no-pair": null, "connection-pair": "connections" };
  for (const [name, { text, key }] of Object.entries(strips)) {
    const want = name in expected ? expected[name] : name;
    if (!text || (want && key !== want)) browserErrors.push(`now strip ${name}: ${JSON.stringify({ text, key })}`);
  }

  // Relationships as they form: every kind of help, close and as a design connection
  await setState({ ...now, plantType: null, placed });
  const formed = await page.evaluate(() => {
    const app = window.__PERMAGARDEN_APP__, rules = app.rules.relationships, of = type => app.state.placed.find(p => p.type === type);
    return [
      ...rules.CLOSE.map(rule => ({ connection: null, help: rule.help, from: of(rule.from[0]), to: of(rule.to[0]) })),
      ...Object.entries(rules.CONNECTIONS).map(([key, rule]) => ({ connection: key, help: rule.help, from: of(rule.from), to: of(rule.types.find(type => type !== rule.from)) }))
    ];
  });
  for (const link of formed) {
    await scenario(`relationship:${link.connection || "close"}:${link.help}`, { linkFx: { links: [link], w: 740, h: 640 } });
  }
  await setState({ linkFx: null });

  // Gifts: the villager's answer, and what became of it, for every kind
  const gifts = { cherries: "cherries", apples: "apples", roots: "roots", greens: "leafy", herbs: "herbs", jar: "jamCherry", dried: "driedApples", seed: "crop_leafy", division: "herbspiral", element: "bench" };
  const giftWords = await page.evaluate(() => window.__PERMAGARDEN_APP__.giftWords);
  for (const [kind, words] of Object.entries(giftWords)) {
    for (const when of ["reply", "became"]) {
      const note = { id: `audit-gift-${kind}-${when}`, person: "Anaïs", text: words[when], gift: gifts[kind], kind, turn: 1, became: when === "became" };
      const quote = await page.evaluate(value => window.__PERMAGARDEN_APP__.giftQuote(value), note);
      await scenario(`gift:${kind}:${when}`, { communityMemory: [note], giftFx: note.id, toast: when === "became" ? `💌 ${quote}` : null });
    }
  }
  const jar = await page.evaluate(text => window.__PERMAGARDEN_APP__.giftQuote({ person: "Noa", text }), giftWords.jar.reply);
  const packet = await page.evaluate(text => window.__PERMAGARDEN_APP__.giftQuote({ person: "Noa", text }), giftWords.seed.reply);
  await scenario("gift:kitchen", { kitchenOpen: true, kitchenNote: { tone: "done", title: "", text: jar } });
  await scenario("gift:seedbank", { seedbankOpen: true, seedNote: { tone: "done", title: "A packet went to the table", text: "", reply: packet } });
  const { placed: allPlaced, basket, communityMemory, discovered, gardenEffects, unlocksSeen, sharedActs, harvestEver, seasonTurns } = savedState;
  await setState({ placed: allPlaced, basket, communityMemory, discovered, gardenEffects, unlocksSeen, sharedActs, harvestEver, seasonTurns, giftFx: null, kitchenNote: null, seedNote: null });

  // the offline lesson the game itself shows: built by the Living Lesson engine
  // from this garden, in the page, not hand-written English
  const lesson = await page.evaluate(() => {
    const app = window.__PERMAGARDEN_APP__;
    const engine = app.lessonEngine();
    const snapshot = app.livingLessonSnapshot();
    return engine.fallbackLesson(snapshot, engine.buildCandidates(snapshot));
  });
  await scenario("living-lesson:ready", { livingLesson: { status: "ready", lesson } });
  await scenario("living-lesson:loading", { livingLesson: { status: "loading" } });

  await scenario("summary:progress", { showSummary: true, mode: "explore", endingSeen: false });
  await scenario("summary:complete", {
    showSummary: true,
    mode: "guided",
    endingSeen: true,
    reflectionOpened: true,
    journeyMoments: ["soil", "water", "food", "shelter", "share", "challenge"]
  });

  const report = {
    locale: targetLocale,
    scenarioCount: scenarios.length,
    missing: [...missing.entries()]
      .map(([value, data]) => ({
        value,
        count: data.count,
        scenarios: [...data.scenarios].slice(0, 20)
      }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)),
    layoutIssues: scenarios.filter(item =>
      item.overflow || item.dialogOverflow || item.clipped.length),
    unnamed: scenarios.filter(item => item.unnamed.length)
      .map(item => ({ scenario: item.label, elements: item.unnamed })),
    browserErrors
  };
  await mkdir(path.join(root, ".tmp"), { recursive: true });
  await writeFile(
    path.join(root, ".tmp", `i18n-runtime-surface-audit-${targetLocale}.json`),
    `${JSON.stringify(report, null, 2)}\n`,
    "utf8"
  );
  console.log(
    `i18n surface audit (${targetLocale}): ${report.scenarioCount} scenarios, ` +
    `${report.missing.length} untranslated values, ${report.layoutIssues.length} layout flags, ` +
    `${report.unnamed.length} scenarios with an unnamed element, ` +
    `${report.browserErrors.length} browser errors.`
  );
  if (report.missing.length) {
    for (const item of report.missing.slice(0, 40)) {
      console.log(`MISSING ${JSON.stringify(item.value)} (${item.count})`);
    }
  }
  for (const item of report.unnamed.slice(0, 20)) {
    console.log(`UNNAMED in ${item.scenario}: ${item.elements.join(", ")}`);
  }
  if (report.missing.length || report.layoutIssues.length || report.unnamed.length || report.browserErrors.length) {
    process.exitCode = 1;
  }
} catch (error) {
  console.error(`i18n surface audit (${targetLocale}) failed during ${activeScenario}.`);
  throw error;
} finally {
  await context.close();
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
