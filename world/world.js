// The spatial garden: one window into a small world above Menet. The game stays the
// one that decides; it hands over what stands where (`update`), asks where a pointer
// meets the ground (`pick`) and keeps its own buttons, which this world moves to the
// right place on the screen (`overlay`).
import { Under } from "./under.js";
import {
  NeutralToneMapping,
  Color,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  Mesh,
  PCFShadowMap,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from "three";
import { CELL, makeAtlas, makeGrain } from "./atlas.js";
import { GATE, TREE, U, clamp, gardenMaterial, gardenShadow, height, lerp, smooth, toPlot, toWorld } from "./core.js";
import { isCrop, makeElement } from "./elements.js";
import { Kit, LIFE } from "./kit.js";
import { appleTree, cherryTree, meadow, meadowInstanced, rubble, surroundings } from "./plants.js";
import { Soil, makeGround } from "./ground.js";
import { Sky, lightAt } from "./sky.js";
import { makeValley, makeVillage } from "./village.js";
import { Critters } from "./critters.js";
import { Air, Glows, Puffs, Rings, Threads, glassMaterial, glassPanes, skyUniforms, waterDisc, waterMaterial } from "./effects.js";
import { View } from "./camera.js";

const LOOKS = {
  Spring: { leaf: 0.8, blossom: 1, flower: 0.3, autumn: 0, snow: 0, dry: 0, clouds: 0.62 },
  Summer: { leaf: 1, blossom: 0, flower: 1, autumn: 0, snow: 0, dry: 0.28, clouds: 0.42 },
  Autumn: { leaf: 0.84, blossom: 0, flower: 0.2, autumn: 1, snow: 0, dry: 0.55, clouds: 0.72 },
  Winter: { leaf: 0, blossom: 0, flower: 0, autumn: 1, snow: 1, dry: 0.7, clouds: 0.86 },
};
const TIERS = {
  low: { ratio: 1.25, shadow: 1024, grass: 2600, detail: 0.55, atlas: 512, air: 0.45, fine: false },
  mid: { ratio: 1.6, shadow: 1536, grass: 5200, detail: 0.8, atlas: 1024, air: 0.75, fine: false },
  high: { ratio: 2, shadow: 2048, grass: 9000, detail: 1, atlas: 1024, air: 1, fine: true },
};
// what can be picked up from the ground or from the cherry
const PROPS = {
  sprout(k) {
    k.lump(0.13, 0.04, 0.12, { color: "#4b301f", cell: CELL.stone, half: true, rows: 3, sides: 9 });
    k.tuft(0, 0.02, 0, 0.26, 0.26, { cell: CELL.small, color: "#8fbf52", cards: 3, life: [LIFE.evergreen, 0.4, 0, 0] });
    k.tuft(0, 0.02, 0, 0.16, 0.34, { cell: CELL.herb, color: "#a8d065", cards: 2, life: [LIFE.evergreen, 0.5, 0, 0] });
  },
  leafpile(k) {
    k.lump(0.4, 0.17, 0.34, { color: "#8a4a1c", cell: CELL.straw, half: true, rough: 0.2, rows: 5, sides: 14 });
    for (let i = 0; i < 90; i++) {
      const a = k.rnd() * 6.3,
        r = Math.sqrt(k.rnd()) * 0.47,
        y = 0.18 * Math.max(0, 1 - (r / 0.42) ** 2) + 0.02;
      k.card(Math.cos(a) * r, y, Math.sin(a) * r * 0.85, 0.15, 0.15, {
        yaw: k.rnd() * 6,
        pitch: -1.2 + k.rnd() * 0.7,
        roll: k.rnd() * 6,
        cell: CELL.small,
        color: k.pick(["#c4601c", "#d98a2a", "#a8401a", "#e0ac44"]),
        life: [LIFE.lasting, 0.05, 0, 3],
        n: [0, 1, 0.2],
      });
    }
  },
  cherries(k) {
    for (const [x, y, z] of [
      [-0.06, 0, 0],
      [0.06, -0.03, 0.02],
      [0, -0.05, 0.07],
    ]) {
      k.pole([0, 0.17, 0], [x, y + 0.05, z], 0.006, 0.005, { color: "#6f8a3c", cell: CELL.plain, sides: 4 });
      k.lump(0.062, 0.06, 0.062, { x, y, z, color: k.pick(["#c01c34", "#a31228"]), cell: CELL.plain, rough: 0.02, rows: 7, sides: 11 });
    }
    for (const s of [-1, 1])
      k.card(s * 0.09, 0.17, 0, 0.18, 0.18, { roll: s * 1.2, cell: CELL.small, color: "#6f9a3c", life: [LIFE.evergreen, 0.3, 0, 0] });
  },
};
const near = (a, b, step) => (a < b ? Math.min(b, a + step) : Math.max(a - step, b));
const spring = (t) => (t >= 1 ? 1 : 1 - Math.pow(1 - t, 3) * Math.cos(t * 7.2) * (1 - t * 0.2));

export class World {
  constructor(canvas, { quality = "mid", still = false, overlay = null, onSlow = null, onLost = null } = {}) {
    this.canvas = canvas;
    this.quality = quality;
    this.tier = TIERS[quality];
    this.still = still;
    this.overlay = overlay;
    this.onSlow = onSlow;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance", stencil: false });
    const r = this.renderer;
    r.outputColorSpace = SRGBColorSpace;
    r.toneMapping = NeutralToneMapping;
    r.toneMappingExposure = 1;
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    r.setClearColor(0x9fb4c8, 1);
    this.lost = (event) => {
      event.preventDefault();
      this.stop();
      if (onLost) onLost();
    };
    canvas.addEventListener("webglcontextlost", this.lost);
    this.scene = new Scene();
    this.scene.matrixWorldAutoUpdate = true;
    this.view = new View();
    this.time = 20;
    this.model = { season: "Spring", placed: [], links: [], critters: [], props: [], health: 0 };
    this.items = new Map();
    this.props = new Map();
    this.shapes = new Map();
    this.parts = {};
    this.ratio = 1;
    this.slow = 0;
    this.wanted = true;
    this.running = false;
    this.pointer = null;
    U.uGrain.value = makeGrain(512);
    this.atlas = makeAtlas(this.tier.atlas);
    this.atlas.anisotropy = Math.min(4, r.capabilities.getMaxAnisotropy());
    this.leafy = gardenMaterial({ map: this.atlas, leafy: true });
    this.crown = gardenMaterial({ map: this.atlas, leafy: true, fade: true });
    this.shade = gardenShadow({ map: this.atlas });
    this.glass = glassMaterial();
    this.water = waterMaterial();
    this.hour = this.hourGoal = 16.4;
    this.look = { ...LOOKS.Spring };
    this.lookGoal = LOOKS.Spring;
    this.season = this.seasonWas = "Spring";
    this.seasonMix = 1;
    this.sun = new DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    const s = this.sun.shadow;
    s.mapSize.set(this.tier.shadow, this.tier.shadow);
    s.camera.left = -11;
    s.camera.right = 11;
    s.camera.top = 9.5;
    s.camera.bottom = -9.5;
    s.camera.near = 1;
    s.camera.far = 60;
    s.bias = -0.0006;
    s.normalBias = 0.035;
    s.radius = 2.4;
    this.fill = new HemisphereLight(0xffffff, 0x888888, 1);
    this.sky = new Sky();
    this.scene.add(this.sun, this.sun.target, this.fill, this.sky.mesh);
    this.queue = [
      () => this.buildGround(),
      () => this.buildTree(),
      () => this.buildSurroundings(),
      () => this.buildValley(),
      () => this.buildMeadow(),
      () => this.buildEffects(),
    ];
  }
  solid(geometry, material = this.leafy, cast = true) {
    const m = new Mesh(geometry, material);
    m.castShadow = cast;
    m.receiveShadow = true;
    m.customDepthMaterial = this.shade;
    return m;
  }
  buildGround() {
    this.soil = new Soil();
    this.ground = makeGround(this.tier.fine);
    this.scene.add(this.ground);
  }
  buildTree() {
    this.cherry = this.solid(cherryTree(this.tier.detail), this.crown);
    this.cherry.position.set(TREE.x, height(TREE.x, TREE.z), TREE.z);
    this.scene.add(this.cherry);
  }
  buildSurroundings() {
    const m = this.solid(surroundings(this.tier.detail));
    m.frustumCulled = false;
    this.scene.add(m);
  }
  buildValley() {
    this.valley = makeValley();
    this.scene.add(this.valley);
    const v = makeVillage(this.tier.detail);
    this.chimneys = v.chimneys;
    const m = this.solid(v.geometry, this.leafy, false);
    m.receiveShadow = false;
    m.frustumCulled = false;
    this.scene.add(m);
  }
  buildMeadow() {
    const mat = gardenMaterial({ map: this.atlas, leafy: true, instanced: meadowInstanced }),
      dark = gardenShadow({ map: this.atlas, instanced: meadowInstanced }),
      n = this.tier.grass,
      add = (o) => {
        const m = meadow(mat, dark, o);
        this.scene.add(m);
        return m;
      };
    add({
      count: n,
      cell: CELL.grass,
      colors: ["#86a349", "#75963f", "#9aae55", "#698a3b"],
      w: 0.34,
      h: 0.3,
      seed: 11,
      life: [LIFE.lasting, 0.7, 0.5, 3],
      needs: [0.12, 0.92],
    });
    const stony = gardenMaterial({ map: this.atlas, instanced: rubble }),
      crumbs = meadow(stony, dark, {
        count: Math.round(n * 0.32),
        stones: true,
        w: 0.04,
        h: 0.026,
        seed: 71,
        life: [0, 0, 0, 0],
        colors: ["#6b4a33", "#7d5a40", "#59402e", "#a09480", "#8d816e"],
      });
    this.scene.add(crumbs);
    add({
      count: Math.round(n * 0.2),
      cell: CELL.herb,
      colors: ["#7f9f46", "#92ad50", "#6c8c3c"],
      w: 0.36,
      h: 0.34,
      seed: 23,
      life: [LIFE.leaf, 0.6, 0.5, 0],
      needs: [0.35, 0.95],
      avoid: 0.42,
    });
    add({
      count: Math.round(n * 0.15),
      cell: CELL.daisy,
      colors: ["#ffffff", "#fff4dc", "#ffe27a"],
      w: 0.21,
      h: 0.25,
      seed: 37,
      life: [LIFE.summer, 0.7, 0.18, 1],
      needs: [0.5, 0.95],
      avoid: 0.5,
    });
    add({
      count: Math.round(n * 0.1),
      cell: CELL.spike,
      colors: ["#9a7fd0", "#c17fb4", "#7f8fd8"],
      w: 0.2,
      h: 0.34,
      seed: 41,
      life: [LIFE.summer, 0.8, 0.45, 1],
      needs: [0.62, 0.98],
      avoid: 0.54,
    });
  }
  buildEffects() {
    this.threads = new Threads();
    this.preview = new Threads();
    this.rings = new Rings();
    this.puffs = new Puffs();
    this.glows = new Glows();
    this.critters = new Critters(this.leafy, this.shade);
    this.air = {};
    for (const kind of ["petal", "leaf", "snow", "rain", "mote"]) {
      this.air[kind] = new Air(kind, this.tier.air);
      this.scene.add(this.air[kind].mesh);
    }
    this.scene.add(this.threads.mesh, this.preview.mesh, this.rings.mesh, this.puffs.mesh, this.glows.mesh, this.critters.group);
    this.holder = new Group();
    this.scene.add(this.holder);
    this.ready = true;
  }
  // The world is made in small steps so the page never stops answering.
  async build(progress) {
    const n = this.queue.length;
    for (let i = 0; i < n; i++) {
      this.queue[i]();
      if (progress) progress((i + 1) / (n + 1));
      await new Promise((done) => setTimeout(done, 0));
      if (this.gone) return;
    }
    this.queue = [];
    this.applyLight();
    this.update(this.model, { settle: true });
    if (this.renderer.compileAsync) await this.renderer.compileAsync(this.scene, this.view.camera).catch(() => {});
    if (progress) progress(1);
  }

  // ---- shapes ----
  shape(type, stage) {
    const key = type + stage;
    if (!this.shapes.has(key)) {
      if (type === "appletree") this.shapes.set(key, { solid: appleTree(Math.max(0.75, this.tier.detail)), top: 2.7, wide: 1.9 });
      else if (PROPS[type]) {
        const k = new Kit(9);
        PROPS[type](k);
        this.shapes.set(key, { solid: k.geometry(), top: 0.4, wide: 0.6 });
      } else {
        const e = makeElement(type, stage);
        if (e.glass) e.panes = glassPanes(e.glass);
        if (e.water) e.discs = e.water.map((w) => ({ ...w, geometry: waterDisc(w.r) }));
        this.shapes.set(key, e);
      }
    }
    return this.shapes.get(key);
  }
  body(type, stage) {
    const e = this.shape(type, stage),
      g = new Group();
    g.add(this.solid(e.solid));
    g.shape = e;
    if (e.panes) {
      const m = new Mesh(e.panes, this.glass);
      m.renderOrder = 2;
      g.add(m);
    }
    if (e.discs)
      e.discs.forEach((w) => {
        const m = new Mesh(w.geometry, this.water);
        m.position.set(w.x, w.y, w.z);
        g.add(m);
      });
    return g;
  }
  top(type, stage = 0) {
    return this.shape(type, isCrop(type) ? stage : 0).top;
  }

  // ---- what the game says ----
  update(model, { settle = false } = {}) {
    const old = this.model;
    this.model = { ...old, ...model };
    const m = this.model;
    if (!this.ready) return;
    const quick = settle || this.still;
    const seen = new Set(),
      at = new Map();
    for (const p of m.placed) {
      seen.add(p.id);
      const stage = isCrop(p.type) ? clamp(p.stage || 0, 0, 2) : 0,
        key = p.type + stage,
        w = toWorld(p.x, p.y);
      at.set(p.id, { ...p, ...w });
      let it = this.items.get(p.id);
      if (!it) {
        it = { id: p.id, group: new Group(), born: quick ? -99 : this.time + (p.wait || 0), x: w.x, z: w.z };
        this.items.set(p.id, it);
        this.holder.add(it.group);
      }
      if (it.key !== key) {
        if (it.body) {
          it.group.remove(it.body);
          it.grew = quick ? -99 : this.time;
        }
        it.body = this.body(p.type, stage);
        it.key = key;
        it.group.add(it.body);
        it.group.rotation.y =
          p.type === "greenhouse" || p.type === "kitchen"
            ? 0
            : ((((p.id.length * 37 + p.id.charCodeAt(p.id.length - 1) * 53) % 40) - 20) * Math.PI) / 260;
      }
      const grown = p.type === "appletree" && p.grown != null ? 0.42 + 0.58 * clamp(p.grown) : 1;
      if (it.grown !== grown) {
        it.grown = grown;
        it.s = -1;
      }
      it.to = w;
      it.data = p;
      it.leaving = 0;
      if (quick) {
        it.x = w.x;
        it.z = w.z;
      }
    }
    for (const [id, it] of this.items)
      if (!seen.has(id)) {
        if (quick) {
          this.holder.remove(it.group);
          this.items.delete(id);
        } else if (!it.leaving) it.leaving = this.time;
      }
    const props = new Set();
    for (const p of m.props || []) {
      props.add(p.id);
      if (!this.props.has(p.id)) {
        const g = this.body(p.kind, 0);
        g.born = quick ? -99 : this.time;
        const w = p.raw ? { x: p.x, y: height(p.x, p.z) + p.y, z: p.z } : toWorld(p.x, p.y);
        g.position.set(w.x, w.y == null ? height(w.x, w.z) : w.y, w.z);
        this.props.set(p.id, g);
        this.holder.add(g);
      }
    }
    for (const [id, g] of this.props)
      if (!props.has(id)) {
        this.holder.remove(g);
        this.props.delete(id);
      }
    this.at = at;
    const pairs = m.links.map((l) => ({ ...l, a: at.get(l.from), b: at.get(l.to) })).filter((l) => l.a && l.b);
    this.pairs = pairs;
    this.view.blocks = [...at.values()]
      .map((p) => ({ x: p.x, z: p.z, r: (this.shape(p.type, isCrop(p.type) ? clamp(p.stage || 0, 0, 2) : 0).wide || 1) * 0.42 }))
      .concat([{ x: TREE.x, z: TREE.z, r: 0.5 }]);
    this.threads.set(m.showLinks === false ? [] : pairs, this.time, quick);
    this.soil.set(
      [...at.values()],
      pairs.map((l) => [l.a, l.b]),
      m.health || 0,
    );
    if (quick) this.soil.settle();
    this.critters.set((m.critters || []).map((c) => ({ ...c, ...toWorld(c.x, c.y) })));
    this.circle();
    this.lamps();
    if (m.season !== this.season && LOOKS[m.season]) {
      this.seasonWas = this.season;
      this.season = m.season;
      this.seasonMix = quick ? 1 : 0;
      this.lookGoal = LOOKS[m.season];
    } else if (!LOOKS[m.season]) this.lookGoal = LOOKS.Spring;
    if (m.hour != null) this.hourGoal = m.hour;
    if (quick) {
      this.look = { ...this.lookGoal };
      this.hour = this.hourGoal;
      this.seasonWas = this.season;
      this.seasonMix = 1;
    }
    this.weather();
    this.applyLight();
    if (this.earth && this.below) this.fillEarth();
    this.renderer.shadowMap.needsUpdate = true;
    this.collect();
    this.touch();
  }
  weather() {
    const s = this.season,
      w = this.model.weather || "",
      calm = this.still ? 0 : 1;
    if (!this.air) return;
    const goal = {
      petal: s === "Spring" ? 0.75 : 0,
      leaf: s === "Autumn" ? 0.55 : 0,
      snow: s === "Winter" ? (w === "clear" ? 0.12 : 0.8) : 0,
      rain: w === "rain" && s !== "Winter" ? 0.9 : 0,
      mote: s === "Summer" || (U.uNight.value > 0.5 && s !== "Winter") ? 0.8 : s === "Spring" ? 0.35 : 0,
    };
    for (const k in goal) {
      this.air[k].goal = goal[k] * calm;
      if (this.still) this.air[k].step(1, true);
    }
  }
  // ---- under the ground (under.js), made when the player first looks there ----
  setUnder(on) {
    if (!this.ready || this.reel) on = false;
    if (on && !this.earth) this.earth = new Under({ still: this.still });
    this.below = on;
    if (on) {
      this.fillEarth();
      this.sprout = this.still ? 1 : 0;
    }
    this.view.setDepth(on);
    this.touch();
  }
  get under() {
    return !!this.earth && this.view.depth > 0.5;
  }
  fillEarth() {
    const seekers = (this.model.seekers || []).map(([a, b]) => ({ a: this.at.get(a), b: this.at.get(b) })).filter((l) => l.a && l.b);
    this.earth.set(this.at, this.pairs || [], seekers, this.model.health || 0, this.season);
  }
  circle() {
    const m = this.model,
      rings = [],
      focus = this.drag || (m.selected && this.at && this.at.get(m.selected));
    if (focus && focus.x != null) {
      const at = focus.world || focus,
        wide = this.shape(focus.type, isCrop(focus.type) ? clamp(focus.stage || 0, 0, 2) : 0).wide || 1;
      rings.push({ x: at.x, z: at.z, r: wide * 0.62, solid: true });
    }
    const near = this.drag ? this.drag.partners || [] : m.partners || [],
      reach = this.drag ? this.drag.reach : m.reach;
    if (reach)
      for (const id of near) {
        const p = this.at && this.at.get(id);
        if (p) rings.push({ x: p.x, z: p.z, r: reach * 0.1 });
      }
    if (m.cursor) {
      const w = toWorld(m.cursor.x, m.cursor.y);
      rings.push({ ...w, r: 0.55, solid: true });
    }
    this.rings.set(rings);
  }
  lamps() {
    const list = [],
      puffs = [],
      warm = [1.5, 0.78, 0.3],
      y0 = height(GATE.x, GATE.z);
    for (const it of this.items.values()) {
      if (it.leaving) continue;
      const e = it.body.shape,
        w = it.to,
        y = height(w.x, w.z),
        a = it.group.rotation.y,
        spot = (p) => ({ x: w.x + p.x * Math.cos(a) + p.z * Math.sin(a), y: y + p.y, z: w.z - p.x * Math.sin(a) + p.z * Math.cos(a) });
      if (e.lamp) {
        list.push({ ...spot(e.lamp), size: 1.5, tone: [0.9, 0.46, 0.17], kind: 0 });
        list.push({ x: w.x, y: y + 0.05, z: w.z + 0.35, size: 3.6, tone: [0.5, 0.24, 0.08], kind: 1 });
      }
      if (e.fire) list.push({ ...spot(e.fire), size: 0.62, tone: [1.6, 0.6, 0.14], kind: 2 });
      if (e.steam)
        puffs.push({ ...spot(e.steam), size: e.steam.soft ? 0.16 : 0.2, pace: 0.16, rise: 0.75, thick: e.steam.soft ? 0.12 : 0.24, n: 5 });
      if (it.data.ready) list.push({ x: w.x, y: y + 0.045, z: w.z, size: 2, tone: [0.62, 0.42, 0.1], kind: 3 });
    }
    for (const s of [-1, 1]) list.push({ x: GATE.x + s * 0.72, y: y0 + 1.5, z: GATE.z + 0.16, size: 0.9, tone: warm, kind: 0 });
    list.push({ x: GATE.x, y: y0 + 0.06, z: GATE.z + 0.5, size: 3.4, tone: [0.45, 0.22, 0.08], kind: 1 });
    this.glows.set(list);
    (this.chimneys || []).slice(0, 7).forEach((c) => puffs.push({ ...c, size: 1.15, pace: 0.055, rise: 6, thick: 0.34, n: 6 }));
    this.puffs.set(this.still ? [] : puffs);
  }
  applyLight() {
    const a = lightAt(this.hour, this.season);
    let l = a;
    if (this.seasonMix < 1) {
      const b = lightAt(this.hour, this.seasonWas),
        t = 1 - smooth(0, 1, this.seasonMix);
      l = { ...a };
      for (const k of ["sun", "sky", "earth", "top", "low", "glow", "haze"]) l[k] = a[k].clone().lerp(b[k], t);
      for (const k of ["power", "fill", "thick", "night"]) l[k] = lerp(a[k], b[k], t);
      l.dir = a.dir.clone().lerp(b.dir, t).normalize();
    }
    const rain = this.model.weather === "rain" ? 1 : 0;
    if (rain) l.power *= 0.62;
    this.sun.color.copy(l.sun);
    this.sun.intensity = l.power;
    this.sun.position.copy(l.dir).multiplyScalar(28);
    this.sun.target.position.set(0, 0, -0.8);
    this.fill.color.copy(l.sky);
    this.fill.groundColor.copy(l.earth);
    this.fill.intensity = l.fill * 1.9;
    U.uBounce.value
      .copy(l.sun)
      .lerp(l.sky, 0.45)
      .multiplyScalar(lerp(0.95, 0.5, l.night) * l.fill);
    U.uSunDir.value.copy(l.dir);
    U.uSunTint.value.copy(l.sun);
    U.uSunPower.value = l.power / 3.5;
    U.uHaze.value.copy(l.haze);
    U.uHazeSun.value.copy(l.glow).lerp(l.haze, 0.25);
    U.uHazeDensity.value = l.thick * 0.85;
    U.uNight.value = l.night;
    skyUniforms.uSkyTop.value.copy(l.top);
    skyUniforms.uSkyLow.value.copy(l.low);
    this.sky.set(l, (this.look ? this.look.clouds : 0.5) + rain * 0.25);
    this.renderer.toneMappingExposure = lerp(1.12, 1.2, l.night);
    const k = this.look;
    U.uLeaf.value = k.leaf;
    U.uBlossom.value = k.blossom;
    U.uFlower.value = k.flower;
    U.uAutumn.value = k.autumn;
    U.uSnow.value = k.snow;
    U.uDry.value = k.dry;
  }
  // one step of the year: leaves go before the snow comes, snow goes before the leaves return
  turnYear(dt) {
    const k = this.look,
      g = this.lookGoal,
      s = dt * 0.3;
    let moving = false;
    const go = (key, step) => {
      const v = near(k[key], g[key], step);
      if (v !== k[key]) {
        k[key] = v;
        moving = true;
      }
    };
    if (k.leaf < 0.12 && g.autumn < 0.5) go("autumn", 1);
    else go("autumn", s);
    if (g.leaf < k.leaf || k.snow < 0.45) go("leaf", s * 1.15);
    if (g.snow <= k.snow || k.leaf < 0.45) go("snow", s * 0.95);
    if (g.blossom < k.blossom || k.snow < 0.3) go("blossom", s);
    go("flower", s);
    go("dry", s);
    go("clouds", s);
    if (k.snow !== g.snow || k.leaf !== g.leaf) moving = true;
    if (this.seasonMix < 1) {
      this.seasonMix = Math.min(1, this.seasonMix + dt * 0.35);
      moving = true;
    }
    let d = ((this.hourGoal - this.hour + 36) % 24) - 12;
    if (Math.abs(d) > 0.01) {
      this.hour += Math.sign(d) * Math.min(Math.abs(d), dt * Math.max(0.5, Math.abs(d) * 1.4));
      moving = true;
      const night = U.uNight.value > 0.5;
      if (night !== this.wasNight) {
        this.wasNight = night;
        this.weather();
      }
    }
    return moving;
  }

  // ---- a thing in the hand ----
  // {type, stage, id, x, y, reach, links: [{id, from, to, help}], ok}
  // the edges of the window under the game's panels; the garden moves aside in a third of a second
  setInset(goal) {
    const same = this.insetGoal && ["left", "right", "top", "bottom"].every((k) => this.insetGoal[k] === goal[k]);
    if (same) return;
    this.insetGoal = goal;
    if (!this.inset || this.still) {
      this.inset = { ...goal };
      if (this.width) this.view.fit(this.width, this.height, this.reel ? null : this.inset);
      this.insetGo = false;
    } else this.insetGo = true;
    this.touch();
  }
  moveInset(dt) {
    const k = 1 - Math.exp(-dt * 9);
    let far = 0;
    for (const e of ["left", "right", "top", "bottom"]) {
      this.inset[e] = lerp(this.inset[e], this.insetGoal[e], k);
      far = Math.max(far, Math.abs(this.inset[e] - this.insetGoal[e]));
    }
    if (far < 0.6) {
      this.inset = { ...this.insetGoal };
      this.insetGo = false;
    }
    this.view.fit(this.width, this.height, this.inset);
    this.marksDirty = true;
  }
  setDrag(d) {
    if (!d) {
      if (this.drag) {
        this.scene.remove(this.hand);
        const it = this.drag.id && this.items.get(this.drag.id);
        if (it) {
          it.group.visible = true;
          it.x = this.hand.position.x;
          it.z = this.hand.position.z;
        }
        this.hand = this.drag = null;
        this.preview.set([], this.time, true);
        this.circle();
        this.renderer.shadowMap.needsUpdate = true;
        this.touch();
      }
      return;
    }
    if (!this.ready) return;
    const stage = isCrop(d.type) ? clamp(d.stage || 0, 0, 2) : 0,
      w = toWorld(d.x, d.y);
    if (!this.hand || this.hand.key !== d.type + stage) {
      if (this.hand) this.scene.remove(this.hand);
      this.hand = this.body(d.type, stage);
      this.hand.key = d.type + stage;
      this.hand.position.set(w.x, height(w.x, w.z) + 0.3, w.z);
      this.scene.add(this.hand);
    }
    this.drag = { ...d, stage, world: w };
    const it = d.id && this.items.get(d.id);
    if (it) it.group.visible = false;
    this.preview.set(
      (d.links || [])
        .map((l) => {
          const o = this.at.get(l.to);
          return o && { id: l.id, a: o, b: w, help: l.help };
        })
        .filter(Boolean),
      this.time,
      false,
    );
    this.circle();
    this.touch();
  }

  // ---- the window ----
  resize(width, height2, ratio = globalThis.devicePixelRatio || 1) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height2);
    this.ratio = Math.min(ratio, this.tier.ratio) * (this.scale || 1);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(this.width, this.height, false);
    this.view.fit(this.width, this.height, this.reel ? null : this.inset);
    this.touch();
  }
  // plot percent under a point of the canvas (CSS pixels from its corner)
  pick(px, py, loose = false) {
    const g = this.view.ground((px / this.width) * 2 - 1, 1 - (py / this.height) * 2);
    if (!g) return null;
    const p = toPlot(g.x, g.z);
    if (!loose && (p.x < -6 || p.x > 106 || p.y < -8 || p.y > 110)) return null;
    return p;
  }
  project(x, y, up = 0, raw = false) {
    const w = raw ? { x, z: y } : toWorld(x, y),
      p = (this.spot || (this.spot = new Vector3())).set(w.x, height(w.x, w.z) + up, w.z),
      far = p.distanceTo(this.view.camera.position);
    p.project(this.view.camera);
    return {
      x: ((p.x + 1) / 2) * this.width,
      y: ((1 - p.y) / 2) * this.height,
      far,
      behind: p.z > 1,
      size: (this.view.tall || this.height) / (2 * Math.tan((this.view.camera.fov * Math.PI) / 360) * far),
    };
  }
  collect() {
    if (!this.overlay) return;
    this.marks = [...this.overlay.querySelectorAll("[data-gx]")];
    this.marksDirty = true;
  }
  // the game's own buttons follow the things they stand for
  sync() {
    if (!this.marks) return;
    const w = this.width,
      h = this.height;
    for (const el of this.marks) {
      const d = el.dataset,
        p = this.project(+d.gx, +d.gy, +(d.gz || 0), d.raw === "1"),
        hide = p.behind || p.x < -80 || p.x > w + 80 || p.y < -80 || p.y > h + 120;
      const s = `${p.x.toFixed(1)}|${p.y.toFixed(1)}`;
      if (el._at === s && el._hide === hide) continue;
      el._at = s;
      if (el._hide !== hide) {
        el._hide = hide;
        el.toggleAttribute("data-away", hide);
      }
      el.style.setProperty("--sx", p.x.toFixed(1) + "px");
      el.style.setProperty("--sy", p.y.toFixed(1) + "px");
      if (d.dragId) el.style.setProperty("--hx", (clamp(p.x, 108, Math.max(108, w - 108)) - p.x).toFixed(1) + "px");
      el.style.setProperty("--sz", p.size.toFixed(1) + "px");
      el.style.setProperty("--zi", Math.max(5, Math.round(60 - p.far * 1.6)));
      if (d.wide) el.style.setProperty("--sw", (p.size * +d.wide).toFixed(1) + "px");
      if (d.tall) el.style.setProperty("--sh", (p.size * +d.tall).toFixed(1) + "px");
    }
  }
  // The closing scene: the same garden, filmed slowly from all sides into another picture.
  // wakes: {id: seconds} says when each thing grows.
  film(canvas, wakes = null) {
    if (!this.ready) return false;
    this.setUnder(false);
    this.view.depth = 0;
    if (this.veil) this.veil(0);
    this.reel = { canvas, at: 0, keep: { w: this.width, h: this.height, goal: { ...this.view.goal }, mode: this.view.mode } };
    this.view.setWalk(false);
    this.view.blend = 0;
    this.view.path = null;
    if (wakes && !this.still) for (const [id, it] of this.items) it.born = this.time + (wakes[id] || 0);
    this.touch();
    return true;
  }
  endFilm() {
    const r = this.reel;
    if (!r) return;
    this.reel = null;
    this.view.camera.clearViewOffset();
    for (const it of this.items.values()) if (it.born > this.time) it.born = this.time;
    this.resize(r.keep.w, r.keep.h);
    this.view.goal = { ...r.keep.goal };
    this.view.now = { ...r.keep.goal };
  }
  filmStep(dt) {
    const r = this.reel,
      box = r.canvas.getBoundingClientRect(),
      ratio = Math.min(globalThis.devicePixelRatio || 1, this.tier.ratio),
      w = Math.round(box.width),
      h = Math.round(box.height);
    if (!w || !h) return;
    if (r.w !== w || r.h !== h) {
      r.w = w;
      r.h = h;
      this.resize(w, h);
      r.canvas.width = Math.round(w * ratio);
      r.canvas.height = Math.round(h * ratio);
    }
    r.at += this.still ? 0 : dt;
    const t = r.at,
      home = this.view.home,
      ease = smooth(0, 26, t),
      v = this.view.now;
    v.az = this.still ? 0 : -0.62 * Math.cos(t * 0.085) + 0.12;
    v.pitch = home.pitch + 0.05 + Math.sin(t * 0.07) * 0.07;
    v.dist = home.dist * lerp(0.62, w > h ? 1.08 : 0.98, ease) * (1 + Math.sin(t * 0.06) * 0.05);
    v.x = Math.sin(t * 0.05) * 0.6;
    v.z = lerp(0.2, home.z, ease);
    if (this.still) Object.assign(v, home);
    Object.assign(this.view.goal, v);
    // the words stand beside the garden (or under it on a phone): it moves out of their way
    if (w > 1000 || h < 600) this.view.camera.setViewOffset(w, h, w * 0.17, 0, w, h);
    else this.view.camera.setViewOffset(w, h, 0, h * 0.14, w, h);
    this.active = this.time + 1;
    this.wanted = true;
  }
  touch() {
    this.wanted = true;
    this.active = this.time + 0.6;
    if (this.asleep && this.running) {
      this.asleep = false;
      this.last = 0;
      this.frame = requestAnimationFrame(this.loop);
    }
  }
  start() {
    if (this.running || this.gone) return;
    this.running = true;
    this.last = 0;
    this.asleep = false;
    this.loop = (now) => this.tick(now);
    this.frame = requestAnimationFrame(this.loop);
  }
  stop() {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }
  setStill(still) {
    this.still = still;
    if (this.ready) this.update({}, { settle: still });
  }
  tick(now) {
    if (!this.running) return;
    const gap = this.last ? now - this.last : 16;
    // a quiet garden breathes at thirty pictures a second; a moving view gets all of them
    if (!this.still && this.time > (this.active || 0) && this.last && gap < 30) {
      this.frame = requestAnimationFrame(this.loop);
      return;
    }
    this.last = now;
    if (this.probe) {
      this.probeRhythm(gap);
      this.frame = requestAnimationFrame(this.loop);
      return;
    }
    const dt = Math.min(0.1, gap / 1000),
      drew = this.step(dt);
    if (drew && !document.hidden && gap < 3000) this.measure(Math.min(400, gap));
    if (this.still && !this.wanted) {
      this.asleep = true;
      return;
    }
    this.frame = requestAnimationFrame(this.loop);
  }
  // a device that cannot keep up gets a softer picture, not a slower one
  measure(gap) {
    const busy = this.time < (this.active || 0);
    if (!busy) return;
    this.slow = this.slow * 0.95 + gap * 0.05;
    this.seen = (this.seen || 0) + 1;
    if (this.seen < (this.slow > 130 ? 24 : 90)) return;
    const slow = this.slow;
    this.seen = 0;
    this.slow = 0;
    // a browser may hold every page at thirty pictures a second (a battery, a hidden rule): that is not slowness
    if (slow < 40) this.tried = 0;
    else if (!this.fixed || slow > 90) this.probe = { slow, seen: -1, sum: 0 };
  }
  // A window in the background gets a picture a second at most, however fast the device is. So before
  // the garden calls the device slow, it draws nothing for four frames: if they come no sooner, the
  // browser keeps the pace, not the drawing.
  probeRhythm(gap) {
    const probe = this.probe;
    if (++probe.seen > 0) probe.sum += Math.min(400, gap); // the first gap still belongs to the last drawing
    if (probe.seen < 4) return;
    this.probe = null;
    if (probe.sum / 4 < probe.slow * 0.6) this.soften(probe.slow);
  }
  soften(slow) {
    const before = this.tried;
    this.tried = 0;
    if (this.fixed) {
      // already as good as it gets
    } else if (before && slow > before * 0.92) {
      // fewer points did not help, so the sharp picture may stay
      this.fixed = true;
      this.scale = 1;
    } else if ((this.scale || 1) > 0.55) {
      this.scale = (this.scale || 1) * (slow > 60 ? 0.7 : 0.82);
      this.tried = slow;
    }
    if (this.tried || this.fixed) {
      const v = { ...this.view.goal };
      this.resize(this.width, this.height);
      this.view.goal = v;
    }
    if (!this.tried && slow > 90 && this.onSlow) this.onSlow(); // still hardly moving: the painted plot serves better
  }
  step(dt, draw = true) {
    this.time += this.still ? 0 : dt;
    U.uTime.value = this.time;
    if (!this.ready) return false;
    let shadows = false,
      moving = this.wanted;
    if (this.turnYear(this.still ? 9 : dt)) {
      this.applyLight();
      shadows = true;
      moving = true;
    }
    for (const [id, it] of this.items) {
      const age = this.time - it.born,
        k = this.still ? 1 : 1 - Math.exp(-dt * 12);
      if (it.to && (Math.abs(it.to.x - it.x) > 0.001 || Math.abs(it.to.z - it.z) > 0.001)) {
        it.x += (it.to.x - it.x) * k;
        it.z += (it.to.z - it.z) * k;
        shadows = true;
      }
      let s = age < 0 ? 0.001 : spring(clamp(age / 0.95));
      if (it.grew != null && this.time - it.grew < 1.1) s *= 0.72 + 0.28 * spring(clamp((this.time - it.grew) / 1.05));
      if (it.leaving) {
        s *= 1 - clamp((this.time - it.leaving) / 0.35);
        if (s <= 0.01) {
          this.holder.remove(it.group);
          this.items.delete(id);
          shadows = true;
          continue;
        }
      }
      if (Math.abs(s - (it.s || 0)) > 0.0005) {
        shadows = true;
        it.s = s;
        const own = it.grown || 1;
        it.group.scale.set(own * (s * (2 - s) * 0.5 + s * 0.5), Math.max(0.001, own * s), own * (s * (2 - s) * 0.5 + s * 0.5));
      }
      it.group.position.set(it.x, height(it.x, it.z) - 0.015, it.z);
    }
    for (const g of this.props.values()) {
      const s = spring(clamp((this.time - g.born) / 0.8));
      if (g.s !== s) {
        g.s = s;
        g.scale.setScalar(Math.max(0.001, s));
        shadows = true;
      }
    }
    if (this.hand) {
      const w = this.drag.world,
        k = this.still ? 1 : 1 - Math.exp(-dt * 16),
        p = this.hand.position,
        dx = w.x - p.x;
      p.x += dx * k;
      p.z += (w.z - p.z) * k;
      p.y = height(p.x, p.z) + 0.24 + Math.sin(this.time * 3) * 0.025;
      this.hand.rotation.z = lerp(this.hand.rotation.z, clamp(-dx * 0.5, -0.22, 0.22), k);
      shadows = true;
      moving = true;
    }
    if (this.soil.step(this.still ? 9 : dt)) moving = true;
    for (const a of Object.values(this.air)) a.step(dt, this.still);
    this.critters.step(this.time, dt, this.still);
    if (this.reel) this.filmStep(dt);
    else if (this.insetGo) {
      this.moveInset(dt);
      moving = true;
    }
    const turned = this.view.update(dt, this.still);
    U.uHazeFrom.value = Math.max(15, this.view.now.dist + 4);
    if (turned) moving = true;
    this.fadeCrown(dt);
    if (moving || shadows) this.active = this.time + 0.35;
    if (shadows) this.renderer.shadowMap.needsUpdate = true;
    if (turned || this.marksDirty) {
      this.sync();
      this.marksDirty = false;
    }
    if (this.earth && (this.below || this.view.depth > 0)) {
      if (this.view.depth !== this.view.depthGoal) moving = true;
      if (this.view.depth > 0.6) this.sprout = Math.min(1, this.sprout + (this.still ? 1 : dt * 0.4));
      this.earth.grow(this.sprout);
      if (!this.still) this.earth.move(this.time);
      if (this.veil) this.veil(this.still ? 0 : clamp(1.35 - Math.abs(this.view.depth - 0.5) * 4.5));
    }
    if (this.still && !moving && !shadows) return false;
    this.wanted = false;
    if (draw) {
      this.renderer.render(this.under ? this.earth.scene : this.scene, this.view.camera);
      if (this.reel && this.reel.w) {
        const c = this.reel.canvas;
        c.getContext("2d").drawImage(this.canvas, 0, 0, c.width, c.height);
      }
    }
    return true;
  }
  // the cherry steps back when it stands between the player and the plot
  fadeCrown(dt) {
    const c = this.view.camera.position,
      v = this.view,
      behind = c.z < TREE.z + 1.5 && !v.path,
      close = Math.hypot(c.x - TREE.x, c.z - TREE.z) < 3 && c.y > 1.8,
      goal = behind || close ? 1 : 0;
    const n = this.still ? goal : near(U.uTreeFade.value, goal, dt * 2.5);
    if (n !== U.uTreeFade.value) {
      U.uTreeFade.value = n;
      this.wanted = true;
    }
  }

  // ---- a picture of a garden, for the album and the certificate ----
  snapshot({ model = null, width = 1200, height: tall = 800, hour = null, az = 0, pitch = null, near: close = 1 } = {}) {
    if (!this.ready) return null;
    const keep = {
      model: this.model,
      look: { ...this.look },
      hour: this.hour,
      season: this.season,
      was: this.seasonWas,
      mix: this.seasonMix,
      still: this.still,
      now: { ...this.view.now },
      goal: { ...this.view.goal },
      home: { ...this.view.home },
      blend: this.view.blend,
      path: this.view.path,
      w: this.width,
      h: this.height,
      goalHour: this.hourGoal,
      lookGoal: this.lookGoal,
      soil: this.soil.now.slice(),
      tilt: { ...this.view.tilt },
      scale: this.scale,
      depth: this.view.depth,
      depthGoal: this.view.depthGoal,
      below: this.below,
      born: new Map([...this.threads.born]),
    };
    const picture = document.createElement("canvas");
    picture.width = width;
    picture.height = tall;
    try {
      this.still = true;
      this.scale = 1;
      this.below = false;
      this.view.depth = this.view.depthGoal = 0;
      const ground = this.model.placed;
      if (model || hour != null)
        this.update({ selected: null, cursor: null, ...(model || {}), ...(hour != null ? { hour } : {}) }, { settle: true });
      this.view.path = null;
      this.view.blend = 0;
      this.view.tilt = { x: 0, y: 0 };
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(width, tall, false);
      this.width = width;
      this.height = tall;
      this.view.fit(width, tall);
      const v = { ...this.view.home, az, pitch: pitch == null ? this.view.home.pitch : pitch };
      v.dist *= close;
      const camera = this.view.camera;
      this.view.place(camera, v);
      camera.updateMatrixWorld();
      for (const it of this.items.values()) {
        it.group.position.set(it.to.x, height(it.to.x, it.to.z) - 0.015, it.to.z);
        it.group.scale.setScalar(it.grown || 1);
        it.s = -1;
      }
      this.threads.mesh.visible = false;
      this.rings.mesh.visible = false;
      const fade = U.uTreeFade.value;
      U.uTreeFade.value = 0;
      this.renderer.shadowMap.needsUpdate = true;
      this.renderer.render(this.scene, camera);
      U.uTreeFade.value = fade;
      picture.getContext("2d").drawImage(this.canvas, 0, 0, width, tall);
      void ground;
    } finally {
      this.still = keep.still;
      this.scale = keep.scale;
      this.model = keep.model;
      const s = this.still;
      this.still = true;
      this.season = keep.season;
      this.update({}, { settle: true });
      this.still = s;
      this.look = keep.look;
      this.lookGoal = keep.lookGoal;
      this.hour = keep.hour;
      this.hourGoal = keep.goalHour;
      this.seasonWas = keep.was;
      this.seasonMix = keep.mix;
      this.soil.now.set(keep.soil);
      this.soil.write();
      this.soil.moving = true;
      this.threads.born = keep.born;
      this.threads.key = "";
      this.threads.set(this.model.showLinks === false ? [] : this.pairs, this.time, false);
      this.resize(keep.w, keep.h);
      Object.assign(this.view, {
        now: keep.now,
        goal: keep.goal,
        home: keep.home,
        blend: keep.blend,
        path: keep.path,
        tilt: keep.tilt,
        depth: keep.depth,
        depthGoal: keep.depthGoal,
        last: "",
      });
      this.below = keep.below;
      this.weather();
      this.applyLight();
      this.lamps();
      this.marksDirty = true;
      this.step(0.0001);
    }
    return picture;
  }
  destroy() {
    this.gone = true;
    this.stop();
    this.canvas.removeEventListener("webglcontextlost", this.lost);
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
    if (this.earth) this.earth.dispose();
    this.renderer.dispose();
  }
}
