(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.PermacultureRelationships = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // How the elements of a garden help each other: which pairs stand close
  // enough, who helps whom and with what, which relationships a placement has
  // just formed, and which pair is easiest to bring together.
  //
  // Rules only (docs/ARCHITECTURE.md): the game keeps the words of every
  // relationship, of every design connection and of every kind of help.
  const VERSION = "1.0.0";

  const CROPS = Object.freeze(["hugel", "arch", "herbspiral", "greenhouse", "appletree", "crop_potato", "crop_root", "crop_leafy", "crop_cabbage", "crop_herb"]);

  // Close relationships: the elements in `from` help the nearest element in `to`
  // that stands within `limit`. `help` is what travels between them.
  const CLOSE = deepFreeze([
    { kind: "soil", help: "cover", from: ["mulch"], to: [...CROPS], limit: 24 },
    { kind: "water", help: "water", from: ["rain"], to: [...CROPS, "pollinator"], limit: 26 },
    { kind: "food", help: "pollination", from: ["pollinator", "herbspiral"], to: [...CROPS, "seedbank"], limit: 25 },
    { kind: "habitat", help: "shelter", from: ["bughotel", "birdhouse"], to: ["pollinator", "mulch", "hugel", "compost"], limit: 25 }
  ]);

  // Design connections: eight particular pairs to discover, side by side. `from`
  // is the element that helps.
  const CONNECTION_LIMIT = 22;
  const CONNECTIONS = deepFreeze({
    hotbed: { types: ["compost", "greenhouse"], from: "compost", help: "nutrients" },
    dripcorner: { types: ["rain", "herbspiral"], from: "rain", help: "water" },
    foodforest: { types: ["hugel", "arch"], from: "hugel", help: "nutrients" },
    pollinatorpair: { types: ["bughotel", "pollinator"], from: "bughotel", help: "shelter" },
    seedlibrary: { types: ["seedbank", "pollinator"], from: "pollinator", help: "pollination" },
    classroom: { types: ["bench", "sign"], from: "sign", help: "learning" },
    nectarcover: { types: ["mulch", "pollinator"], from: "mulch", help: "shelter" },
    pestpatrol: { types: ["birdhouse", "hugel"], from: "birdhouse", help: "shelter" }
  });

  const HELPS = Object.freeze(["water", "nutrients", "cover", "shelter", "pollination", "learning"]);
  // At most this many new relationships are shown at once.
  const SHOWN = 2;

  function deepFreeze(value) {
    if (value && typeof value === "object" && !Object.isFrozen(value)) {
      Object.freeze(value);
      Object.keys(value).forEach(key => deepFreeze(value[key]));
    }
    return value;
  }

  // The plot is wider than it is high, so a step to the side counts more.
  function distance(a, b) {
    return Math.hypot((a.x - b.x) * 1.4, a.y - b.y);
  }
  const pairKey = (a, b) => [a.id, b.id].sort().join("|");

  // The close relationships of one rule: each helper with its nearest partner,
  // every pair once.
  function matches(placed, rule) {
    const seen = new Set(), out = [];
    placed.filter(p => rule.from.includes(p.type)).forEach(a => {
      let best = null, nearest = Infinity;
      placed.filter(p => rule.to.includes(p.type) && p.id !== a.id).forEach(b => {
        const d = distance(a, b);
        if (d < nearest) { nearest = d; best = b; }
      });
      if (!best || nearest > rule.limit || seen.has(pairKey(a, best))) return;
      seen.add(pairKey(a, best));
      out.push({ kind: rule.kind, help: rule.help, a, b: best, distance: nearest });
    });
    return out;
  }
  function closeLinks(placed) {
    return CLOSE.flatMap(rule => matches(placed || [], rule));
  }

  // The active design connections: the nearest pair of each kind, side by side.
  function connections(placed) {
    const out = [];
    Object.keys(CONNECTIONS).forEach(key => {
      const [first, second] = CONNECTIONS[key].types;
      let best = null, nearest = Infinity;
      (placed || []).filter(p => p.type === first).forEach(a => (placed || []).filter(p => p.type === second).forEach(b => {
        const d = distance(a, b);
        if (d < nearest) { nearest = d; best = { a, b }; }
      }));
      if (best && nearest <= CONNECTION_LIMIT) out.push({ key, a: best.a, b: best.b, distance: nearest });
    });
    return out;
  }

  // The first season is for looking: a partner is pointed out only by an element
  // that has already lived through a turn of the garden, and a pair only when
  // both of its elements have.
  function resident(item, turn) {
    return (turn || 0) > (item.placedAtTurn || 0);
  }
  function settled(types, placed, turn) {
    return types.every(type => (placed || []).some(p => p.type === type && resident(p, turn)));
  }

  // Every relationship of a garden: who helps whom, with what and how near.
  function all(placed) {
    return [
      ...connections(placed).map(c => {
        const rule = CONNECTIONS[c.key], swap = c.a.type !== rule.from;
        return { connection: c.key, help: rule.help, from: swap ? c.b : c.a, to: swap ? c.a : c.b, near: c.distance / CONNECTION_LIMIT };
      }),
      ...closeLinks(placed).map(l => ({ connection: null, help: l.help, from: l.a, to: l.b, near: l.distance / CLOSE.find(rule => rule.kind === l.kind).limit }))
    ];
  }

  // What the last placement or move formed, strongest first: a design connection
  // before a close relationship, then the pair that stands closer. Only elements
  // that were placed or moved count (a harvest can also change who is nearest),
  // a pair is named once, and at most `limit` are told at a time.
  function formed(before, after, limit = SHOWN) {
    const old = new Map((before || []).map(p => [p.id, p]));
    const touched = new Set((after || []).filter(p => { const was = old.get(p.id); return !was || was.x !== p.x || was.y !== p.y; }).map(p => p.id));
    if (!touched.size) return [];
    const name = link => (link.connection || "close") + ":" + pairKey(link.from, link.to);
    const known = new Set(all(before).map(name)), named = new Set();
    return all(after)
      .filter(link => !known.has(name(link)) && (touched.has(link.from.id) || touched.has(link.to.id)))
      .sort((a, b) => (a.connection ? 0 : 1) - (b.connection ? 0 : 1) || a.near - b.near)
      .filter(link => { const key = pairKey(link.from, link.to); if (named.has(key)) return false; named.add(key); return true; })
      .slice(0, limit);
  }

  // The pair that is easiest to bring together: of all elements that could help
  // each other, the two with the shortest way left. Null when nothing fits.
  function fittingPair(placed) {
    let best = null;
    CLOSE.forEach(rule => (placed || []).filter(p => rule.from.includes(p.type)).forEach(from => {
      (placed || []).filter(p => rule.to.includes(p.type) && p.id !== from.id).forEach(to => {
        const gap = distance(from, to) - rule.limit;
        if (!best || gap < best.gap) best = { from, to, help: rule.help, gap };
      });
    }));
    return best;
  }

  return { VERSION, CROPS, CLOSE, CONNECTIONS, CONNECTION_LIMIT, HELPS, SHOWN, distance, matches, closeLinks, connections, resident, settled, all, formed, fittingPair };
});
