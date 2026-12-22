// Unit tests for lib/relationships.js: which neighbours help each other, which
// relationships a placement has just formed, and which pair to bring together.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const relationships = createRequire(import.meta.url)("../lib/relationships.js");
const { closeLinks, connections, formed, fittingPair, distance } = relationships;
const at = (id, type, x, y) => ({ id, type, x, y });
const told = links => links.map(l => [l.connection, l.help, l.from.id, l.to.id]);

assert.equal(distance({ x: 10, y: 10 }, { x: 20, y: 10 }), 14, "a step to the side counts more: the plot is wide");
for (const rule of relationships.CLOSE) assert.ok(relationships.HELPS.includes(rule.help), rule.kind);
for (const [key, rule] of Object.entries(relationships.CONNECTIONS)) {
  assert.ok(relationships.HELPS.includes(rule.help), key);
  assert.ok(rule.types.includes(rule.from), `${key}: the helper is one of the pair`);
}

// Close relationships: each helper with its nearest partner within reach
const rain = at("r", "rain", 40, 50), bed = at("b", "crop_leafy", 50, 50), farBed = at("f", "crop_root", 90, 50);
assert.deepEqual(closeLinks([rain, bed, farBed]).map(l => [l.kind, l.a.id, l.b.id]), [["water", "r", "b"]], "rain feeds the bed close by, not the far one");
assert.deepEqual(closeLinks([rain, farBed]), []);
assert.deepEqual(closeLinks([at("r", "rain", 40, 50), at("b", "crop_leafy", 40, 76)]).length, 1, "26 is still close");
assert.deepEqual(closeLinks([at("r", "rain", 40, 50), at("b", "crop_leafy", 40, 77)]).length, 0);
assert.deepEqual(closeLinks([]), []);
assert.deepEqual(closeLinks(undefined), []);

// Design connections: the nearest pair of each kind, side by side
const compost = at("c", "compost", 30, 30), house = at("g", "greenhouse", 40, 30), farHouse = at("h", "greenhouse", 80, 30);
assert.deepEqual(connections([compost, farHouse, house]).map(c => [c.key, c.a.id, c.b.id]), [["hotbed", "c", "g"]]);
assert.deepEqual(connections([compost, farHouse]), []);

// Every relationship of a garden, helper first: the threads the spatial garden draws
assert.deepEqual(told(relationships.all([rain, bed, compost, house])).sort(), [["hotbed", "nutrients", "c", "g"], [null, "water", "r", "b"]].sort());
assert.deepEqual(relationships.all([]), []);

// What a placement has just formed
assert.deepEqual(told(formed([rain], [rain, bed])), [[null, "water", "r", "b"]], "the bed placed beside the rain barrel");
assert.deepEqual(told(formed([], [compost, house])), [["hotbed", "nutrients", "c", "g"]]);
assert.deepEqual(formed([rain, bed], [rain, bed]), [], "nothing moved, nothing formed");
assert.deepEqual(told(formed([rain, farBed], [rain, { ...farBed, x: 48 }])), [[null, "water", "r", "f"]], "moving counts as well");
assert.deepEqual(formed([rain, bed], [rain, { ...bed, x: 51 }]), [], "a relationship that already stood is not new");
assert.deepEqual(formed([rain, bed, farBed], [rain, at("f", "crop_root", 70, 50), bed]), [], "moved, but still too far");
assert.deepEqual(formed([rain, bed, { ...farBed, x: 57 }], [rain, { ...farBed, x: 57 }]), [], "taking a bed away forms nothing, even if another is nearest now");

// Several at once: the strongest two, each pair once
const pollinator = at("p", "pollinator", 50, 50), hotel = at("i", "bughotel", 44, 50), mulch = at("m", "mulch", 56, 50), crop = at("k", "crop_herb", 50, 62);
const many = formed([hotel, mulch, crop], [hotel, mulch, crop, pollinator]);
assert.equal(many.length, relationships.SHOWN, "at most two are told at once");
assert.deepEqual(told(many), [["pollinatorpair", "shelter", "i", "p"], ["nectarcover", "shelter", "m", "p"]], "design connections come first");
const everything = formed([hotel, mulch, crop], [hotel, mulch, crop, pollinator], 9), pairs = everything.map(l => [l.from.id, l.to.id].sort().join());
assert.equal(new Set(pairs).size, pairs.length, "a pair that is both is named once");

// The pair to bring together: the shortest way left
assert.equal(fittingPair([]), null);
assert.equal(fittingPair([at("s", "sign", 10, 10), at("n", "bench", 90, 90)]), null, "nothing here can help the other");
const pair = fittingPair([rain, farBed, at("m", "mulch", 5, 5)]);
assert.deepEqual([pair.from.id, pair.to.id, pair.help], ["r", "f", "water"]);
assert.ok(pair.gap > 0);

console.log("Relationship rules OK: close relationships, design connections, what a placement formed, the pair to bring together.");
