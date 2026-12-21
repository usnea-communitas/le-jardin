(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.PermacultureAlbum = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // The season album: how the player's own garden changed. As a season ends (and
  // at the finale) the game keeps a tiny picture of the garden — which elements
  // stood where, never an image — and compares two of them.
  //
  // Rules only (docs/ARCHITECTURE.md): the game draws the pictures and says what
  // changed. The album lives in the saved garden, so it goes where the garden
  // goes (this browser, the garden file, a workshop's own save) and nowhere else.
  const VERSION = "1.0.0";

  // The first picture and the latest ones, twelve in all.
  const MAX_PICTURES = 12;
  // As many elements as a saved garden may hold.
  const MAX_ITEMS = 200;
  const SEASONS = Object.freeze(["Spring", "Summer", "Autumn", "Winter"]);

  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function whole(value, max) {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0;
  }

  // One element as [type, x, y], and its stage of growth when it has one.
  function item(type, x, y, stage) {
    const out = [type, whole(x, 100), whole(y, 100)];
    if (stage != null) out.push(Math.max(1, whole(stage, 3)));
    return out;
  }

  // The garden `st` as a picture. `facts` are counted by the game: `pairs` of
  // elements that help each other and `neighbours` the design suits.
  function take(st, facts) {
    const f = facts || {};
    return {
      season: SEASONS.indexOf(st.season) >= 0 ? st.season : "Summer",
      turn: whole(st.seasonTurns, 1000000),
      items: (st.placed || []).slice(0, MAX_ITEMS).map(p => item(p.type, p.x, p.y, p.stage)),
      pairs: whole(f.pairs, 999),
      neighbours: whole(f.neighbours, 99)
    };
  }

  function trim(pictures) {
    return pictures.length <= MAX_PICTURES ? pictures : [pictures[0]].concat(pictures.slice(pictures.length - (MAX_PICTURES - 1)));
  }

  // The album with one more picture; a season has one, its latest.
  function keep(album, picture) {
    return trim((album || []).filter(p => p.turn < picture.turn).concat(picture));
  }

  // An album from a save or a garden file: only whole pictures of known elements,
  // one per season, in order and none from a season the garden has not seen yet.
  // `known(type)` says whether an element exists, `grows(type)` whether it has stages.
  function clean(raw, options) {
    const o = options || {};
    const known = o.known || (() => true), grows = o.grows || (() => false);
    const turns = whole(o.turns, 1000000);
    const byTurn = new Map();
    (Array.isArray(raw) ? raw : []).slice(0, MAX_PICTURES * 4).forEach(p => {
      if (!isObject(p) || SEASONS.indexOf(p.season) < 0 || !Number.isInteger(p.turn) || p.turn < 0 || p.turn > turns || !Array.isArray(p.items)) return;
      const items = p.items.slice(0, MAX_ITEMS)
        .filter(i => Array.isArray(i) && typeof i[0] === "string" && known(i[0]) && Number.isFinite(i[1]) && Number.isFinite(i[2]))
        .map(i => item(i[0], i[1], i[2], grows(i[0]) ? (Number.isFinite(i[3]) ? i[3] : 1) : null));
      byTurn.set(p.turn, { season: p.season, turn: p.turn, items, pairs: whole(p.pairs, 999), neighbours: whole(p.neighbours, 99) });
    });
    return trim(Array.from(byTurn.values()).sort((a, b) => a.turn - b.turn));
  }

  // The elements of a picture in the shape the game draws a garden from.
  function placedOf(picture) {
    return picture.items.map((i, index) => {
      const p = { id: "picture-" + index, type: i[0], x: i[1], y: i[2] };
      if (i[3] != null) p.stage = i[3];
      return p;
    });
  }

  function countTypes(picture) {
    const counts = {};
    picture.items.forEach(i => { counts[i[0]] = (counts[i[0]] || 0) + 1; });
    return counts;
  }

  // What changed from one picture to a later one. Moving an element or a crop
  // growing is no change; a swap of one element for another is one added and one gone.
  function compare(before, after) {
    const a = countTypes(before), b = countTypes(after);
    const more = (from, to) => Object.keys(to).reduce((sum, type) => sum + Math.max(0, to[type] - (from[type] || 0)), 0);
    const gain = (from, to) => Math.max(0, to - from);
    return {
      added: { elements: more(a, b), pairs: gain(before.pairs, after.pairs), neighbours: gain(before.neighbours, after.neighbours) },
      gone: { elements: more(b, a), pairs: gain(after.pairs, before.pairs), neighbours: gain(after.neighbours, before.neighbours) }
    };
  }

  return { VERSION, MAX_PICTURES, MAX_ITEMS, take, keep, clean, placedOf, compare };
});
