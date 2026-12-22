(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.PermacultureActs = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // The six acts of the guided journey, what opens along the way, and when a
  // garden has completed its first cycle and when it flourishes.
  //
  // Rules only (docs/ARCHITECTURE.md): the game keeps the words of each act
  // (eyebrow, label, why, the Garden's line), of each unlock card and of each
  // missing step, and asks these functions.
  const VERSION = "1.0.0";

  const ACTS = Object.freeze(["soil", "water", "food", "shelter", "share", "challenge"]);

  // The first four acts are done while the garden has one of these elements:
  // they describe the garden as it is now, so removing the last one undoes the
  // act. "share" and "challenge" are moments: done once, they stay done.
  const ACT_ELEMENTS = deepFreeze({
    soil: ["compost", "mulch", "hugel"],
    water: ["rain"],
    food: ["hugel", "arch", "herbspiral", "greenhouse", "appletree", "crop_potato", "crop_root", "crop_leafy", "crop_cabbage", "crop_herb"],
    shelter: ["bughotel", "birdhouse", "pollinator"]
  });

  // Unlock cards, in the order the game shows them.
  const UNLOCKS = Object.freeze(["sharing", "seedbank", "kitchen", "askgarden", "seedsaved"]);

  // A flourishing garden: a full year of four seasons, every resilience value at
  // 45 or more, two active design connections, two gifts, one harvest and the
  // learning of three different challenges.
  const FLOURISHING = Object.freeze({ seasons: 4, resilience: 45, connections: 2, gifts: 2, challenges: 3 });

  // A first cycle is a year: the garden has lived through every season once. A
  // garden whose finale was played, or whose cycle was looked back on, keeps it.
  // A workshop has an afternoon, not a year: there the six acts are enough.
  const YEAR = 4;
  function yearLived(st) {
    return (st.seasonTurns || 0) >= YEAR || !!st.workshopLog || !!st.finaleSeen || (st.unlocksSeen || []).indexOf(CYCLE_SEEN) >= 0;
  }

  // Kept beside the unlock cards a player has seen: the first garden cycle was
  // looked back on once it was complete.
  const CYCLE_SEEN = "firstcycle";

  function deepFreeze(value) {
    if (value && typeof value === "object" && !Object.isFrozen(value)) {
      Object.freeze(value);
      Object.keys(value).forEach(key => deepFreeze(value[key]));
    }
    return value;
  }

  function hasMoment(st, key) {
    return (st.journeyMoments || []).indexOf(key) >= 0;
  }

  // Which acts are done ({soil: true, …}): an element act while the garden has
  // one of its elements; "share" after a gift (a shared act or the moment);
  // "challenge" after the challenge moment.
  function actsDone(st) {
    const types = new Set((st.placed || []).map(p => p.type));
    const has = act => ACT_ELEMENTS[act].some(type => types.has(type));
    return {
      soil: has("soil"),
      water: has("water"),
      food: has("food"),
      shelter: has("shelter"),
      share: hasMoment(st, "share") || (st.sharedActs || 0) > 0,
      challenge: hasMoment(st, "challenge")
    };
  }

  // Where the journey is: the acts done, how many, the current act (the first
  // one not done, or the last when all are) and its index.
  function progress(st) {
    const done = actsDone(st);
    const count = ACTS.filter(act => done[act]).length;
    const open = ACTS.findIndex(act => !done[act]);
    const index = open < 0 ? ACTS.length - 1 : open;
    return { done, count, total: ACTS.length, current: ACTS[index], index, ready: count === ACTS.length };
  }

  // The community table opens with the fifth act, at once in free play, and
  // stays open after the first gift, whatever was given (a seed packet too).
  function sharingOpen(st) {
    return st.mode === "explore" || hasMoment(st, "share") || (st.sharedActs || 0) > 0 || progress(st).index >= 4;
  }

  // The garden can be asked (Living Lesson) in free play, after two acts or
  // once two elements stand in the garden.
  function askingOpen(st) {
    return st.mode === "explore" || progress(st).count >= 2 || (st.placed || []).length >= 2;
  }

  // Wild neighbours may visit from the fourth act on (or once its moment came),
  // and at once in free play.
  function wildlifeIntroduced(st) {
    return st.mode === "explore" || progress(st).index >= 3 || hasMoment(st, "shelter");
  }

  // The stories of residents and pests are told only in free play or after the
  // whole journey. A story that cannot be told yet must not hold anything up.
  function storiesAllowed(st) {
    return !(st.mode === "guided" && !progress(st).ready);
  }

  // Pests may break out only in free play or after the whole journey: the
  // guided journey is never interrupted before the player has finished it.
  function pestsAllowed(st) {
    return storiesAllowed(st);
  }

  function unlocked(key, st) {
    const placed = st.placed || [];
    if (key === "sharing") return sharingOpen(st);
    if (key === "seedbank") return placed.some(p => p.type === "seedbank");
    if (key === "kitchen") return placed.some(p => p.type === "kitchen");
    if (key === "askgarden") return askingOpen(st) && (progress(st).count >= 2 || placed.length >= 3);
    if (key === "seedsaved") return Object.keys(st.seedStock || {}).some(type => ((st.seedStock || {})[type] || 0) > 0);
    return false;
  }

  // The next unlock card to show, or null: the first one that is open and not
  // seen yet. Never during the opening story or the introduction, and never
  // "the table is open" to someone who has already given at it.
  function nextUnlock(st) {
    if (st.story || st.intro) return null;
    const seen = st.unlocksSeen || [];
    const given = actsDone(st).share;
    return UNLOCKS.find(key => seen.indexOf(key) < 0 && !(key === "sharing" && given) && unlocked(key, st)) || null;
  }

  // The queued lines of the Garden that still fit. A line about an act belongs
  // to the latest act only; the opening line ("begin") to a garden with no act
  // done. Other lines stay.
  function currentWhispers(queue, st) {
    const moments = (st.journeyMoments || []).filter(key => ACTS.indexOf(key) >= 0);
    const latest = moments[moments.length - 1];
    return (queue || []).filter(line => {
      if (line.key === "begin") return !moments.length;
      return ACTS.indexOf(line.key) < 0 || line.key === latest;
    });
  }

  // The queued reflections that still fit: each belongs to a number of acts
  // done, and is dropped once the garden has more.
  const REFLECTION_ACTS = Object.freeze({ "three-layers": 3, "fair-share": 5 });
  function currentReflections(queue, st) {
    const count = progress(st).count;
    return (queue || []).filter(ref => !(ref.id in REFLECTION_ACTS) || count <= REFLECTION_ACTS[ref.id]);
  }

  // What the guided journey suggests now, or null in free play. An act that asks
  // for an element suggests itself ("soil" … "shelter"). In the fifth act: "share"
  // when the basket holds something that can be shared now (`shareable`), "pick"
  // while cherries hang on the tree and the table is open, "grow" otherwise; in
  // the sixth "season". With all six acts done: "relationship" while no two
  // elements stand close enough, "harvest" or "year" until the garden has lived
  // through four seasons, "reflect" until the first cycle was looked back on, then the step towards a flourishing garden that can be taken now, and
  // last "certificate" until it was opened. `facts` are those of completion(),
  // and `ripe`: something can be harvested now.
  function nudge(st, shareable, facts = {}) {
    if ((st.mode || "guided") !== "guided") return null;
    const journey = progress(st), cherries = (st.cherryPicks || 0) > 0 && sharingOpen(st);
    if (!journey.ready) {
      if (journey.current === "share") return shareable ? "share" : (cherries ? "pick" : "grow");
      return journey.current === "challenge" ? "season" : journey.current;
    }
    const done = completion(st, { links: 0, connections: 0, ...facts });
    if (done.missing.indexOf("relationship") >= 0) return "relationship";
    if (!done.firstCycleReady) return facts.ripe ? "harvest" : "year";
    if (done.flourishingReady) return st.endingSeen ? null : "certificate";
    if ((st.unlocksSeen || []).indexOf(CYCLE_SEEN) < 0) return "reflect";
    const missing = key => done.missing.indexOf(key) >= 0;
    if (missing("connections")) return "connections";
    if (missing("gifts") && (shareable || cherries)) return shareable ? "gifts" : "pick";
    if (missing("harvest") && (facts.ripe || cherries)) return facts.ripe ? "harvest" : "pick";
    return ["challenges", "seasons", "resilience"].find(missing) || "grow";
  }

  function challengeKinds(st) {
    const effects = st.gardenEffects || {};
    return Object.keys(effects).filter(key => Number(effects[key]) > 0).length;
  }

  // The first cycle is complete when all six acts are done, the garden shows at
  // least one relationship (`links`, the visible links between elements) and has
  // lived through a year. A
  // flourishing garden also meets FLOURISHING. `values` are the resilience
  // values (soil, water, food, habitat) and `connections` the active design
  // connections. `missing` lists what is still missing, in the order the game
  // explains it: "act" or "relationship", then "seasons", "resilience",
  // "connections", "gifts", "harvest", "challenges".
  function completion(st, facts) {
    const journey = progress(st);
    const related = journey.ready && facts.links > 0, firstCycleReady = related && yearLived(st);
    const kinds = challengeKinds(st);
    const values = facts.values || {};
    const missing = [];
    if (!related) missing.push(journey.ready ? "relationship" : "act");
    if ((st.seasonTurns || 0) < FLOURISHING.seasons) missing.push("seasons");
    if (Object.keys(values).some(key => values[key] < FLOURISHING.resilience)) missing.push("resilience");
    if (facts.connections < FLOURISHING.connections) missing.push("connections");
    if ((st.sharedActs || 0) < FLOURISHING.gifts) missing.push("gifts");
    if (!st.harvestEver) missing.push("harvest");
    if (kinds < FLOURISHING.challenges) missing.push("challenges");
    return { firstCycleReady, flourishingReady: missing.length === 0, missing, challengeKinds: kinds };
  }

  // The finale plays by itself once: in the guided journey, when the first cycle
  // is complete. The game waits for a calm moment.
  function finaleDue(st, links) {
    return st.mode === "guided" && !st.finaleSeen && progress(st).ready && links > 0 && yearLived(st);
  }

  // What the finale tells about each act, only from what the garden holds: one
  // entry per act done, in order. An element act names the relationship it is
  // part of (`links`, of the act's kind) or else its elements, oldest first
  // (an act whose elements are gone is left out); the fifth names the first gift,
  // when the game knows it, or how many gifts there were; the sixth the first
  // challenge that left something behind.
  const RETOLD = 3;
  function retell(st, facts) {
    const f = facts || {};
    const done = actsDone(st);
    const elements = act => Array.from(new Set((st.placed || []).map(p => p.type))).filter(type => ACT_ELEMENTS[act].indexOf(type) >= 0).slice(0, RETOLD);
    const effects = st.gardenEffects || {};
    return ACTS.filter(act => done[act]).map(act => {
      if (act === "share") return { act, gift: st.firstGift || null, count: Math.max(1, st.sharedActs || 0) };
      if (act === "challenge") {
        const challenge = Object.keys(effects).find(key => Number(effects[key]) > 0);
        return challenge ? { act, challenge } : null;
      }
      const link = act === "shelter" ? null : (f.links || []).find(l => l.kind === act);
      return { act, elements: elements(act), link: link ? [link.a, link.b] : null };
    }).filter(Boolean);
  }

  // The first gift is remembered as it leaves; a garden that gave before the game
  // kept this does not get a later gift for its first.
  function firstGift(st, kind, key) {
    return st.firstGift || ((st.sharedActs || 0) > 0 ? null : { kind, key });
  }

  return {
    VERSION,
    ACTS,
    ACT_ELEMENTS,
    UNLOCKS,
    FLOURISHING,
    CYCLE_SEEN,
    YEAR,
    yearLived,
    hasMoment,
    actsDone,
    progress,
    sharingOpen,
    askingOpen,
    wildlifeIntroduced,
    storiesAllowed,
    pestsAllowed,
    unlocked,
    nextUnlock,
    REFLECTION_ACTS,
    currentWhispers,
    currentReflections,
    nudge,
    challengeKinds,
    completion,
    finaleDue,
    retell,
    firstGift
  };
});
