// The spatial garden (world/, game.world.js): the plot as a place one can look
// around in. It starts when the device can draw it, the game's own buttons stand
// where their things stand, planting, moving and the seeds work in it, the camera
// and the light answer to buttons and keys, the closing scene and the album show
// the same garden, and the painted plot is always there instead: without WebGL,
// on a processor without a graphics card, when the file does not arrive and
// whenever the player prefers it.
//
// The machine that tests has no graphics card, so ?garden=3d asks for the world
// anyway; the journeys that do not ask play the painted plot.
import { createRequire } from "node:module";
import { chromium } from "./load-playwright.mjs";

const require = createRequire(import.meta.url);
const { PERSONAL_SAVE_KEY } = require("../lib/workshop.js");
const { RESIDENTS } = require("../lib/wildlife.js");
const baseUrl = process.env.GAME_URL || "http://127.0.0.1:8787/";
const check = (condition, message, evidence) => {
  if (!condition) throw new Error(message + (evidence === undefined ? "" : "\nEvidence: " + JSON.stringify(evidence, null, 2)));
  console.log("PASS  " + message);
};

const element = (id, type, x, y, more = {}) => ({ id, type, x, y, placedAtTurn: 0, ...more });
const garden = {
  placed: [element("p1", "mulch", 30, 56), element("p2", "herbspiral", 38, 48), element("p3", "rain", 24, 32), element("p4", "seedbank", 12, 70), element("p5", "pollinator", 58, 66), element("p6", "crop_leafy", 46, 82, { stage: 2 })],
  shares: 7, budget: 210, pool: 65, goodwill: 0, given: 3, sharedActs: 2, awarded: [], market: [], storySeen: true, introSeen: true, mode: "guided",
  journeyMoments: ["soil", "water", "food", "shelter", "challenge", "share"], gardenEffects: { rain: 1 }, discovered: ["mulch+herbspiral"],
  seenWildlife: ["worm", "winecap", "field", "oyster", "bee", "butterfly", "bird", "hedgehog", "ladybug", "beetle", "fungi", "frog", "mushroom"], muted: true, playerName: "", season: "Summer", seasonTurns: 3, cherryPicks: 3,
  seedStock: { crop_potato: 2 }, harvestEver: true, gatesPlayed: { rain: 1 }, finaleSeen: true, unlocksSeen: ["sharing", "seedbank", "kitchen", "askgarden", "seedsaved", "cycle"],
  gardenAlbum: [{ season: "Spring", turn: 1, items: [["mulch", 30, 56], ["rain", 24, 32]], pairs: 0, neighbours: 1 }],
  residentBeatsSeen: RESIDENTS.flatMap(resident => resident.beats.map(beat => beat.id))
};
const quiet = {
  gardenWhisper: null, gardenWhisperQueue: [], unlockCard: null, residentStory: null, pestStory: null, gardenReflection: null, gardenReflectionQueue: [],
  guildCard: null, guildCardQueue: [], arrivalQueue: [], returnQueue: [], inspectCritter: null, visit: null, gardenCinematic: null, gate: null
};

const browser = await chromium.launch({ headless: true, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];

async function open({ query = "?lang=en&garden=3d", viewport = { width: 1200, height: 760 }, reducedMotion = "no-preference", touch = false, before = null, look = { been: true, light: "day" } } = {}) {
  const context = await browser.newContext({ viewport, reducedMotion, hasTouch: touch, isMobile: touch });
  await context.route("**/api/**", route => route.fulfill({ status: 503, body: "{}" }));
  if (before) await before(context);
  await context.addInitScript(([key, save, view]) => {
    if (!localStorage.getItem(key)) { localStorage.setItem(key, save); localStorage.setItem("pg_world_v1", view); }
  }, [PERSONAL_SAVE_KEY, JSON.stringify(garden), JSON.stringify(look)]);
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(new URL(query, baseUrl).href);
  await page.waitForFunction(() => window.__PERMAGARDEN_APP__ && window.__PERMAGARDEN_APP__.state);
  await set(page, quiet);
  return { context, page };
}
const set = (page, patch) => page.evaluate(p => new Promise(resolve => window.__PERMAGARDEN_APP__.setState(p, resolve)), patch);
const state = (page, key) => page.evaluate(k => window.__PERMAGARDEN_APP__.state[k], key);
const inSpace = page => page.waitForFunction(() => window.__PERMAGARDEN_APP__.worldOn(), null, { timeout: 60000 });
// Stops the clock of the world and brings everything to its place: a processor draws
// only a few pictures a second, and the journey should not wait for them.
const settle = page => page.evaluate(() => {
  const world = window.__PERMAGARDEN_APP__._world.stage.world;
  world.stop(); for (let i = 0; i < 60; i++) world.step(.1, false); world.marksDirty = true; world.step(.02);
});
// where a place of the plot is on the screen
const seen = (page, x, y) => page.evaluate(([px, py]) => {
  const box = document.querySelector("[data-plot]").getBoundingClientRect(), at = window.__PERMAGARDEN_APP__._world.stage.world.project(px, py);
  return { x: box.left + at.x, y: box.top + at.y };
}, [x, y]);
const placed = (page, id) => page.evaluate(key => window.__PERMAGARDEN_APP__.state.placed.find(p => p.id === key), id);
const near = (a, b, by) => Math.abs(a - b) <= by;
const camera = page => page.evaluate(() => window.__PERMAGARDEN_APP__._world.stage.world.view.camera.position.toArray());
const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

// ---- a mouse, a wide window ----
{
  const { context, page } = await open();
  await inSpace(page); await settle(page);
  const plot = page.locator("[data-plot]");
  check((await plot.getAttribute("class")).includes("is-3d") && await page.locator(".pg-world-canvas").isVisible(), "the plot is drawn in space");
  const drawn = await page.evaluate(() => {
    const from = window.__PERMAGARDEN_APP__._world.stage.world; from.step(.02); from.wanted = true; from.step(.02);
    const c = document.createElement("canvas"); c.width = 40; c.height = 30; const g = c.getContext("2d"); g.drawImage(document.querySelector(".pg-world-canvas"), 0, 0, 40, 30);
    const d = g.getImageData(0, 0, 40, 30).data, colours = new Set(); for (let i = 0; i < d.length; i += 4) colours.add((d[i] >> 4) + "," + (d[i + 1] >> 4) + "," + (d[i + 2] >> 4)); return colours.size;
  });
  check(drawn > 25, "the picture holds a landscape, not an empty canvas", drawn);

  const rain = await page.locator('[data-drag-id="p3"]').boundingBox(), stands = await seen(page, 24, 32);
  check(near(rain.x + rain.width / 2, stands.x, 6) && near(rain.y + rain.height, stands.y, 40), "the rain barrel's button stands where the barrel stands", { rain, stands });

  await page.evaluate(() => window.__PERMAGARDEN_APP__.setState({ plantType: "mulch" })); await settle(page);
  const goal = await seen(page, 70, 74); await page.mouse.move(goal.x - 20, goal.y); await page.mouse.move(goal.x, goal.y);
  check(await page.evaluate(() => !!window.__PERMAGARDEN_APP__._world.stage.world.drag), "the mouse shows the chosen element standing in the garden");
  await page.mouse.click(goal.x, goal.y);
  const grown = await page.evaluate(() => window.__PERMAGARDEN_APP__.state.placed.find(p => p.type === "mulch" && p.id !== "p1"));
  check(grown && near(grown.x, 70, 3) && near(grown.y, 74, 4), "a click plants where the pointer touches the ground", grown);
  check(await page.evaluate(() => !window.__PERMAGARDEN_APP__._world.stage.world.drag), "nothing stays in the hand after planting");
  await set(page, quiet); await settle(page);

  const flowers = await page.locator('[data-drag-id="p5"]').boundingBox(), to = await seen(page, 72, 46), from = { x: flowers.x + flowers.width / 2, y: flowers.y + flowers.height / 2 };
  await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(from.x + 30, from.y - 10, { steps: 3 }); await page.mouse.move(to.x, to.y, { steps: 4 }); await page.mouse.up();
  const moved = await placed(page, "p5");
  check(near(moved.x, 72, 6) && near(moved.y, 46, 8), "an element is carried to another place of the garden", moved);
  await page.waitForTimeout(500); await set(page, quiet); await settle(page);

  await set(page, { seedMenuId: "p4" }); await settle(page);
  const menu = await page.locator(".pg-seed-menu").boundingBox(), window3d = await plot.boundingBox();
  check(menu.x >= window3d.x && menu.x + menu.width <= window3d.x + window3d.width, "the seeds of the seed bank open inside the window", { menu, window3d });
  await set(page, { seedMenuId: null });

  // looking around
  await page.mouse.move(5, 5); await settle(page);
  const over = await camera(page);
  await plot.focus(); await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowRight"); await settle(page);
  const turned = await camera(page); check(far(over, turned) > .8, "the arrow keys turn the view", { over, turned });
  const click = await page.evaluate(() => window.__PERMAGARDEN_APP__.state.placed.length), empty = await seen(page, 50, 88);
  await page.mouse.move(empty.x, empty.y); await page.mouse.down(); await page.mouse.move(empty.x - 120, empty.y + 10, { steps: 5 }); await page.mouse.up(); await settle(page);
  check(far(turned, await camera(page)) > .8 && await page.evaluate(() => window.__PERMAGARDEN_APP__.state.placed.length) === click, "dragging the ground turns the view and plants nothing");
  const before = await camera(page); await page.mouse.wheel(0, -240); await settle(page); check(far(before, await camera(page)) > .5, "the wheel comes closer");
  await page.keyboard.press("0"); await page.getByTestId("world-home").click(); await page.mouse.move(5, 5); await settle(page);
  check(far(over, await camera(page)) < .6, "the whole garden comes back", { over, now: await camera(page) });

  await page.getByTestId("world-walk").click(); await settle(page);
  const eye = await camera(page); check(eye[1] < 2.6 && await page.getByTestId("world-walk").getAttribute("aria-pressed") === "true", "the player walks into the garden", eye);
  await plot.focus(); await page.keyboard.press("ArrowUp"); await settle(page); check(far(eye, await camera(page)) > .3, "and takes a step");
  await page.getByTestId("world-walk").click(); await settle(page);

  const label = () => page.getByTestId("world-light").getAttribute("aria-label"), was = await label();
  await page.getByTestId("world-light").click(); check(await label() !== was, "the light changes and says so", [was, await label()]);
  check(await page.evaluate(() => JSON.parse(localStorage.getItem("pg_world_v1")).light) !== "day", "the light is remembered on the device");

  // a slow device: softer pictures when that helps, sharp ones when it does not, the painted plot when nothing does
  const pace = await page.evaluate(() => {
    const world = window.__PERMAGARDEN_APP__._world.stage.world, told = world.onSlow, start = () => { Object.assign(world, { seen: 0, slow: 0, tried: 0, probe: null, fixed: false, scale: 1, active: world.time + 9 }); };
    // idle: how long a frame takes when nothing is drawn
    const run = (gap, times, idle = 16) => { for (let i = 0; i < times; i++) { if (world.probe) { world.probeRhythm(idle); } else { world.measure(typeof gap === "function" ? gap(world.scale) : gap); } } return world.scale; }; let gaveUp = 0; world.onSlow = () => { gaveUp++; };
    start(); const thirty = run(33.3, 400); start(); const helped = run(scale => 55 * scale * scale, 400); start(); const useless = run(50, 400), kept = gaveUp; start(); const behind = run(400, 300, 400), calm = gaveUp; start(); run(200, 200);
    const out = { thirty, helped, useless, kept, behind, calm, gaveUp }; start(); world.onSlow = told; world.active = 0; return out;
  });
  check(pace.thirty === 1 && pace.helped < 1 && pace.useless === 1 && pace.kept === 0 && pace.gaveUp > 0, "the picture softens only when that makes it faster", pace);
  check(pace.behind === 1 && pace.calm === pace.kept, "a window in the background, held at a picture a second, is not taken for a slow device", pace);
  // a moving view is drawn at every tick of the browser, not at every other one
  const frames = await page.evaluate(() => {
    const world = window.__PERMAGARDEN_APP__._world.stage.world, step = world.step; let steps = 0; world.stop(); cancelAnimationFrame(world.frame);
    world.step = function (dt) { steps++; const did = step.call(this, dt, false); this.active = this.time + 1; return did; };
    world.running = true; world.loop = () => {}; world.last = 0; world.view.path = null;
    for (let i = 0; i < 20; i++) { world.view.turn(.01, 0); world.tick(1000 + i * 16.7); cancelAnimationFrame(world.frame); }
    world.step = step; world.running = false; world.view.reset(); world.start(); return steps;
  });
  check(frames === 20, "a turning view is drawn at every frame", frames);
  const hurried = await page.evaluate(() => {
    const app = window.__PERMAGARDEN_APP__, world = app._world.stage.world; world.stop();
    world.view.arrive(); app.syncWorld(); for (let i = 0; i < 16; i++) world.step(.1, false); return { calmly: !!world.view.path };
  });
  await set(page, { plantType: "compost" });
  Object.assign(hurried, await page.evaluate(() => {
    const app = window.__PERMAGARDEN_APP__, world = app._world.stage.world; world.stop(); world.view.arrive(); app.syncWorld();
    for (let i = 0; i < 16; i++) world.step(.1, false); const landed = !world.view.path; world.wanted = true; world.start(); return { landed };
  }));
  await set(page, { plantType: null });
  check(hurried.calmly && hurried.landed, "choosing something to plant brings the first flight quickly over the garden", hurried);

  // every season
  for (const season of ["Autumn", "Winter", "Spring"]) { await set(page, { season }); await settle(page); check(await page.evaluate(() => window.__PERMAGARDEN_APP__._world.stage.world.season) === season, `the garden turns to ${season}`); }

  // a closer look at what has just begun, and back; the player's own hand ends it
  const leaning = await page.evaluate(() => {
    const stage = window.__PERMAGARDEN_APP__._world.stage, world = stage.world, view = world.view, at = () => view.camera.position.toArray(), run = n => { for (let i = 0; i < n; i++) world.step(.1, false); };
    world.stop(); const start = at(); stage.lean(30, 70); run(22); const near = at(); run(40); const back = at(); stage.lean(30, 70); run(15); view.turn(.01, 0); const mine = !view.leaning; view.reset(); run(30); world.start(); return { start, near, back, mine };
  });
  check(far(leaning.start, leaning.near) > 2 && far(leaning.start, leaning.back) < .2 && leaning.mine, "the view leans in to what has begun and comes back by itself", leaning);

  // under the garden
  await set(page, { season: "Summer" }); await page.getByTestId("world-under").click(); await settle(page); await settle(page);
  const below = await page.evaluate(() => { const world = window.__PERMAGARDEN_APP__._world.stage.world; return { y: world.view.camera.position.y, roots: world.earth.items.size, threads: world.earth.threads.geometry.attributes.position.count }; });
  check(below.y < -1 && below.roots === (await state(page, "placed")).length && below.threads > 0, "under the ground every element has its roots, and neighbours are joined by threads", below);
  check(await page.getByTestId("under-note").isVisible() && await page.getByTestId("world-under").getAttribute("aria-pressed") === "true", "the game says where the player is and shows the way back");
  await set(page, { plantType: "mulch" }); await settle(page);
  check((await camera(page))[1] > 1 && await page.getByTestId("under-note").count() === 0, "choosing something to plant brings the player back to the light", await camera(page));
  await set(page, { plantType: null });

  // the garden behind the whole window
  await page.setViewportSize({ width: 1440, height: 900 }); await page.waitForTimeout(400); await settle(page);
  const wide = await plot.boundingBox(); check(wide.width >= 1438 && wide.height >= 898, "on a wide screen the garden fills the window", wide);
  const dock = () => page.locator("#pg-pane-learn"); check(!await dock().isVisible(), "the side panels wait behind their buttons");
  await page.locator("#pg-nav-learn").click(); check(await dock().isVisible(), "a button opens its panel"); await page.locator("#pg-nav-learn").click(); check(!await dock().isVisible(), "and closes it again");

  // pictures of the same garden
  await set(page, { bookOpen: true, bookTab: "album" });
  await page.locator(".pg-gp-photo").first().waitFor({ timeout: 30000 }); check(true, "the album shows photographs of the garden");
  await set(page, { bookOpen: false });
  await page.evaluate(() => window.__PERMAGARDEN_APP__.playFinale());
  const film = page.locator(".pg-finale-space .pg-gp-film"); await film.waitFor(); await settle(page);
  const screen = await film.boundingBox(); check(screen.width >= 1190 && screen.height >= 750, "the closing scene fills the window with the player's garden", screen);
  await page.getByTestId("finale-leave").click(); await film.waitFor({ state: "detached" }); await settle(page);
  check(await page.locator(".pg-world-canvas").isVisible(), "the garden is there again after the closing scene");

  // the painted plot, on request
  await page.getByTestId("world-flat").click();
  check(!(await plot.getAttribute("class")).includes("is-3d") && !await page.locator(".pg-world-canvas").isVisible(), "the painted plot comes back on request");
  await page.reload(); await page.waitForFunction(() => window.__PERMAGARDEN_APP__ && window.__PERMAGARDEN_APP__.state); await set(page, quiet); await page.waitForTimeout(1500);
  check(!await page.evaluate(() => window.__PERMAGARDEN_APP__.worldOn()) && !await page.evaluate(() => !!window.PermacultureWorld), "the choice is remembered, and the world is not even fetched");
  await page.getByTestId("world-flat").click(); await inSpace(page); check(true, "one button brings the garden in space back");
  await context.close();
}

// ---- a phone, and less motion ----
{
  const { context, page } = await open({ viewport: { width: 390, height: 844 }, touch: true, reducedMotion: "reduce", query: "?lang=cs&garden=3d", look: {} });
  await inSpace(page);
  const first = await page.evaluate(() => {
    const world = window.__PERMAGARDEN_APP__._world.stage.world, at = () => world.view.camera.position.toArray(); world.stop(); world.step(.1, false);
    const start = at(); for (let i = 0; i < 20; i++) world.step(.1, false); const then = at(); world.wanted = true; world.start(); return { start, then };
  });
  check(far(first.start, first.then) < .001, "with less motion the first look is still: no flight over the garden", first);
  const [plot, around] = [await page.locator("[data-plot]").boundingBox(), await page.locator(".pg-map-viewport").boundingBox()];
  check(near(plot.width, around.width, 2) && near(plot.height, around.height, 2), "on a phone the garden fills its whole window", { plot, around });
  const sizes = await page.locator(".pg-world-tools button:visible").evaluateAll(all => all.map(b => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height); }));
  check(sizes.length >= 4 && Math.min(...sizes) >= 44, "the camera buttons are large enough for a finger", sizes);
  await page.evaluate(() => window.__PERMAGARDEN_APP__.setState({ plantType: "mulch", phonePane: "garden" })); await page.waitForTimeout(300);
  const goal = await seen(page, 66, 72); await page.touchscreen.tap(goal.x, goal.y); await page.waitForTimeout(400);
  const grown = await page.evaluate(() => window.__PERMAGARDEN_APP__.state.placed.find(p => p.type === "mulch" && p.id !== "p1"));
  check(grown && near(grown.x, 66, 3) && near(grown.y, 72, 4), "a tap plants where the finger touches the ground", grown);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nothing sticks out of the phone");
  await context.close();
}

// ---- the painted plot as the stand-in ----
for (const [name, options] of [
  ["without a graphics card", { query: "?lang=en" }],
  ["without WebGL", { before: context => context.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : get.call(this, kind, ...rest); }; }) }],
  ["when the world does not arrive", { before: context => context.route("**/game.world.js", route => route.abort()) }]
]) {
  const { context, page } = await open(options); await page.waitForTimeout(1500);
  check(!await page.evaluate(() => window.__PERMAGARDEN_APP__.worldOn()) && await page.locator('[data-drag-id="p2"] img').first().isVisible(), `${name} the painted plot is played`);
  await page.evaluate(() => window.__PERMAGARDEN_APP__.setState({ plantType: "mulch" }));
  const box = await page.locator("[data-plot]").boundingBox(); await page.mouse.click(box.x + box.width * .7, box.y + box.height * .74);
  check((await state(page, "placed")).length === garden.placed.length + 1, `${name} planting works`);
  await context.close();
}

await browser.close();
check(errors.length === 0, "no page errors", errors);
console.log("The spatial garden works.");
