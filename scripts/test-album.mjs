// Unit tests for lib/album.js: the season album keeps small pictures of the
// garden, survives a damaged save and says what changed between two pictures.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const album = require("../lib/album.js");
const garden = (types, more) => ({ season: "Summer", seasonTurns: 0, placed: types.map((type, i) => ({ id: "p" + i, type, x: 10.4 + i, y: 20.6, paidAmount: 3 })), ...more });

// A picture holds the season, its number, the elements and two counts, nothing else
const first = album.take(garden(["compost"], { placed: [{ id: "a", type: "compost", x: 10.4, y: 20.6, paidAmount: 9 }, { id: "b", type: "crop_leafy", x: 130, y: -4, stage: 2 }], playerName: "Alex" }), { pairs: 1, neighbours: 2 });
assert.deepEqual(first, { season: "Summer", turn: 0, items: [["compost", 10, 21], ["crop_leafy", 100, 0, 2]], pairs: 1, neighbours: 2 });
assert.deepEqual(album.take({}, null), { season: "Summer", turn: 0, items: [], pairs: 0, neighbours: 0 }, "a bare plot is a picture too");
assert.deepEqual(album.placedOf(first), [{ id: "picture-0", type: "compost", x: 10, y: 21 }, { id: "picture-1", type: "crop_leafy", x: 100, y: 0, stage: 2 }]);

// One picture a season (the latest), the first one kept for good, twelve in all
let kept = [];
for (let turn = 0; turn < 30; turn += 1) kept = album.keep(kept, album.take(garden(["compost"], { seasonTurns: turn }), {}));
assert.deepEqual(kept.map(p => p.turn), [0, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29]);
const again = album.keep(kept, album.take(garden(["compost", "rain"], { seasonTurns: 29 }), {}));
assert.equal(again.length, album.MAX_PICTURES);
assert.equal(again[11].items.length, 2, "the finale's picture and the season's end are one picture, the later");
assert.equal(kept[11].items.length, 1, "the album before is not changed");
const full = album.keep([], album.take({ placed: Array.from({ length: 400 }, () => ({ type: "crop_cabbage", x: 50, y: 50, stage: 3 })) }, {}));
assert.equal(full[0].items.length, album.MAX_ITEMS);
assert.ok(JSON.stringify(full).length * album.MAX_PICTURES < 100000, "even the fullest album stays small in the browser's storage");

// A save or a file can hold anything
const options = { known: type => ["compost", "crop_leafy"].includes(type), grows: type => type.startsWith("crop_"), turns: 5 };
for (const junk of [undefined, null, "x", 7, {}, [null, 1, "a", [], {}]]) assert.deepEqual(album.clean(junk, options), []);
assert.deepEqual(album.clean([
  { season: "Autumn", turn: 3, items: [["compost", 300, -2], ["ufo", 1, 1], ["crop_leafy", 5, 5, 99], ["crop_leafy", 6, 6], ["compost", "a", 1], "x"], pairs: -4, neighbours: 1e9, extra: "no" },
  { season: "Summer", turn: 0, items: [], pairs: "2", neighbours: null },
  { season: "Monsoon", turn: 1, items: [] },
  { season: "Winter", turn: 6, items: [] },
  { season: "Winter", turn: 1.5, items: [] },
  { season: "Winter", turn: 2, items: "compost" }
], options), [
  { season: "Summer", turn: 0, items: [], pairs: 2, neighbours: 0 },
  { season: "Autumn", turn: 3, items: [["compost", 100, 0], ["crop_leafy", 5, 5, 3], ["crop_leafy", 6, 6, 1]], pairs: 0, neighbours: 99 }
], "only whole pictures of known elements from seasons already lived, in order");
const roundTrip = JSON.parse(JSON.stringify(kept));
assert.deepEqual(album.clean(roundTrip, { ...options, turns: 29 }), kept, "a good album comes back as it was");
assert.equal(album.clean(Array.from({ length: 48 }, (_, turn) => ({ season: "Spring", turn, items: [] })), { turns: 99 }).length, album.MAX_PICTURES);

// What changed: elements, pairs and neighbours, both ways; moving is no change
const picture = (types, pairs, neighbours) => album.take(garden(types), { pairs, neighbours });
assert.deepEqual(album.compare(picture(["compost"], 0, 1), picture(["compost", "compost", "rain"], 2, 3)), { added: { elements: 2, pairs: 2, neighbours: 2 }, gone: { elements: 0, pairs: 0, neighbours: 0 } });
assert.deepEqual(album.compare(picture(["compost", "rain"], 2, 3), picture(["compost", "arch"], 0, 1)), { added: { elements: 1, pairs: 0, neighbours: 0 }, gone: { elements: 1, pairs: 2, neighbours: 2 } });
const moved = garden(["compost"]); moved.placed[0].x = 80;
assert.deepEqual(album.compare(picture(["compost"], 0, 0), album.take(moved, {})), { added: { elements: 0, pairs: 0, neighbours: 0 }, gone: { elements: 0, pairs: 0, neighbours: 0 } });

console.log("Season album OK: pictures, twelve at most, damaged saves and what changed.");
