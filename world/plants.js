// Trees, hedges and the meadow around the plot.
import { InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3, Euler, Color, DynamicDrawUsage } from "three";
import { CELL } from "./atlas.js";
import { Kit, LIFE } from "./kit.js";
import { GATE, LAND, TREE, clamp, fbm, height, lerp, noise, random, smooth, toWorld } from "./core.js";

// A grown tree: a trunk that divides, and leaves in clouds at the ends of its branches.
export function tree(
  k,
  {
    tall = 3.6,
    spread = 1.7,
    trunk = 0.17,
    clouds = 7,
    leaves = 60,
    size = 0.62,
    color = ["#5f8a38", "#789f42", "#4d7630"],
    cell = CELL.broad,
    bark = "#6b5138",
    blossom = 0,
    fruit = null,
    life = LIFE.leaf,
    lean = 0.12,
    detail = 1,
  },
) {
  const fork = tall * 0.36,
    top = [lean * 0.7, fork, 0];
  k.tube([[0, -0.15, 0], [lean * 0.15, fork * 0.35, 0.02], [lean * 0.6, fork * 0.72, -0.02], top], trunk * 1.25, trunk * 0.86, {
    color: bark,
    sides: 10,
    wobble: 0.08,
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.28 + 0.3;
    k.pole(
      [Math.cos(a) * trunk * 2.4, -0.06, Math.sin(a) * trunk * 2.4],
      [Math.cos(a) * trunk * 0.6, 0.34, Math.sin(a) * trunk * 0.6],
      trunk * 0.24,
      trunk * 0.5,
      { color: bark, sides: 6, caps: false },
    );
  }
  const ends = [];
  for (let i = 0; i < clouds; i++) {
    const a = i * 2.399 + 0.4,
      high = i / Math.max(1, clouds - 1),
      r = spread * (0.78 - high * 0.55),
      x = lean + Math.cos(a) * r,
      z = Math.sin(a) * r * 0.92,
      y = lerp(tall * 0.56, tall * 0.86, high) + k.between(-0.1, 0.1);
    ends.push([x, y, z]);
    const mid = [lerp(top[0], x, 0.45) + k.between(-0.12, 0.12), lerp(fork, y, 0.58), lerp(0, z, 0.45) + k.between(-0.12, 0.12)];
    k.tube([top, mid, [x, y, z]], trunk * 0.6, trunk * 0.16, { color: bark, sides: 7 });
    for (let j = 0; j < 4; j++) {
      const b = a + k.between(-1.3, 1.3),
        l = spread * k.between(0.28, 0.5),
        e = [x + Math.cos(b) * l, y + k.between(0.05, 0.42) * spread, z + Math.sin(b) * l],
        m = [lerp(mid[0], x, 0.6), lerp(mid[1], y, 0.6), lerp(mid[2], z, 0.6)];
      k.pole(j % 2 ? m : [x, y, z], e, trunk * 0.15, 0.008, { color: bark, sides: 4, caps: false });
      for (let q = 0; q < 2; q++)
        k.pole(
          [lerp(x, e[0], 0.5), lerp(y, e[1], 0.5), lerp(z, e[2], 0.5)],
          [
            e[0] + k.between(-0.3, 0.3) * spread * 0.6,
            e[1] + k.between(-0.1, 0.25) * spread * 0.6,
            e[2] + k.between(-0.3, 0.3) * spread * 0.6,
          ],
          0.009,
          0.004,
          { color: bark, sides: 3, caps: false },
        );
    }
  }
  const mid = [lean, tall * 0.62, 0];
  ends.forEach(([x, y, z], i) => {
    const r = spread * (0.52 - 0.06 * (i % 3));
    k.crown(x, y + r * 0.15, z, r, Math.round(leaves * detail), size, { colors: color, cell, life: [life, 0.7, null, 0], center: mid });
    if (blossom)
      k.crown(x, y + r * 0.15, z, r * 1.06, Math.round(blossom * detail), size * 0.86, {
        colors: ["#fff4f7", "#fbdbe5", "#ffffff"],
        cell: CELL.blossom,
        life: [LIFE.blossom, 0.7, null, 0],
        center: mid,
        shell: 0.75,
      });
    if (fruit)
      for (let f = 0; f < fruit.count; f++) {
        const a = k.rnd() * 6.3,
          h = k.between(-0.85, 0.5),
          s = Math.sqrt(1 - h * h) * r;
        const px = x + Math.cos(a) * s,
          py = y + h * r,
          pz = z + Math.sin(a) * s;
        for (let g = 0; g < fruit.pair; g++)
          k.lump(fruit.r, fruit.r, fruit.r, {
            x: px + g * fruit.r * 1.9,
            y: py - 0.07,
            z: pz,
            color: k.pick(fruit.colors),
            cell: CELL.plain,
            rows: 4,
            sides: 6,
            rough: 0.04,
            life: [fruit.life, 0.7, 0.4 + k.rnd() * 0.58, 0],
          });
      }
  });
}

export function cherryTree(detail) {
  const k = new Kit(49);
  tree(k, {
    tall: 4.5,
    spread: 2.05,
    trunk: 0.23,
    clouds: 9,
    leaves: 78,
    size: 0.64,
    color: ["#547f33", "#6f9a3c", "#47702c", "#86a848"],
    blossom: 66,
    fruit: { count: 11, pair: 2, r: 0.045, colors: ["#a3142a", "#c4243a", "#7d0f22"], life: LIFE.summer },
    lean: 0.18,
    detail,
  });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.28;
    k.tuft(Math.cos(a) * k.between(0.45, 0.8), 0, Math.sin(a) * k.between(0.45, 0.8), 0.36, 0.3, {
      cell: i % 3 ? CELL.grass : CELL.herb,
      color: k.pick(["#7f9c48", "#6f9440"]),
    });
  }
  return k.geometry();
}
export function appleTree(detail) {
  const k = new Kit(76);
  tree(k, {
    tall: 2.35,
    spread: 0.98,
    trunk: 0.1,
    clouds: 7,
    leaves: 40,
    size: 0.4,
    color: ["#6f9a42", "#84ad4c", "#5a8436"],
    blossom: 26,
    fruit: { count: 7, pair: 1, r: 0.058, colors: ["#c8392b", "#d95a34", "#c4b23a"], life: LIFE.autumn },
    bark: "#74583c",
    detail,
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.28;
    k.tuft(Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32, 0.3, 0.26, { cell: CELL.grass, color: "#7f9c48" });
  }
  return k.geometry();
}

// Everything that grows around the plot and never moves: hedges, trees at the sides,
// the fence and the gate towards Menet. One shape.
export function surroundings(detail) {
  const k = new Kit(1907),
    rnd = random(5);
  const bush = (x, z, r, colors, extra) => {
    const y = height(x, z);
    k.crown(x, y + r * 0.55, z, r, Math.round(46 * detail * Math.min(1.5, r * 1.1)), 0.5 + r * 0.16, {
      colors,
      cell: k.pick([CELL.small, CELL.small, CELL.broad]),
      flat: 0.8,
      life: [LIFE.leaf, 0.45, null, 0],
      floor: -0.5,
    });
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + rnd(),
        l = r * (0.6 + rnd() * 0.45);
      k.pole(
        [x + Math.cos(a) * 0.06, y - 0.05, z + Math.sin(a) * 0.06],
        [x + Math.cos(a) * l * 0.72, y + r * (0.55 + rnd() * 0.75), z + Math.sin(a) * l * 0.72],
        0.018 * (0.6 + r),
        0.004,
        { color: "#5d4a37", sides: 4, caps: false },
      );
    }
    if (extra)
      for (let i = 0; i < 16 * detail; i++) {
        const a = rnd() * 6.3,
          h = rnd();
        k.card(
          x + Math.cos(a) * r * Math.sqrt(1 - h * h * 0.8),
          y + r * 0.55 + h * r * 0.85,
          z + Math.sin(a) * r * Math.sqrt(1 - h * h * 0.8),
          0.3,
          0.3,
          {
            yaw: a,
            pitch: -0.5,
            roll: rnd() * 6,
            cell: CELL.blossom,
            color: extra,
            life: [LIFE.summer, 0.45, null, 0],
            n: [Math.cos(a), 0.8, Math.sin(a)],
          },
        );
      }
  };
  const green = ["#5b7f38", "#6d9440", "#4a6d30", "#7f9d4a"],
    deep = ["#3f6130", "#4d7238", "#5a7c3a"];
  for (const s of [-1, 1])
    for (let i = 0; i < 15; i++) {
      const z = -7.6 + i * 1.12 + rnd() * 0.5,
        x = s * (8.7 + rnd() * 0.9 + (i % 3) * 0.35);
      bush(x, z, 0.62 + rnd() * 0.5, rnd() < 0.5 ? green : deep, rnd() < 0.36 ? k.pick(["#ffffff", "#ffd9e4", "#f7eec0"]) : null);
      if (i % 2) bush(x + s * (1.5 + rnd()), z + 0.4, 1 + rnd() * 0.6, deep);
    }
  for (let i = 0; i < 13; i++) {
    const x = -8.4 + i * 1.4 + rnd() * 0.7;
    if (Math.abs(x - GATE.x) < 1.3) continue;
    bush(
      x,
      -8.6 - rnd() * 1.5,
      0.42 + rnd() * 0.42,
      rnd() < 0.6 ? green : deep,
      rnd() < 0.4 ? k.pick(["#ffffff", "#f7eec0", "#d9b3e0"]) : null,
    );
  }
  // trees that hold the picture at both sides, and a few behind the fence
  const near = [
    [-11.2, -5.2, 5.6, 2.3],
    [11.4, -4.2, 6.1, 2.5],
    [-12.6, 1.2, 5.2, 2.2],
    [12.8, 2.8, 5.4, 2.3],
    [9.6, -9.6, 4.6, 1.8],
    [-9.4, -10.6, 4.2, 1.7],
    [-15, -9, 6.2, 2.5],
    [15.6, -9.5, 6.4, 2.6],
  ];
  near.forEach(([x, z, tall, spread], i) =>
    k.at({ x, y: height(x, z), z, ry: i * 1.9 }, () =>
      tree(k, {
        tall,
        spread,
        trunk: 0.2,
        clouds: 7,
        leaves: 52,
        size: 0.86,
        color: i % 3 ? green : ["#7d9a45", "#94ab50", "#68883a"],
        bark: "#5d4a37",
        detail: detail * (i < 4 ? 1 : 0.7),
      }),
    ),
  );
  // the fence of split posts, open where the gate stands
  const posts = [];
  for (let x = -7.9; x <= 7.95; x += 1.13) posts.push([x + (rnd() - 0.5) * 0.12, -6.35 + Math.sin(x * 0.7) * 0.12]);
  posts.forEach(([x, z], i) => {
    if (Math.abs(x - GATE.x) < 0.75) return;
    const y = height(x, z),
      t = 0.82 + rnd() * 0.16;
    k.pole([x, y - 0.1, z], [x + (rnd() - 0.5) * 0.06, y + t, z], 0.052, 0.042, { color: "#7d6549", sides: 6 });
    const next = posts[i + 1];
    if (next && !(Math.abs(next[0] - GATE.x) < 0.75))
      for (const h of [0.34, 0.64])
        k.pole([x, y + h, z + 0.05], [next[0], height(...next) + h + (rnd() - 0.5) * 0.06, next[1] + 0.05], 0.03, 0.026, {
          color: k.pick(["#8a7050", "#9a7f5a"]),
          sides: 5,
        });
    if (i % 2) k.tuft(x + 0.2, y, z + 0.12, 0.5, 0.5, { cell: k.pick([CELL.grass, CELL.herb, CELL.daisy]), color: "#7f9c48", cards: 2 });
    if (i % 3 === 1)
      for (let j = 0; j < 7; j++)
        k.card(x + rnd() * 0.7, y + 0.3 + rnd() * 0.5, z + 0.08, 0.3, 0.3, { yaw: rnd(), cell: CELL.vine, color: k.pick(green) });
  });
  // the gate towards the village
  k.at({ x: GATE.x, y: height(GATE.x, GATE.z), z: GATE.z }, () => {
    const r = 0.72,
      arc = (z) => [
        [-r, 0, z],
        [-r, 0.9, z],
        [-r, 1.5, z],
        ...Array.from({ length: 7 }, (_, i) => {
          const a = Math.PI - ((i + 1) * Math.PI) / 8;
          return [Math.cos(a) * r, 1.5 + Math.sin(a) * r, z];
        }),
        [r, 1.5, z],
        [r, 0.9, z],
        [r, 0, z],
      ];
    k.tube(arc(-0.08), 0.06, 0.055, { color: "#8a6a40" });
    k.tube(arc(0.08), 0.05, 0.045, { color: "#9a7a4c" });
    const c = arc(0);
    for (let i = 0; i < 74; i++) {
      const t = (i / 74) * (c.length - 1),
        a = Math.floor(t),
        f = t - a,
        p = c[a],
        q = c[a + 1] || p;
      k.card(lerp(p[0], q[0], f) + k.between(-0.08, 0.08), lerp(p[1], q[1], f) + k.between(-0.05, 0.1), k.between(-0.2, 0.22), 0.32, 0.32, {
        yaw: k.rnd() * 6,
        pitch: k.between(-0.6, 0.6),
        roll: k.rnd() * 6,
        cell: i % 5 ? CELL.vine : CELL.blossom,
        color: i % 5 ? k.pick(green) : "#fff2f4",
        life: [i % 5 ? LIFE.leaf : LIFE.summer, 0.35, null, 0],
        n: [lerp(p[0], q[0], f), 0.5, 0.6],
      });
    }
    k.box(0.62, 0.2, 0.035, { y: 1.98, z: 0.13, color: "#b98f58" });
    // two leaves of the gate, one ajar
    for (const s of [-1, 1])
      k.at({ x: s * (r - 0.05), z: 0, ry: s < 0 ? 0.95 : 0.06 }, () => {
        for (let i = 0; i < 5; i++)
          k.box(0.085, 0.72 + Math.sin(((i + 0.5) / 5) * 3.14) * 0.14, 0.03, {
            x: -s * (0.07 + i * 0.125),
            y: 0.46,
            color: "#a58258",
            ao: 0.3,
          });
        for (const y of [0.28, 0.66]) k.box(0.64, 0.06, 0.035, { x: -s * 0.33, y, z: -0.03, color: "#8a6a44" });
      });
  });
  return k.geometry();
}

// ---- the meadow: thousands of tufts that stand only where the soil lets them ----
const MEADOW = {
  key: "meadow",
  pars: `uniform sampler2D uSoil; uniform vec2 uLand; uniform float uDry, uSnow; attribute vec4 aSpot; varying float vThick;`,
  main: `
    vec2 land = aSpot.xy / (uLand * 2.) + .5;
    vec4 soil = texture2D(uSoil, land);
    float grows = smoothstep(aSpot.z * .85, aSpot.z * .85 + .22, soil.r) * (1. - soil.b * .94);
    vThick = soil.r; transformed *= grows * mix(1., step(.965, aSpot.w) * .8, smoothstep(aSpot.w * .5, aSpot.w * .5 + .4, uSnow));`,
  tint: `
    if (vLife.x < .5) { float light = dot(diffuseColor.rgb, vec3(.35, .5, .15)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(1.5, 1.12, .55), vec3(2.6, 2.1, 1.35), uSnow) * light, clamp(uDry * .55 + uSnow, 0., .97)); }`,
};
export const meadowInstanced = MEADOW;

// crumbs and stones lie where nothing grows yet
export const rubble = {
  key: "rubble",
  pars: `uniform sampler2D uSoil; uniform vec2 uLand; attribute vec4 aSpot;`,
  main: `
    vec4 soil = texture2D(uSoil, aSpot.xy / (uLand * 2.) + .5);
    transformed *= 1. - smoothstep(aSpot.z * .4, aSpot.z * .4 + .3, soil.r + soil.g);`,
};

export function meadow(material, shadow, { count, cell, colors, w, h, seed, life, cards = 2, needs = [0, 1], avoid = 0, stones = false }) {
  const k = new Kit(seed);
  k.tuft(0, 0, 0, w, h, { cards, turn: 0.4, cell, color: "#ffffff", vary: 0, tilt: 0.2, life, dark: 0.35, n: [0, 1, 0.1] });
  if (stones) {
    k.p.length = k.n.length = k.c.length = k.t.length = k.l.length = k.i.length = 0;
    k.lump(w, h, w * 0.8, { color: "#ffffff", cell: CELL.stone, rows: 3, sides: 5, rough: 0.3, vary: 0, life: [0, 0, 0, 0] });
  }
  const geometry = k.geometry(),
    rnd = random(seed),
    mesh = new InstancedMesh(geometry, material, count),
    m = new Matrix4(),
    q = new Quaternion(),
    e = new Euler(),
    c = new Color(),
    spots = new Float32Array(count * 4);
  let i = 0,
    guard = 0;
  while (i < count && guard++ < count * 12) {
    const x = (rnd() * 2 - 1) * (LAND.x - 0.6),
      z = -9.6 + rnd() * (LAND.z + 9.4);
    if (Math.hypot(x - TREE.x, z - TREE.z) < 0.3) continue;
    const thick = fbm(x * 0.8 + seed, z * 0.8, 2);
    if (thick < avoid) continue;
    const s = 0.65 + rnd() * 0.75;
    e.set((rnd() - 0.5) * 0.2, rnd() * 6.3, (rnd() - 0.5) * 0.2);
    q.setFromEuler(e);
    m.compose(new Vector3(x, height(x, z) - 0.02, z), q, new Vector3(s, s * (0.75 + rnd() * 0.5), s));
    mesh.setMatrixAt(i, m);
    c.set(colors[Math.floor(rnd() * colors.length)]).multiplyScalar(0.82 + rnd() * 0.36);
    mesh.setColorAt(i, c);
    spots.set([x, z, needs[0] + rnd() * (needs[1] - needs[0]), rnd()], i * 4);
    i++;
  }
  mesh.count = i;
  geometry.setAttribute("aSpot", new InstancedBufferAttribute(spots, 4));
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.customDepthMaterial = shadow;
  return mesh;
}
