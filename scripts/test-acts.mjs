// Unit tests for lib/acts.js: the six acts of the guided journey, what opens
// along the way, the suggestions, and the first cycle and a flourishing garden.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const acts = require("../lib/acts.js");
const workshop = require("../lib/workshop.js");

assert.deepEqual([...acts.ACTS], ["soil", "water", "food", "shelter", "share", "challenge"]);
assert.deepEqual([...acts.ACTS], workshop.ACT_KEYS, "the workshop mode names the same six acts");

const garden = (types, extra = {}) => ({ placed: types.map((type, i) => ({ id: "e" + i, type })), ...extra });
const done = st => acts.ACTS.filter(act => acts.actsDone(st)[act]);

// The first four acts describe the garden as it is now.
assert.deepEqual(done(garden([])), []);
assert.deepEqual(done(garden(["compost"])), ["soil"]);
assert.deepEqual(done(garden(["hugel"])), ["soil", "food"], "a hügel bed feeds the soil and grows food");
assert.deepEqual(done(garden(["rain", "crop_leafy", "birdhouse"])), ["water", "food", "shelter"]);
assert.deepEqual(done(garden(["seedbank", "bench", "sign", "kitchen", "birdbath"])), [], "a seed bank prepares a crop but grows no food yet");
assert.deepEqual(done(garden([], { journeyMoments: ["soil", "water"] })), [], "a moment never keeps a missing layer complete");
// The last two are moments: once done, they stay done.
assert.deepEqual(done(garden([], { sharedActs: 1 })), ["share"]);
assert.deepEqual(done(garden([], { journeyMoments: ["share", "challenge"] })), ["share", "challenge"]);

// Where the journey is
const all = garden(["compost", "rain", "crop_leafy", "pollinator"], { journeyMoments: ["share", "challenge"] });
assert.deepEqual(acts.progress(garden([])), { done: acts.actsDone(garden([])), count: 0, total: 6, current: "soil", index: 0, ready: false });
assert.deepEqual([acts.progress(garden(["compost", "rain"])).current, acts.progress(garden(["compost", "rain"])).index], ["food", 2]);
assert.deepEqual([acts.progress(garden(["rain"])).current, acts.progress(garden(["rain"])).count], ["soil", 1], "the current act is the first one not done");
assert.deepEqual([acts.progress(all).ready, acts.progress(all).current, acts.progress(all).index], [true, "challenge", 5]);

// What opens along the way
const fourActs = garden(["compost", "rain", "crop_leafy", "pollinator"]);
assert.equal(acts.sharingOpen(garden(["compost", "rain", "crop_leafy"])), false);
assert.equal(acts.sharingOpen(fourActs), true, "the table opens with the fifth act");
assert.equal(acts.sharingOpen(garden([], { mode: "explore" })), true, "at once in free play");
assert.equal(acts.sharingOpen(garden([], { journeyMoments: ["share"] })), true, "and stays open after a gift");
assert.equal(acts.askingOpen(garden(["bench"])), false);
assert.equal(acts.askingOpen(garden(["bench", "sign"])), true, "two elements are enough to ask the garden");
assert.equal(acts.askingOpen(garden(["hugel"])), true, "two acts are enough too");
assert.equal(acts.wildlifeIntroduced(garden(["compost", "rain"])), false);
assert.equal(acts.wildlifeIntroduced(garden(["compost", "rain", "crop_leafy"])), true, "wild neighbours come with the fourth act");
assert.equal(acts.wildlifeIntroduced(garden([], { journeyMoments: ["shelter"] })), true);
assert.equal(acts.pestsAllowed({ ...fourActs, mode: "guided" }), false, "the guided journey is never interrupted by pests");
assert.equal(acts.pestsAllowed({ ...all, mode: "guided" }), true);
assert.equal(acts.pestsAllowed(garden([], { mode: "explore" })), true);

// Unlock cards, in order, each once
assert.deepEqual([...acts.UNLOCKS], ["sharing", "seedbank", "kitchen", "askgarden", "seedsaved"]);
const busy = garden(["compost", "rain", "crop_leafy", "pollinator", "seedbank", "kitchen"], { seedStock: { crop_leafy: 1 } });
assert.equal(acts.nextUnlock(busy), "sharing");
assert.equal(acts.nextUnlock({ ...busy, unlocksSeen: ["sharing"] }), "seedbank");
assert.equal(acts.nextUnlock({ ...busy, unlocksSeen: ["sharing", "seedbank", "kitchen"] }), "askgarden");
assert.equal(acts.nextUnlock({ ...busy, unlocksSeen: ["sharing", "seedbank", "kitchen", "askgarden"] }), "seedsaved");
assert.equal(acts.nextUnlock({ ...busy, unlocksSeen: [...acts.UNLOCKS] }), null);
assert.equal(acts.nextUnlock({ ...busy, story: true }), null, "never during the opening story");
assert.equal(acts.nextUnlock({ ...busy, intro: true }), null);
assert.equal(acts.unlocked("askgarden", garden(["bench", "sign"])), false, "asking the garden opens with two acts or three elements");
assert.equal(acts.unlocked("askgarden", garden(["bench", "sign", "birdbath"])), true);
assert.equal(acts.unlocked("seedsaved", garden([], { seedStock: { crop_root: 0 } })), false);
assert.equal(acts.unlocked("nothing", busy), false);
assert.equal(acts.nextUnlock({ ...busy, sharedActs: 1 }), "seedbank", "after a first gift the table needs no announcement");
assert.equal(acts.nextUnlock({ ...busy, journeyMoments: ["share"] }), "seedbank");

// Lines that wait in the queue: only those of the latest act still fit
const line = key => ({ key, text: key });
const keys = list => list.map(item => item.key || item.id);
assert.deepEqual(keys(acts.currentWhispers([line("soil"), line("water"), line("kitchen-note")], { journeyMoments: ["soil", "water"] })), ["water", "kitchen-note"]);
assert.deepEqual(keys(acts.currentWhispers([line("water")], { journeyMoments: ["soil", "water", "food"] })), []);
assert.deepEqual(keys(acts.currentWhispers([line("begin")], { journeyMoments: [] })), ["begin"]);
assert.deepEqual(keys(acts.currentWhispers([line("begin")], { journeyMoments: ["soil"] })), []);
assert.deepEqual(acts.currentWhispers(null, {}), []);
const thoughts = [{ id: "three-layers" }, { id: "fair-share" }, { id: "other" }];
assert.deepEqual(keys(acts.currentReflections(thoughts, garden(["compost", "rain", "crop_leafy"]))), ["three-layers", "fair-share", "other"]);
assert.deepEqual(keys(acts.currentReflections(thoughts, garden(["compost", "rain", "crop_leafy", "pollinator"]))), ["fair-share", "other"]);

// What the guided journey suggests
const atShare = garden(["compost", "rain", "crop_leafy", "pollinator"]);
assert.equal(acts.nudge(atShare, true), "share");
assert.equal(acts.nudge({ ...atShare, cherryPicks: 2 }, false), "pick");
assert.equal(acts.nudge(atShare, false), "grow");
assert.equal(acts.nudge({ ...atShare, sharedActs: 1 }, false), "season", "after the gift, turn the season");
assert.deepEqual([[], ["compost"], ["compost", "rain"], ["compost", "rain", "crop_leafy"]].map(types => acts.nudge(garden(types), true)), ["soil", "water", "food", "shelter"], "an act that asks for an element suggests itself");
assert.equal(acts.nudge({ ...atShare, mode: "explore" }, true), null, "free play is never told what to do");
assert.equal(acts.nudge(all, true), "relationship", "six acts done, but no two elements stand close");

// Whatever was given keeps the table open; stories wait for the whole journey
assert.equal(acts.sharingOpen(garden(["compost"])), false);
assert.equal(acts.sharingOpen({ ...garden(["compost"]), sharedActs: 1 }), true, "a seed packet given counts as a gift");
assert.deepEqual([acts.storiesAllowed({ ...garden(["compost"]), mode: "guided" }), acts.storiesAllowed({ ...garden(["compost"]), mode: "explore" }), acts.storiesAllowed(all)], [false, true, true]);

// The first cycle and a flourishing garden
const strong = { soil: 60, water: 50, food: 45, habitat: 70 };
const flourishing = { ...all, seasonTurns: 4, sharedActs: 2, harvestEver: true, gardenEffects: { compost: 1, rain: 0.5, bee: 1, mulch: 0 } };
assert.deepEqual(acts.completion(flourishing, { links: 1, values: strong, connections: 2 }), { firstCycleReady: true, flourishingReady: true, missing: [], challengeKinds: 3 });
assert.deepEqual(acts.completion(flourishing, { links: 0, values: strong, connections: 2 }).missing, ["relationship"], "a first cycle needs one visible relationship");
assert.deepEqual(acts.completion(garden([]), { links: 0, values: { soil: 0, water: 0, food: 0, habitat: 0 }, connections: 0 }).missing,
  ["act", "seasons", "resilience", "connections", "gifts", "harvest", "challenges"]);
assert.deepEqual(acts.completion({ ...flourishing, seasonTurns: 3 }, { links: 1, values: { ...strong, food: 44 }, connections: 1 }).missing, ["seasons", "resilience", "connections"]);
assert.equal(acts.completion({ ...flourishing, gardenEffects: { compost: 1, rain: 1 } }, { links: 1, values: strong, connections: 2 }).flourishingReady, false, "three different challenges");

// The finale: once, in the guided journey, when the first cycle is complete
const cycle = { ...all, mode: "guided", finaleSeen: false, seasonTurns: 4 };
assert.equal(acts.finaleDue({ ...cycle, seasonTurns: 3 }, 1), false, "a cycle is a whole year");
assert.equal(acts.finaleDue(cycle, 1), true);
assert.equal(acts.finaleDue(cycle, 0), false, "not before the garden shows a relationship");
assert.equal(acts.finaleDue({ ...cycle, finaleSeen: true }, 1), false, "once");
assert.equal(acts.finaleDue({ ...cycle, mode: "explore" }, 1), false);
assert.equal(acts.finaleDue({ ...atShare, mode: "guided" }, 1), false);

// …and what it tells: only what the garden holds
const told = garden(["mulch", "rain", "herbspiral", "compost", "appletree", "bughotel", "pollinator"], { sharedActs: 2, journeyMoments: ["share", "challenge"], gardenEffects: { bee: 0, rain: 1, mulch: 1 }, firstGift: { kind: "produce", key: "cherries" } });
assert.deepEqual(acts.retell(told, { links: [{ kind: "soil", a: "mulch", b: "appletree" }, { kind: "habitat", a: "bughotel", b: "pollinator" }] }), [
  { act: "soil", elements: ["mulch", "compost"], link: ["mulch", "appletree"] },
  { act: "water", elements: ["rain"], link: null },
  { act: "food", elements: ["herbspiral", "appletree"], link: null },
  { act: "shelter", elements: ["bughotel", "pollinator"], link: null },
  { act: "share", gift: { kind: "produce", key: "cherries" }, count: 2 },
  { act: "challenge", challenge: "rain" }
]);
assert.deepEqual(acts.retell(garden([]), {}), [], "an empty garden has nothing to tell");
assert.deepEqual(acts.retell(garden([], { sharedActs: 3, journeyMoments: ["challenge"] }), {}), [{ act: "share", gift: null, count: 3 }], "an unknown gift and an unknown challenge are not made up");
assert.deepEqual(acts.firstGift({ sharedActs: 0 }, "seed", "crop_leafy"), { kind: "seed", key: "crop_leafy" });
assert.deepEqual(acts.firstGift({ sharedActs: 4, firstGift: { kind: "element", key: "mulch" } }, "seed", "crop_leafy"), { kind: "element", key: "mulch" });
assert.equal(acts.firstGift({ sharedActs: 4 }, "seed", "crop_leafy"), null, "a later gift is not the first");

// a workshop has an afternoon, not a year
assert.equal(acts.yearLived({ seasonTurns: 1 }), false);
assert.equal(acts.yearLived({ seasonTurns: 4 }), true);
assert.equal(acts.yearLived({ seasonTurns: 1, workshopLog: { events: [] } }), true);

console.log("Act rules OK: six acts, progress, what opens, unlock cards, suggestions, first cycle, finale and flourishing.");
// …and what it suggests after the six acts
const facts = { links: 1, values: strong, connections: 2 };
const looked = { ...flourishing, unlocksSeen: [acts.CYCLE_SEEN] };
assert.equal(acts.nudge({ ...all, seasonTurns: 2 }, true, facts), "year", "the garden still has to live through a year");
assert.equal(acts.nudge({ ...all, seasonTurns: 2 }, true, { ...facts, ripe: true }), "harvest", "…and what is ripe comes first");
assert.equal(acts.completion({ ...all, seasonTurns: 2, finaleSeen: true }, facts).firstCycleReady, true, "a finale that was played is not taken back");
assert.equal(acts.nudge({ ...all, seasonTurns: 4 }, true, facts), "reflect", "the first cycle is complete: look back on it");
assert.equal(acts.nudge(flourishing, true, facts), "certificate", "a flourishing garden opens its certificate");
assert.equal(acts.nudge({ ...flourishing, endingSeen: true }, true, facts), null, "and then nothing is asked any more");
assert.equal(acts.nudge(looked, true, { ...facts, links: 0 }), "relationship", "whatever else is done, a missing relationship comes first");
assert.equal(acts.nudge(looked, true, { ...facts, connections: 1 }), "connections");
assert.equal(acts.nudge({ ...looked, sharedActs: 1 }, true, facts), "gifts");
assert.equal(acts.nudge({ ...looked, sharedActs: 1, cherryPicks: 2 }, false, facts), "pick", "nothing to give yet, but cherries hang on the tree");
assert.equal(acts.nudge({ ...looked, sharedActs: 1 }, false, facts), "grow", "nothing to give, nothing to pick");
assert.equal(acts.nudge({ ...looked, harvestEver: false }, false, { ...facts, ripe: true }), "harvest");
assert.equal(acts.nudge({ ...looked, gardenEffects: { compost: 1 } }, false, facts), "challenges");
assert.equal(acts.nudge({ ...looked, seasonTurns: 3 }, false, facts), "seasons");
assert.equal(acts.nudge(looked, false, { ...facts, values: { ...strong, food: 44 } }), "resilience");
assert.ok(!acts.UNLOCKS.includes(acts.CYCLE_SEEN), "looking back is not an unlock card");

