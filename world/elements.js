// What the player builds, modelled after the game's own paintings of each element.
// Every maker returns { solid, glass?, water?: [{x, y, z, r}], fire?, steam?, top, wide }:
// one shape in the garden's common material, and what needs a material of its own.
import { CELL } from "./atlas.js";
import { Kit, LIFE } from "./kit.js";
import { seedOf } from "./core.js";

const WOOD = "#8f6b43",
  OLD = "#75593a",
  PALE = "#b08a58",
  STONE = "#a39985",
  EARTH = "#4a3222",
  STRAW = "#c9a35a",
  GREEN = "#4f7a3a";
const HERBS = ["#6f9440", "#86a657", "#5d7f45", "#94a878", "#7a9a3c"];
const PETALS = ["#f6f0e2", "#f2b63c", "#e8743b", "#d6487a", "#a86bc4", "#7d86d8", "#f4d35e"];

const flowers = (k, x, y, z, w, h, color, cell = CELL.daisy) =>
  k.tuft(x, y, z, w, h, { cards: 2, cell, color, vary: 0.08, life: [LIFE.leaf, 0.8, k.rnd(), 1], dark: 0.3 });
const herbs = (k, x, y, z, w, h, color = k.pick(HERBS), cell = CELL.herb) => k.tuft(x, y, z, w, h, { cards: 3, cell, color });

const makers = {
  compost(k) {
    const w = 1.08,
      d = 0.92,
      h = 0.74;
    for (const [x, z, t] of [
      [-1, -1, 0.95],
      [1, -1, 0.95],
      [-1, 1, 0.8],
      [1, 1, 0.8],
    ]) {
      k.box(0.11, t, 0.11, { x: (x * w) / 2, y: t / 2, z: (z * d) / 2, color: OLD, ao: 0.4 });
      k.box(0.14, 0.05, 0.14, { x: (x * w) / 2, y: t + 0.02, z: (z * d) / 2, color: PALE });
    }
    for (let i = 0; i < 4; i++) {
      const y = 0.11 + i * 0.18;
      k.box(w, 0.145, 0.035, { y, z: -d / 2, color: WOOD, rz: k.between(-0.012, 0.012), ao: 0.3 });
      for (const s of [-1, 1]) k.box(0.035, 0.145, d, { x: (s * w) / 2, y, color: WOOD, rx: k.between(-0.012, 0.012), ao: 0.3 });
      if (i < 3) k.box(w, 0.145, 0.035, { y, z: d / 2, color: PALE, rz: k.between(-0.02, 0.02), ao: 0.3 });
    }
    k.lump(w * 0.52, h * 0.52, d * 0.5, { y: 0.3, color: "#3b2517", cell: CELL.stone, rough: 0.2, rows: 7, sides: 14, half: true });
    for (let i = 0; i < 26; i++) {
      const a = k.rnd() * 6.3,
        r = Math.sqrt(k.rnd()) * 0.42;
      k.card(Math.cos(a) * r * 1.05, 0.7 - r * r * 1.1, Math.sin(a) * r * 0.9, 0.24, 0.24, {
        pitch: -1.35 + k.between(-0.3, 0.3),
        yaw: k.rnd() * 6,
        cell: k.pick([CELL.straw, CELL.broad, CELL.straw]),
        color: k.pick(["#a8672c", "#c98f3a", "#7a8f3c", "#8a5a2c", "#d6b06a"]),
        n: [0, 1, 0],
        life: [0, 0.01, 0, 0],
      });
    }
    for (const [x, z] of [
      [-0.6, 0.5],
      [0.62, 0.42],
      [0.56, -0.5],
    ])
      k.tuft(x, 0, z, 0.34, 0.26, { cell: CELL.grass, color: "#7f9c48" });
    return { steam: { x: 0, y: 0.75, z: 0, soft: true }, top: 0.95, wide: 1.25 };
  },
  hugel(k) {
    const w = 1.45,
      d = 0.86;
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 9 - row; i++) {
        const x = -w / 2 + 0.1 + ((i + row * 0.5) * (w - 0.2)) / 8;
        k.pole(
          [x, 0.08 + row * 0.13, d / 2 - 0.06 + k.between(-0.03, 0.03)],
          [x + k.between(-0.02, 0.02), 0.08 + row * 0.13, -d / 2 + 0.06],
          0.07,
          0.065,
          { color: k.pick([OLD, "#6a4e35", "#866546"]), sides: 8 },
        );
      }
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++)
        k.pole(
          [s * (w / 2 + 0.02), 0, -d / 2 + 0.08 + (i * (d - 0.16)) / 3],
          [s * (w / 2 + 0.02), 0.56, -d / 2 + 0.08 + (i * (d - 0.16)) / 3],
          0.03,
          0.026,
          { color: PALE },
        );
    for (const s of [-1, 1])
      for (let i = 0; i < 5; i++) k.box(0.035, 0.07, d, { x: s * (w / 2 - 0.01 + (i % 2) * 0.045), y: 0.08 + i * 0.09, color: "#9a7a4c" });
    k.lump(w * 0.52, 0.42, d * 0.54, { y: 0.32, color: "#432b1b", cell: CELL.stone, rough: 0.1, rows: 7, sides: 18, half: true });
    for (let i = 0; i < 20; i++) {
      const x = k.between(-0.62, 0.62),
        z = k.between(-0.32, 0.34),
        y = 0.32 + 0.39 * Math.sqrt(Math.max(0.05, 1 - (x / 0.76) ** 2 - (z / 0.48) ** 2));
      if (i < 7)
        k.card(x, y + 0.01, z, 0.34, 0.34, {
          pitch: -1.4,
          yaw: k.rnd() * 6,
          cell: CELL.straw,
          color: STRAW,
          n: [0, 1, 0],
          life: [0, 0.01, 0, 0],
        });
      else rosette(k, x, y - 0.02, z, k.between(0.13, 0.19), k.pick(["#8fb04a", "#6f9a4a", "#a3bd5c", "#7d9f66"]), CELL.lettuce, 7);
    }
    for (let i = 0; i < 4; i++) k.tuft(-0.55 + i * 0.37, 0.56, -0.12, 0.3, 0.42, { cell: CELL.herb, color: k.pick(HERBS) });
    return { top: 1, wide: 1.6 };
  },
  rain(k) {
    const profile = [
      [0.29, 0.06],
      [0.34, 0.16],
      [0.385, 0.34],
      [0.4, 0.5],
      [0.385, 0.66],
      [0.34, 0.84],
      [0.31, 0.94],
    ];
    for (const [x, z] of [
      [-0.22, 0.2],
      [0.22, 0.2],
      [0, -0.28],
    ])
      k.lump(0.12, 0.07, 0.12, { x, y: 0.03, z, color: STONE });
    k.turned(profile, { color: "#97683a", cell: CELL.wood, sides: 22, staves: 1 });
    k.turned(
      [
        [0.31, 0.94],
        [0.265, 0.94],
        [0.26, 0.84],
      ],
      { color: "#6d4c2c", cell: CELL.wood, sides: 22 },
    );
    for (const [h, r] of [
      [0.19, 0.357],
      [0.36, 0.396],
      [0.66, 0.394],
      [0.82, 0.355],
    ])
      k.turned(
        [
          [r, h - 0.022],
          [r + 0.012, h - 0.02],
          [r + 0.012, h + 0.02],
          [r, h + 0.022],
        ],
        { color: "#4e5454", cell: CELL.plain, sides: 22 },
      );
    k.box(0.08, 1.5, 0.08, { x: 0.02, y: 0.75, z: -0.5, color: OLD });
    k.tube(
      [
        [0.02, 1.52, -0.5],
        [0.02, 1.44, -0.4],
        [0.02, 1.32, -0.24],
        [0.02, 1.14, -0.13],
      ],
      0.05,
      0.05,
      { color: "#8b9496", cell: CELL.plain, sides: 10 },
    );
    k.box(0.62, 0.04, 0.3, { x: 0.02, y: 1.54, z: -0.55, rx: -0.35, color: "#70767c", cell: CELL.plain });
    k.pole([0, 0.27, 0.36], [0, 0.27, 0.5], 0.022, 0.022, { color: "#b28a3c", cell: CELL.plain });
    k.pole([0, 0.27, 0.48], [0, 0.2, 0.48], 0.02, 0.016, { color: "#b28a3c", cell: CELL.plain });
    k.box(0.09, 0.016, 0.02, { y: 0.32, z: 0.44, color: "#b28a3c", cell: CELL.plain });
    // the watering can beside it
    k.at({ x: 0.5, z: 0.32, ry: -0.5 }, () => {
      k.turned(
        [
          [0.115, 0],
          [0.12, 0.02],
          [0.105, 0.2],
          [0.1, 0.21],
          [0.08, 0.2],
        ],
        { color: "#7f9296", cell: CELL.plain, sides: 14 },
      );
      k.pole([0.1, 0.05, 0], [0.3, 0.25, 0], 0.024, 0.016, { color: "#7f9296", cell: CELL.plain });
      k.pole([0.29, 0.24, 0], [0.32, 0.27, 0], 0.02, 0.045, { color: "#8fa2a6", cell: CELL.plain });
      k.tube(
        [
          [-0.1, 0.06, 0],
          [-0.21, 0.13, 0],
          [-0.17, 0.26, 0],
          [0, 0.31, 0],
          [0.09, 0.2, 0],
        ],
        0.012,
        0.012,
        { color: "#6d8084", cell: CELL.plain, sides: 5 },
      );
    });
    for (let i = 0; i < 9; i++)
      k.card(0.3 + k.between(-0.08, 0.12), 0.2 + i * 0.13, -0.42 + k.between(-0.07, 0.07), 0.26, 0.26, {
        yaw: k.rnd() * 6,
        cell: CELL.vine,
        color: "#6f9440",
      });
    return { water: [{ x: 0, y: 0.885, z: 0, r: 0.27 }], drip: { x: 0.02, y: 1.12, z: -0.11, to: 0.885 }, top: 1.55, wide: 1.1 };
  },
  mulch(k) {
    k.lump(0.66, 0.24, 0.52, { y: 0, color: "#6d4726", cell: CELL.stone, rough: 0.16, rows: 6, sides: 16, half: true });
    for (let i = 0; i < 78; i++) {
      const a = i * 2.4,
        r = Math.sqrt(i / 78),
        x = Math.cos(a) * r * 0.68,
        z = Math.sin(a) * r * 0.54,
        y = 0.245 * Math.sqrt(Math.max(0, 1 - r * r)) + 0.02;
      k.card(x, y, z, k.between(0.2, 0.34), k.between(0.2, 0.34), {
        pitch: -1.3 + k.between(-0.45, 0.45),
        yaw: k.rnd() * 6.3,
        roll: k.rnd() * 6,
        cell: i % 5 ? CELL.straw : CELL.broad,
        color: k.pick(["#c08a3e", "#d8ab5a", "#a5662c", "#b8843c", "#8d5526", "#e0bd74"]),
        n: [x * 0.7, 1, z * 0.7],
        life: [0, 0.03, 0, 0],
      });
    }
    return { top: 0.36, wide: 1.35 };
  },
  bughotel(k) {
    const w = 0.84,
      h = 0.92,
      z = 0.14;
    for (const s of [-1, 1]) k.box(0.07, 1.16, 0.3, { x: (s * w) / 2, y: 0.6, color: OLD, ao: 0.4 });
    for (const y of [0.17, 0.46, 0.75, 1.02]) k.box(w, 0.035, 0.3, { y, color: WOOD });
    k.box(w, 0.88, 0.02, { y: 0.6, z: -0.13, color: "#4b3523" });
    k.box(0.03, 0.27, 0.27, { x: -0.06, y: 0.61, color: WOOD });
    k.box(0.03, 0.26, 0.27, { x: 0.12, y: 0.32, color: WOOD });
    for (const s of [-1, 1]) k.box(0.62, 0.045, 0.42, { x: s * 0.255, y: 1.2, rz: -s * 0.52, color: "#8a5638" });
    k.lump(0.06, 0.06, 0.2, { y: 1.34, color: "#6c7f3a", cell: CELL.plain });
    // hollow canes, drilled logs, cones and bricks
    const ends = (x0, x1, y0, y1, r, colors, hole) => {
      for (let y = y0 + r; y <= y1 - r * 0.6; y += r * 1.8)
        for (let x = x0 + r + (Math.round((y - y0) / r) % 2 ? r : 0); x <= x1 - r * 0.6; x += r * 2) {
          k.pole([x, y, -0.08], [x, y, z + k.between(-0.03, 0.02)], r * 0.95, r * 0.95, { color: k.pick(colors), sides: 7 });
          if (hole)
            k.pole([x, y, z - 0.02], [x, y, z + 0.023], r * 0.45, r * 0.45, { color: "#23170f", cell: CELL.plain, sides: 6, vary: 0 });
        }
    };
    ends(-0.38, -0.08, 0.48, 0.73, 0.03, ["#cfae6b", "#bd9a58", "#d9bf82"], true);
    ends(-0.03, 0.38, 0.48, 0.73, 0.064, ["#a8794a", "#8d6540", "#b98a58"], true);
    ends(-0.38, 0.1, 0.19, 0.44, 0.045, ["#c0a163", "#a98a4e"], true);
    ends(-0.38, 0.38, 0.77, 1.0, 0.036, ["#d6bb7c", "#bfa060", "#a98749"], true);
    for (let i = 0; i < 7; i++)
      k.lump(0.055, 0.065, 0.055, {
        x: 0.18 + (i % 3) * 0.085,
        y: 0.245 + Math.floor(i / 3) * 0.085,
        z: 0.08,
        color: "#7c5232",
        rough: 0.35,
      });
    for (const [x, zz] of [
      [-0.5, 0.18],
      [0.48, 0.22],
      [0.3, 0.3],
      [-0.3, 0.3],
    ])
      flowers(k, x, 0, zz, 0.3, 0.32, k.pick(PETALS));
    return { top: 1.4, wide: 1.1 };
  },
  arch(k) {
    const r = 0.6,
      side = 0.98;
    const curve = (z) => [
      [-r, 0, z],
      [-r, 0.5, z],
      [-r, side, z],
      ...Array.from({ length: 9 }, (_, i) => {
        const a = Math.PI - ((i + 1) * Math.PI) / 10;
        return [Math.cos(a) * r, side + Math.sin(a) * r * 0.98, z];
      }),
      [r, side, z],
      [r, 0.5, z],
      [r, 0, z],
    ];
    for (const z of [-0.25, 0.25]) k.tube(curve(z), 0.042, 0.036, { color: "#8a6a40", sides: 7 });
    const c = curve(0);
    for (let i = 1; i < c.length - 1; i++)
      k.pole([c[i][0], c[i][1], -0.27], [c[i][0], c[i][1], 0.27], 0.02, 0.02, { color: PALE, sides: 5 });
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        k.pole([s * r, 0.05 + i * 0.24, -0.25], [s * r, 0.29 + i * 0.24, 0.25], 0.012, 0.012, { color: PALE, sides: 4 });
        k.pole([s * r, 0.05 + i * 0.24, 0.25], [s * r, 0.29 + i * 0.24, -0.25], 0.012, 0.012, { color: PALE, sides: 4 });
      }
    for (let i = 0; i < 118; i++) {
      const t = (i / 118) * (c.length - 1),
        a = Math.floor(t),
        f = t - a,
        p = c[a],
        q = c[Math.min(c.length - 1, a + 1)],
        x = p[0] + (q[0] - p[0]) * f,
        y = p[1] + (q[1] - p[1]) * f;
      k.card(x + k.between(-0.1, 0.1), y + k.between(-0.06, 0.12), k.between(-0.32, 0.32), 0.3, 0.3, {
        yaw: k.rnd() * 6,
        pitch: k.between(-0.7, 0.7),
        roll: k.rnd() * 6,
        cell: CELL.vine,
        color: k.pick(["#6f9440", "#86a94c", "#5a7d38"]),
        n: [x, y - 0.8, k.between(-0.5, 0.7)],
      });
    }
    for (let i = 0; i < 26; i++) {
      const a = k.rnd() * Math.PI,
        hi = k.rnd() < 0.6,
        x = hi ? Math.cos(a) * (r + 0.1) : k.pick([-1, 1]) * (r + 0.09),
        y = hi ? side + Math.sin(a) * (r + 0.1) : k.between(0.2, 1),
        z = k.between(-0.3, 0.36);
      const tone = k.pick(["#fffaf0", "#fff2cf", "#f9dbe5"]);
      for (let q = 0; q < 2; q++)
        k.card(x, y, z, 0.2, 0.2, {
          yaw: k.rnd() * 6,
          pitch: k.between(-0.8, 0.2),
          roll: k.rnd() * 6,
          cell: CELL.blossom,
          color: tone,
          life: [LIFE.summer, 0.5, null, 0],
          n: [x, 0.5, 0.8],
        });
    }
    for (let i = 0; i < 12; i++) {
      const s = k.pick([-1, 1]),
        y = k.between(0.35, 1.1);
      k.pole([s * (r - 0.09), y, k.between(-0.2, 0.3)], [s * (r - 0.1), y - 0.17, k.between(-0.2, 0.3)], 0.014, 0.008, {
        color: "#8fb84e",
        cell: CELL.plain,
        sides: 5,
        life: [LIFE.summer, 0.4, k.rnd(), 0],
      });
    }
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) k.tuft(s * (r + 0.05), 0, -0.25 + i * 0.25, 0.4, 0.34, { cell: CELL.herb, color: k.pick(HERBS) });
    return { top: 1.75, wide: 1.5 };
  },
  herbspiral(k) {
    k.turned(
      [
        [0.72, 0],
        [0.7, 0.1],
        [0.5, 0.26],
        [0.28, 0.44],
        [0.12, 0.52],
        [0.001, 0.54],
      ],
      { color: EARTH, cell: CELL.stone, sides: 20 },
    );
    const turns = 2.15,
      steps = 50;
    for (let i = 0; i < steps; i++) {
      const t = i / steps,
        a = 0.9 + t * turns * Math.PI * 2,
        r = 0.72 - t * 0.55,
        y = 0.04 + t * 0.5;
      for (let low = 0; low < (t < 0.86 ? 2 : 1); low++)
        k.lump(0.082 * k.between(0.9, 1.3), 0.06 * k.between(0.9, 1.15), 0.066, {
          x: Math.cos(a) * r,
          y: y + low * 0.085 - 0.01,
          z: Math.sin(a) * r,
          ry: -a + Math.PI / 2,
          color: k.pick(["#a99f8a", "#958b78", "#bab09a", "#8a8374", "#a08d6e"]),
          rows: 4,
          sides: 7,
          rough: 0.2,
        });
      if (i % 2 === 0 && t < 0.95) {
        const rr = r - 0.125;
        if (rr > 0.02)
          herbs(
            k,
            Math.cos(a + 0.05) * rr,
            y + 0.04,
            Math.sin(a + 0.05) * rr,
            k.between(0.2, 0.3),
            k.between(0.2, 0.36),
            k.pick(HERBS),
            k.pick([CELL.herb, CELL.herb, CELL.feather, CELL.small]),
          );
      }
      if (i % 7 === 3)
        flowers(
          k,
          Math.cos(a) * (r - 0.13),
          y + 0.04,
          Math.sin(a) * (r - 0.13),
          0.22,
          0.32,
          k.pick(["#a98bd8", "#8d7fd0", "#d98bb8"]),
          CELL.spike,
        );
    }
    k.tuft(0.02, 0.52, 0, 0.32, 0.46, { cell: CELL.herb, color: "#6b8a5c" });
    return { top: 1, wide: 1.5 };
  },
  pollinator(k) {
    k.lump(0.86, 0.1, 0.46, { color: "#4a3020", cell: CELL.stone, half: true, rows: 4, sides: 16 });
    for (let i = 0; i < 62; i++) {
      const a = i * 2.4,
        r = Math.sqrt((i + 0.5) / 62),
        x = Math.cos(a) * r * 0.8,
        z = Math.sin(a) * r * 0.42,
        tall = k.between(0.36, 0.66) * (1.12 - r * 0.35) * (z < 0 ? 1.2 : 0.92);
      i % 4 === 0
        ? k.tuft(x, 0.03, z, 0.34, tall * 0.8, { cell: k.pick([CELL.herb, CELL.grass, CELL.feather]), color: k.pick(HERBS), cards: 2 })
        : flowers(k, x, 0.03, z, 0.34, tall, k.pick(PETALS), i % 3 ? CELL.daisy : CELL.spike);
    }
    return { top: 0.8, wide: 1.7 };
  },
  greenhouse(k) {
    const w = 1.42,
      d = 1.16,
      h = 0.98,
      roof = 0.55,
      color = "#4c7350",
      thin = 0.045,
      bar = (a, b, r = 0.026) => k.pole(a, b, r, r, { color, cell: CELL.plain, sides: 4, vary: 0.08 });
    k.box(w + 0.1, 0.16, d + 0.1, { y: 0.07, color: "#97836a", cell: CELL.stone });
    k.box(w - 0.06, 0.02, d - 0.06, { y: 0.16, color: EARTH, cell: CELL.stone });
    for (const x of [-w / 2, w / 2]) {
      for (const z of [-d / 2, d / 2]) bar([x, 0.1, z], [x, h, z], 0.034);
      bar([x, h, -d / 2], [x, h + roof, 0], 0.03);
      bar([x, h, d / 2], [x, h + roof, 0], 0.03);
      bar([x, h, -d / 2], [x, h, d / 2]);
      bar([x, 0.55, -d / 2], [x, 0.55, d / 2], 0.018);
      bar([x, 0.1, 0], [x, h + roof, 0], 0.02);
    }
    for (const z of [-d / 2, d / 2]) {
      bar([-w / 2, h, z], [w / 2, h, z], 0.032);
      bar([-w / 2, 0.55, z], [w / 2, 0.55, z], 0.018);
      for (let i = 1; i < 4; i++) {
        const x = -w / 2 + (w * i) / 4;
        bar([x, 0.1, z], [x, h, z], 0.02);
        bar([x, h, z], [x, h + roof, 0], 0.02);
      }
      bar([-w / 2, h + roof / 2, z / 2], [w / 2, h + roof / 2, z / 2], 0.016);
    }
    bar([-w / 2 - 0.03, h + roof, 0], [w / 2 + 0.03, h + roof, 0], 0.036);
    for (const s of [-1, 1]) k.lump(0.045, 0.06, 0.045, { x: s * (w / 2 + 0.03), y: h + roof + 0.05, color, cell: CELL.plain });
    for (const z of [-0.36, 0.34]) {
      k.box(w - 0.24, 0.035, 0.3, { y: 0.48, z, color: PALE });
      for (let i = 0; i < 6; i++) {
        const x = -0.52 + i * 0.208;
        k.turned(
          [
            [0.05, 0],
            [0.066, 0.1],
            [0.055, 0.1],
          ],
          { x, y: 0.5, z, color: "#b86a40", cell: CELL.plain, sides: 8 },
        );
        k.tuft(x, 0.58, z, 0.24, k.between(0.2, 0.42), {
          cell: k.pick([CELL.herb, CELL.small, CELL.feather, CELL.lettuce]),
          color: k.pick(["#86ad4c", "#6f9a44", "#9dbb5e"]),
          life: [LIFE.evergreen, 0.05, 0, 3],
        });
      }
    }
    for (let i = 0; i < 4; i++)
      k.tuft(-0.45 + i * 0.3, 0.17, k.between(-0.05, 0.05), 0.36, 0.7, {
        cell: CELL.vine,
        color: "#6f9a44",
        life: [LIFE.evergreen, 0.05, 0, 3],
      });
    for (let i = 0; i < 7; i++)
      k.lump(0.036, 0.036, 0.036, {
        x: k.between(-0.5, 0.5),
        y: k.between(0.4, 0.8),
        z: k.between(-0.06, 0.1),
        color: "#d6452c",
        cell: CELL.plain,
        life: [LIFE.summer, 0.04, k.rnd(), 3],
        rows: 4,
        sides: 6,
      });
    for (const [x, z] of [
      [-0.8, 0.5],
      [0.82, 0.42],
      [0.3, 0.68],
      [-0.35, 0.68],
    ])
      k.tuft(x, 0, z, 0.34, 0.3, { cell: CELL.herb, color: k.pick(HERBS) });
    k.lump(0.03, 0.045, 0.03, { y: h + 0.26, color: "#ffcf7a", cell: CELL.plain, life: [0, 0, 0, 2] });
    return { glass: { w: w - thin, d: d - thin, h, roof, y: 0.14 }, lamp: { x: 0, y: h, z: 0 }, top: 1.6, wide: 1.6 };
  },
  seedbank(k) {
    const w = 0.92,
      d = 0.6,
      color = "#5a7a40",
      y0 = 0.4;
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      k.box(0.07, y0, 0.07, { x: x * (w / 2 - 0.07), y: y0 / 2, z: z * (d / 2 - 0.06), color: OLD, ao: 0.4 });
    k.box(w + 0.1, 0.05, d + 0.08, { y: y0, color: PALE });
    for (const s of [-1, 1]) {
      k.box(w, 0.3, 0.035, { y: y0 + 0.17, z: (s * d) / 2, color });
      k.box(0.035, 0.3, d, { x: (s * w) / 2, y: y0 + 0.17, color });
    }
    k.box(w - 0.04, 0.02, d - 0.04, { y: y0 + 0.06, color: "#6d4d2f" });
    k.box(0.02, 0.2, d - 0.04, { x: 0.02, y: y0 + 0.14, color: PALE });
    k.box(w - 0.04, 0.2, 0.02, { y: y0 + 0.14, z: 0.03, color: PALE });
    k.at({ y: y0 + 0.31, z: -d / 2, rx: -0.42 }, () => {
      k.box(w, d * 0.92, 0.045, { y: d * 0.46, color });
      k.box(w - 0.12, d * 0.74, 0.02, { y: d * 0.46, z: 0.03, color: "#76944f" });
      for (const [a, l] of [
        [0, 0.2],
        [0.7, 0.13],
        [-0.7, 0.13],
        [1.3, 0.1],
        [-1.3, 0.1],
      ])
        k.box(0.02, l, 0.012, {
          x: -Math.sin(a) * l * 0.5,
          y: d * 0.46 + Math.cos(a) * l * 0.4 - 0.02,
          z: 0.044,
          rz: a,
          color: "#e8d9a0",
          cell: CELL.plain,
        });
    });
    for (let i = 0; i < 9; i++)
      k.box(0.15, 0.2, 0.012, {
        x: i < 5 ? -0.24 : 0.24,
        y: y0 + 0.22 + k.between(0, 0.03),
        z: -0.21 + (i % 5) * 0.045 + (i < 5 ? 0 : 0.02),
        rx: -0.2,
        color: k.pick(["#ecdcb0", "#e2cd98", "#f1e6c8"]),
        cell: CELL.plain,
      });
    for (let i = 0; i < 26; i++)
      k.lump(0.02, 0.016, 0.024, {
        x: (i < 13 ? -0.22 : 0.24) + k.between(-0.17, 0.17),
        y: y0 + 0.09 + k.between(0, 0.03),
        z: 0.16 + k.between(-0.08, 0.08),
        color: k.pick(["#5b3a22", "#c99a50", "#e8d3a0", "#7a4a34"]),
        cell: CELL.plain,
        rows: 3,
        sides: 5,
      });
    k.box(0.14, 0.05, 0.02, { y: y0 + 0.18, z: d / 2 + 0.025, color: "#a57f3c", cell: CELL.plain });
    return { top: 1.25, wide: 1.1 };
  },
  birdbath(k) {
    k.turned(
      [
        [0.3, 0],
        [0.3, 0.05],
        [0.22, 0.1],
        [0.12, 0.17],
        [0.09, 0.3],
        [0.085, 0.46],
        [0.12, 0.56],
        [0.24, 0.62],
        [0.42, 0.69],
        [0.46, 0.76],
        [0.46, 0.79],
        [0.4, 0.79],
        [0.3, 0.725],
        [0.001, 0.7],
      ],
      { color: "#b2a78f", sides: 24 },
    );
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.28;
      k.lump(0.08, 0.055, 0.08, { x: Math.cos(a) * 0.38, y: 0.02, z: Math.sin(a) * 0.38, color: k.pick([STONE, "#8d8574"]) });
      if (i % 2)
        k.tuft(Math.cos(a) * 0.47, 0, Math.sin(a) * 0.47, 0.32, 0.28, { cell: k.pick([CELL.herb, CELL.grass]), color: k.pick(HERBS) });
    }
    for (let i = 0; i < 5; i++)
      k.card(k.between(-0.12, 0.12), 0.2 + i * 0.09, 0.1, 0.17, 0.17, { yaw: k.between(-0.5, 0.5), cell: CELL.vine, color: "#64883e" });
    return { water: [{ x: 0, y: 0.765, z: 0, r: 0.385 }], top: 0.85, wide: 1.05 };
  },
  birdhouse(k) {
    k.box(0.09, 1.2, 0.09, { y: 0.6, color: OLD, ao: 0.4 });
    k.at({ y: 1.36, ry: 0.35 }, () => {
      k.box(0.36, 0.36, 0.32, { color: "#a97b48" });
      k.at({ y: 0.18 }, () => {
        for (const s of [-1, 1]) k.box(0.34, 0.035, 0.44, { x: s * 0.125, y: 0.07, rz: -s * 0.72, color: "#7c4e36" });
        k.box(0.24, 0.12, 0.3, { y: 0.02, color: "#a97b48" });
      });
      k.pole([0, 0.03, 0.15], [0, 0.03, 0.168], 0.062, 0.062, { color: "#1f140c", cell: CELL.plain, sides: 14, vary: 0 });
      k.turned(
        [
          [0.062, 0],
          [0.078, 0],
          [0.078, 0.01],
          [0.062, 0.01],
        ],
        { y: 0.03, z: 0.16, color: "#d3a868", cell: CELL.plain },
      );
      k.pole([0, -0.08, 0.15], [0, -0.08, 0.27], 0.014, 0.014, { color: PALE });
      k.box(0.42, 0.03, 0.38, { y: -0.19, color: WOOD });
    });
    for (let i = 0; i < 9; i++) {
      const a = i * 2.2;
      k.card(Math.cos(a) * 0.08, 0.1 + i * 0.11, Math.sin(a) * 0.08, 0.24, 0.24, { yaw: a, cell: CELL.vine, color: "#6b8f3e" });
    }
    for (const [x, z] of [
      [0.18, 0.12],
      [-0.17, 0.14],
      [0.04, -0.2],
    ])
      flowers(k, x, 0, z, 0.32, 0.36, k.pick(PETALS));
    return { top: 1.8, wide: 0.75 };
  },
  bench(k) {
    for (const s of [-1, 1]) {
      k.box(0.08, 0.44, 0.08, { x: s * 0.52, y: 0.22, z: 0.17, color: OLD, ao: 0.4 });
      k.box(0.08, 0.92, 0.08, { x: s * 0.52, y: 0.45, z: -0.19, rx: -0.1, color: OLD, ao: 0.4 });
      k.box(0.07, 0.05, 0.44, { x: s * 0.52, y: 0.64, z: 0, color: PALE });
      k.box(0.06, 0.22, 0.06, { x: s * 0.52, y: 0.53, z: 0.17, color: OLD });
    }
    for (let i = 0; i < 4; i++) k.box(1.2, 0.04, 0.095, { y: 0.46, z: -0.15 + i * 0.108, color: "#a57c4c" });
    for (let i = 0; i < 3; i++) k.box(1.12, 0.1, 0.03, { y: 0.6 + i * 0.13, z: -0.21 - i * 0.012, rx: -0.1, color: "#a57c4c" });
    k.box(0.3, 0.07, 0.28, { x: -0.3, y: 0.51, z: 0, rx: 0.02, ry: 0.15, color: "#b8553f", cell: CELL.plain });
    k.box(0.2, 0.04, 0.15, { x: 0.28, y: 0.5, z: 0.02, ry: -0.3, color: "#4d6f8c", cell: CELL.plain });
    k.box(0.18, 0.012, 0.13, { x: 0.28, y: 0.526, z: 0.02, ry: -0.3, color: "#f0e6cc", cell: CELL.plain });
    for (const [x, z] of [
      [-0.62, -0.15],
      [0.64, 0],
      [0.5, -0.3],
      [-0.2, -0.33],
    ])
      k.tuft(x, 0, z, 0.32, 0.3, { cell: CELL.grass, color: "#7f9c48" });
    return { top: 1, wide: 1.3 };
  },
  sign(k) {
    for (const s of [-1, 1]) k.box(0.075, 1.12, 0.075, { x: s * 0.36, y: 0.56, color: OLD, ao: 0.4 });
    k.box(0.96, 0.56, 0.045, { y: 0.83, z: 0.045, color: "#c39c64" });
    for (const s of [-1, 1]) {
      k.box(1.02, 0.05, 0.065, { y: 0.83 + s * 0.28, z: 0.05, color: WOOD });
      k.box(0.05, 0.56, 0.065, { x: s * 0.49, y: 0.83, z: 0.05, color: WOOD });
    }
    k.box(1.12, 0.035, 0.24, { y: 1.18, z: 0.03, rx: 0.2, color: "#6f8a43", cell: CELL.wood });
    // a drawing for whoever learns here: a leaf, the sun, three lines
    k.box(0.36, 0.38, 0.008, { x: -0.23, y: 0.83, z: 0.071, color: "#f2e7c9", cell: CELL.plain, vary: 0 });
    k.lump(0.09, 0.13, 0.006, { x: -0.23, y: 0.85, z: 0.077, color: "#5f8a3c", cell: CELL.plain, rough: 0, sides: 12 });
    k.box(0.014, 0.28, 0.006, { x: -0.23, y: 0.8, z: 0.084, color: "#38562a", cell: CELL.plain });
    k.lump(0.05, 0.05, 0.006, { x: 0.32, y: 0.98, z: 0.072, color: "#e0a030", cell: CELL.plain, rough: 0, sides: 12 });
    for (let i = 0; i < 4; i++)
      k.box(0.34 - i * 0.05, 0.022, 0.006, { x: 0.2 - i * 0.025, y: 0.88 - i * 0.075, z: 0.071, color: "#5b4327", cell: CELL.plain });
    for (const [x, z] of [
      [-0.42, 0.08],
      [0.4, 0.1],
      [0.1, 0.06],
      [-0.1, 0.12],
    ])
      flowers(k, x, 0, z, 0.32, 0.34, k.pick(PETALS));
    return { top: 1.25, wide: 1.15 };
  },
  kitchen(k) {
    const w = 1.5,
      d = 0.98;
    for (const [x, z, h] of [
      [-1, -1, 1.42],
      [1, -1, 1.42],
      [-1, 1, 1.3],
      [1, 1, 1.3],
    ])
      k.box(0.085, h, 0.085, { x: (x * w) / 2, y: h / 2, z: (z * d) / 2, color: OLD, ao: 0.35 });
    for (const z of [-d / 2, d / 2]) k.box(w + 0.1, 0.08, 0.06, { y: 1.3, z, color: WOOD });
    for (const s of [-1, 1])
      for (let i = 0; i < 6; i++)
        k.box(w + 0.3, 0.035, 0.135, {
          y: 1.36 + 0.42 * (1 - (i + 0.5) / 6),
          z: s * (0.06 + (i + 0.5) * 0.105),
          rx: s * 0.62,
          color: k.pick(["#8d6b45", "#9a784e", "#7d5e3c"]),
        });
    k.box(w + 0.34, 0.06, 0.09, { y: 1.81, color: OLD });
    for (const s of [-1, 1]) k.box(0.05, 0.32, 0.05, { x: (s * w) / 2, y: 1.56, color: WOOD });
    for (let i = 0; i < 30; i++) {
      const s = k.pick([-1, 1]),
        t = k.rnd();
      k.card(k.between(-0.86, 0.86), 1.42 + 0.42 * (1 - t), s * (0.06 + t * 0.62), 0.26, 0.26, {
        pitch: -1 * s,
        yaw: k.rnd(),
        cell: CELL.vine,
        color: k.pick(["#7d9a45", "#94ab55"]),
        n: [0, 1, s * 0.6],
        life: [LIFE.leaf, 0.2, null, 0],
      });
    }
    // the brick stove, its fire and the pot
    for (let row = 0; row < 5; row++)
      for (let i = 0; i < 4; i++)
        for (const z of [-0.2, 0.2])
          if (!(z > 0 && row > 0 && row < 3 && (i === 1 || i === 2)))
            k.box(0.125, 0.085, 0.14, {
              x: -0.64 + i * 0.132 + (row % 2) * 0.03,
              y: 0.05 + row * 0.095,
              z: z - 0.05,
              color: k.pick(["#a8644a", "#93543e", "#b67458", "#8d6a58"]),
              cell: CELL.stone,
            });
    k.box(0.6, 0.05, 0.56, { x: -0.43, y: 0.52, z: -0.03, color: "#7d7466", cell: CELL.stone });
    k.box(0.24, 0.18, 0.1, { x: -0.44, y: 0.2, z: 0.06, color: "#1b110b", cell: CELL.plain });
    for (let i = 0; i < 4; i++)
      k.lump(0.04, 0.06, 0.04, {
        x: -0.52 + i * 0.055,
        y: 0.18,
        z: 0.13,
        color: k.pick(["#ff9a3c", "#ff7a26", "#ffc45c"]),
        cell: CELL.plain,
        life: [0, 0.3, i / 4, 2],
      });
    k.turned(
      [
        [0.06, 0.55],
        [0.15, 0.58],
        [0.19, 0.67],
        [0.18, 0.77],
        [0.155, 0.8],
        [0.17, 0.82],
        [0.15, 0.815],
        [0.12, 0.76],
        [0.001, 0.76],
      ],
      { x: -0.43, z: -0.02, color: "#343432", cell: CELL.plain, sides: 16, paint: (t) => (t > 0.92 ? "#a85a2a" : "#3b3b39") },
    );
    // the worktop with jars, bread and herbs
    k.box(0.86, 0.05, 0.56, { x: 0.32, y: 0.6, z: 0, color: "#b48b57" });
    for (const [x, z] of [
      [-0.06, 0.22],
      [0.7, 0.22],
      [-0.06, -0.22],
      [0.7, -0.22],
    ])
      k.box(0.06, 0.6, 0.06, { x, y: 0.3, z, color: OLD });
    k.box(0.8, 0.035, 0.5, { x: 0.32, y: 0.2, color: WOOD });
    for (let i = 0; i < 6; i++)
      k.pole([0.02 + i * 0.075, 0.27 + (i % 2) * 0.07, -0.2], [0.02 + i * 0.075, 0.27 + (i % 2) * 0.07, 0.2], 0.04, 0.038, {
        color: k.pick(["#8a6440", "#a07a50"]),
      });
    k.box(0.9, 0.03, 0.17, { x: 0.3, y: 1.0, z: -0.42, color: PALE });
    for (let i = 0; i < 8; i++) {
      const top = i < 5,
        x = top ? -0.05 + i * 0.17 : 0.1 + (i - 5) * 0.14,
        y = top ? 1.015 : 0.625,
        z = top ? -0.42 : -0.12;
      k.turned(
        [
          [0.045, 0],
          [0.05, 0.02],
          [0.05, 0.11],
          [0.036, 0.13],
        ],
        { x, y, z, color: k.pick(["#c0392b", "#e0a030", "#7a9a3c", "#8d3c62", "#d9702c"]), cell: CELL.plain, sides: 10 },
      );
      k.turned(
        [
          [0.04, 0.13],
          [0.04, 0.155],
          [0.001, 0.156],
        ],
        { x, y, z, color: "#d9cba4", cell: CELL.plain, sides: 10 },
      );
    }
    k.lump(0.1, 0.06, 0.07, { x: 0.52, y: 0.66, z: 0.1, color: "#c98a42", cell: CELL.plain });
    k.turned(
      [
        [0.07, 0],
        [0.12, 0.09],
        [0.11, 0.09],
        [0.06, 0.02],
        [0.001, 0.02],
      ],
      { x: 0.22, y: 0.625, z: 0.12, color: "#b08a50", cell: CELL.wood, sides: 12 },
    );
    for (let i = 0; i < 6; i++)
      k.lump(0.036, 0.034, 0.036, {
        x: 0.22 + k.between(-0.06, 0.06),
        y: 0.7,
        z: 0.12 + k.between(-0.06, 0.06),
        color: k.pick(["#c0392b", "#d9582c", "#9fb84a"]),
        cell: CELL.plain,
        rows: 4,
        sides: 7,
      });
    for (let i = 0; i < 5; i++)
      k.card(-0.1 + i * 0.2, 1.13, 0.45, 0.13, 0.24, {
        roll: Math.PI,
        cell: CELL.herb,
        color: k.pick(["#8a9a58", "#a58a5c", "#7d8f4a"]),
        life: [0, 0.3, 0, 0],
      });
    k.lump(0.045, 0.06, 0.045, { x: 0.32, y: 1.14, z: 0.05, color: "#ffcf7a", cell: CELL.plain, life: [0, 0, 0, 2] });
    return {
      fire: { x: -0.44, y: 0.2, z: 0.16 },
      steam: { x: -0.43, y: 0.84, z: -0.02 },
      lamp: { x: 0.2, y: 1.1, z: 0.1 },
      top: 1.85,
      wide: 1.8,
    };
  },
};

// a head of leaves: outer leaves lying, inner ones standing
export function rosette(k, x, y, z, r, color, cell = CELL.cabbage, leaves = 9, life = [LIFE.leaf, 0.12, null, 0]) {
  const luck = k.rnd(),
    turn = k.rnd() * 6;
  for (let i = 0; i < leaves; i++) {
    const t = i / leaves,
      a = turn + i * 2.4,
      out = r * (0.16 + 0.32 * t),
      size = r * (0.85 + t * 0.62);
    k.card(x + Math.cos(a) * out, y + r * 0.05, z + Math.sin(a) * out, size, size * 1.05, {
      yaw: Math.PI / 2 - a,
      pitch: 0.28 + t * 0.92,
      foot: true,
      cell,
      color,
      vary: 0.13,
      dark: 0.45,
      n: [Math.cos(a) * 0.55, 1, Math.sin(a) * 0.55],
      life: [life[0], life[1], luck, life[3]],
    });
  }
}

// Five crops in three stages: a small bed whose plants the player sees grow.
const CROP = {
  crop_cabbage(k, stage, x, z) {
    const r = [0.09, 0.17, 0.25][stage];
    rosette(k, x, 0.12, z, r, "#7fa286", CELL.cabbage, [5, 9, 13][stage], [LIFE.evergreen, 0.05, null, 0]);
    if (stage === 2) k.lump(0.115, 0.105, 0.115, { x, y: 0.22, z, color: "#b7d08c", cell: CELL.cabbage, rough: 0.05, rows: 6, sides: 12 });
  },
  crop_leafy(k, stage, x, z) {
    rosette(
      k,
      x,
      0.12,
      z,
      [0.09, 0.16, 0.22][stage],
      k.pick(["#9cc25a", "#b0cc62", "#a4552f", "#8db44c"]),
      CELL.lettuce,
      [5, 9, 14][stage],
      [LIFE.evergreen, 0.08, null, 0],
    );
  },
  crop_root(k, stage, x, z) {
    k.tuft(x, 0.12, z, [0.15, 0.27, 0.36][stage], [0.14, 0.28, 0.4][stage], {
      cell: CELL.feather,
      color: "#7fa844",
      life: [LIFE.evergreen, 0.5, 0, 0],
    });
    if (stage)
      k.lump(0.032 + stage * 0.012, 0.05, 0.032 + stage * 0.012, {
        x,
        y: 0.135,
        z,
        color: k.pick(["#e27a2a", "#d9632a", "#9c3558"]),
        cell: CELL.plain,
        rows: 4,
        sides: 8,
      });
  },
  crop_potato(k, stage, x, z) {
    const r = [0.09, 0.17, 0.22][stage];
    k.crown(x, 0.13 + r * 0.7, z, r, [6, 14, 22][stage], [0.16, 0.22, 0.26][stage], {
      cell: CELL.small,
      color: "#5f8a40",
      life: [LIFE.evergreen, 0.3, null, 0],
      floor: -0.3,
    });
    if (stage === 1)
      for (let i = 0; i < 3; i++)
        k.lump(0.026, 0.02, 0.026, {
          x: x + k.between(-0.1, 0.1),
          y: 0.13 + r * 1.65,
          z: z + k.between(-0.1, 0.1),
          color: "#f0e6f4",
          cell: CELL.plain,
          rows: 3,
          sides: 5,
        });
    if (stage === 2)
      for (let i = 0; i < 3; i++)
        k.lump(0.05, 0.036, 0.042, {
          x: x + k.between(-0.17, 0.17),
          y: 0.13,
          z: z + 0.15 + k.between(-0.03, 0.04),
          color: "#cfa565",
          cell: CELL.stone,
          rows: 4,
          sides: 7,
        });
  },
  crop_herb(k, stage, x, z) {
    k.tuft(x, 0.12, z, [0.16, 0.27, 0.36][stage], [0.15, 0.28, 0.4][stage], {
      cards: 4,
      cell: k.pick([CELL.herb, CELL.small, CELL.feather]),
      color: k.pick(HERBS),
      life: [LIFE.evergreen, 0.5, 0, 0],
    });
    if (stage === 2) flowers(k, x, 0.12, z, 0.26, 0.42, k.pick(["#a98bd8", "#f6f0e2", "#d98bb8"]), CELL.spike);
  },
};
function crop(k, type, stage) {
  k.lump(0.6, 0.15, 0.46, { color: "#4b301f", cell: CELL.stone, half: true, rough: 0.1, rows: 5, sides: 20 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.283 + k.between(-0.1, 0.1);
    k.lump(0.075, 0.05, 0.06, {
      x: Math.cos(a) * 0.6,
      y: 0.02,
      z: Math.sin(a) * 0.46,
      ry: -a,
      color: k.pick(["#9d9380", "#867d6c", "#aea48e"]),
      rows: 3,
      sides: 6,
    });
  }
  const places =
    stage === 2 && type === "crop_cabbage"
      ? [
          [-0.3, -0.12],
          [0.02, -0.18],
          [0.32, -0.1],
          [-0.16, 0.16],
          [0.17, 0.17],
        ]
      : [
          [-0.35, -0.13],
          [-0.12, -0.2],
          [0.12, -0.19],
          [0.35, -0.12],
          [-0.27, 0.12],
          [-0.02, 0.05],
          [0.22, 0.12],
          [-0.06, 0.26],
        ];
  places.forEach(([x, z]) => CROP[type](k, stage, x + k.between(-0.02, 0.02), z + k.between(-0.02, 0.02)));
  return { top: 0.25 + stage * 0.17, wide: 1.25 };
}

export function makeElement(type, stage = 0) {
  const k = new Kit(seedOf(type + stage));
  const more = CROP[type] ? crop(k, type, stage) : (makers[type] || makers.sign)(k);
  return { solid: k.geometry(), ...more };
}
export const ELEMENTS = Object.freeze([...Object.keys(makers), ...Object.keys(CROP), "appletree"]);
export const isCrop = (type) => Object.prototype.hasOwnProperty.call(CROP, type);
