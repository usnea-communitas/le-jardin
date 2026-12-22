// The wild neighbours: small moving shapes. Each knows how it lives at a place.
import { Group, Mesh } from "three";
import { CELL } from "./atlas.js";
import { Kit } from "./kit.js";
import { height } from "./core.js";

const P = CELL.plain,
  eye = (k, x, y, z, r = 0.012) => k.lump(r, r, r, { x, y, z, color: "#16100b", cell: P, rough: 0, rows: 4, sides: 6, vary: 0 });
export const SHAPES = {
  bee(k) {
    k.lump(0.045, 0.042, 0.066, { y: 0, color: "#e8a92a", cell: P, rough: 0, paint: (ny, s) => "#e8a92a" });
    for (const z of [-0.03, 0.008, -0.056])
      k.at({ z, rx: Math.PI / 2 }, () =>
        k.turned(
          [
            [0.03, -0.009],
            [z < -0.04 ? 0.03 : 0.0475, 0],
            [0.03, 0.009],
          ],
          { color: "#2a1c10", cell: P, sides: 10 },
        ),
      );
    k.lump(0.034, 0.034, 0.032, { z: 0.068, color: "#3a2716", cell: P, rough: 0 });
    eye(k, 0.022, 0.008, 0.085);
    eye(k, -0.022, 0.008, 0.085);
  },
  bird(k) {
    k.lump(0.085, 0.08, 0.125, {
      y: 0.13,
      color: "#b7a084",
      cell: P,
      rough: 0.02,
      rows: 7,
      sides: 12,
      paint: (ny, s) => (ny < -0.1 ? "#e8784a" : ny < 0.1 ? "#d98a5c" : "#7d6a52"),
    });
    k.lump(0.062, 0.06, 0.062, {
      y: 0.225,
      z: 0.075,
      color: "#7d6a52",
      cell: P,
      rough: 0.02,
      rows: 7,
      sides: 12,
      paint: (ny) => (ny < 0.15 ? "#e06f42" : "#7d6a52"),
    });
    k.pole([0, 0.222, 0.13], [0, 0.216, 0.175], 0.013, 0.002, { color: "#4a3b2a", cell: P, sides: 6 });
    eye(k, 0.042, 0.237, 0.112, 0.01);
    eye(k, -0.042, 0.237, 0.112, 0.01);
    k.box(0.05, 0.012, 0.15, { y: 0.135, z: -0.16, rx: 0.28, color: "#5f4f3c", cell: P });
    for (const s of [-1, 1]) {
      k.lump(0.02, 0.05, 0.095, { x: s * 0.078, y: 0.145, z: -0.03, color: "#6a5843", cell: P, rough: 0.02 });
      k.pole([s * 0.03, 0.06, 0], [s * 0.034, 0, 0.012], 0.006, 0.005, { color: "#5b4632", cell: P, sides: 4 });
      k.box(0.03, 0.006, 0.05, { x: s * 0.034, y: 0.003, z: 0.022, color: "#5b4632", cell: P });
    }
  },
  hedgehog(k) {
    k.lump(0.16, 0.12, 0.2, { y: 0.115, z: -0.02, color: "#6b5138", cell: CELL.stone, rows: 7, sides: 14, rough: 0.05 });
    k.lump(0.075, 0.068, 0.1, { y: 0.085, z: 0.17, color: "#cdb08a", cell: P, rough: 0.02, rows: 6, sides: 10 });
    k.lump(0.018, 0.016, 0.016, { y: 0.085, z: 0.27, color: "#1c130c", cell: P, rough: 0 });
    eye(k, 0.045, 0.112, 0.225, 0.012);
    eye(k, -0.045, 0.112, 0.225, 0.012);
    for (let i = 0; i < 210; i++) {
      const h = Math.acos(1 - k.rnd() * 1.02),
        a = k.rnd() * 6.283,
        x = Math.sin(h) * Math.cos(a),
        y = Math.cos(h),
        z = Math.sin(h) * Math.sin(a);
      if (z > 0.72) continue;
      const b = [x * 0.155, 0.115 + y * 0.115, -0.02 + z * 0.19];
      k.pole(b, [b[0] + x * 0.05, b[1] + y * 0.05, b[2] + z * 0.03 - 0.032], 0.0055, 0.001, {
        color: k.pick(["#8a6d4a", "#c9ae82", "#5a4430", "#a88a60"]),
        cell: P,
        sides: 3,
        caps: false,
      });
    }
    for (const x of [-1, 1])
      for (const z of [-0.11, 0.09]) k.lump(0.024, 0.018, 0.034, { x: x * 0.085, y: 0.014, z, color: "#8f7354", cell: P });
  },
  ladybug(k) {
    k.lump(0.062, 0.045, 0.072, { y: 0.03, color: "#c8281e", cell: P, rough: 0, rows: 6, sides: 14 });
    k.lump(0.035, 0.028, 0.026, { y: 0.028, z: 0.068, color: "#1b1512", cell: P, rough: 0 });
    for (const [x, z] of [
      [0.03, 0.02],
      [-0.03, 0.02],
      [0.034, -0.03],
      [-0.034, -0.03],
      [0, 0.045],
    ])
      k.lump(0.013, 0.008, 0.013, {
        x,
        y: 0.03 + 0.036 * Math.sqrt(1 - (x / 0.062) ** 2 - (z / 0.072) ** 2),
        z,
        color: "#1b1512",
        cell: P,
        rough: 0,
        rows: 3,
        sides: 7,
      });
  },
  beetle(k) {
    k.lump(0.05, 0.038, 0.08, { y: 0.035, color: "#25303a", cell: P, rough: 0, rows: 6, sides: 12 });
    k.lump(0.036, 0.03, 0.03, { y: 0.034, z: 0.085, color: "#1c232a", cell: P, rough: 0 });
    for (const s of [-1, 1]) {
      for (const z of [-0.04, 0.01, 0.05])
        k.pole([s * 0.035, 0.03, z], [s * 0.085, 0.002, z + s * 0.004 - 0.012], 0.005, 0.003, { color: "#161b20", cell: P, sides: 4 });
      k.pole([s * 0.012, 0.045, 0.105], [s * 0.05, 0.062, 0.16], 0.003, 0.002, { color: "#161b20", cell: P, sides: 3 });
    }
  },
  worm(k) {
    const c = [];
    for (let i = 0; i <= 9; i++) c.push([Math.sin(i * 0.8) * 0.05, 0.02 + Math.max(0, Math.sin(i * 0.55)) * 0.035, (i - 4.5) * 0.04]);
    k.tube(c, 0.017, 0.013, { color: "#c98a7a", cell: P, sides: 8, vary: 0.04 });
    k.lump(0.12, 0.035, 0.1, { y: -0.005, color: "#3d2618", cell: CELL.stone });
  },
  winecap(k) {
    mushrooms(k, "#8d3f38", "#efe0c6", [
      [0, 0, 1],
      [0.12, 0.05, 0.7],
      [-0.1, 0.08, 0.55],
      [0.03, -0.11, 0.62],
    ]);
  },
  field(k) {
    mushrooms(k, "#d9bd8c", "#efe4cd", [
      [0, 0, 0.8],
      [0.11, 0.03, 0.62],
      [-0.1, 0.05, 0.7],
      [-0.02, -0.12, 0.5],
      [0.08, -0.1, 0.44],
    ]);
  },
  oyster(k) {
    k.pole([-0.16, 0.055, 0], [0.16, 0.07, 0], 0.06, 0.055, { color: "#6d5540" });
    for (let i = 0; i < 8; i++)
      k.lump(0.07 - i * 0.003, 0.018, 0.055, {
        x: -0.11 + (i % 4) * 0.07,
        y: 0.1 + Math.floor(i / 4) * 0.045,
        z: 0.05 + (i % 2) * 0.016,
        color: k.pick(["#b9b4aa", "#cfc8ba", "#a7a49c"]),
        cell: P,
        rows: 4,
        sides: 10,
      });
  },
  butterflyBody(k) {
    k.lump(0.011, 0.011, 0.06, { color: "#33241a", cell: P, rough: 0 });
    for (const s of [-1, 1]) k.pole([0, 0.005, 0.05], [s * 0.025, 0.03, 0.1], 0.002, 0.002, { color: "#33241a", cell: P, sides: 3 });
  },
  butterflyWing(k) {
    k.lump(0.075, 0.003, 0.055, { x: 0.075, z: 0.03, color: "#e2762a", cell: P, rough: 0.12, rows: 4, sides: 12 });
    k.lump(0.052, 0.003, 0.045, { x: 0.054, z: -0.04, color: "#eb9440", cell: P, rough: 0.12, rows: 4, sides: 12 });
    k.lump(0.03, 0.0042, 0.018, { x: 0.12, z: 0.05, color: "#2a1a12", cell: P, rough: 0, rows: 3, sides: 8 });
    k.lump(0.014, 0.0042, 0.012, { x: 0.075, z: 0.05, color: "#2a1a12", cell: P, rough: 0, rows: 3, sides: 7 });
    k.lump(0.01, 0.0052, 0.01, { x: 0.125, z: 0.055, color: "#fff3df", cell: P, rough: 0, rows: 3, sides: 6 });
  },
  beeWing(k) {
    k.lump(0.042, 0.002, 0.02, { x: 0.05, color: "#e6eef0", cell: P, rough: 0, rows: 3, sides: 8 });
  },
};
function mushrooms(k, cap, stalk, list) {
  for (const [x, z, s] of list) {
    k.turned(
      [
        [0.022 * s, 0],
        [0.017 * s, 0.07 * s],
        [0.02 * s, 0.1 * s],
      ],
      { x, z, color: stalk, cell: P, sides: 8 },
    );
    k.lump(0.075 * s, 0.05 * s, 0.075 * s, { x, y: 0.098 * s, z, color: cap, cell: P, half: true, rows: 5, sides: 12, rough: 0.03 });
    k.turned(
      [
        [0.075 * s, 0.098 * s],
        [0.018 * s, 0.09 * s],
      ],
      { x, z, color: "#cbb593", cell: P, sides: 10 },
    );
  }
}
const FLIES = new Set(["bee", "butterfly"]);
export const SIZE = {
  bee: 1.5,
  butterfly: 1.35,
  bird: 1.25,
  hedgehog: 1.15,
  ladybug: 1.25,
  beetle: 1.3,
  worm: 1.4,
  winecap: 1.55,
  field: 1.4,
  oyster: 1.35,
};

export class Critters {
  constructor(material, shadow) {
    this.material = material;
    this.shadow = shadow;
    this.group = new Group();
    this.shapes = new Map();
    this.living = new Map();
  }
  shape(name) {
    if (!this.shapes.has(name)) {
      const k = new Kit(name.length * 31);
      SHAPES[name](k);
      this.shapes.set(name, k.geometry());
    }
    return this.shapes.get(name);
  }
  part(name) {
    const m = new Mesh(this.shape(name), this.material);
    m.castShadow = true;
    m.customDepthMaterial = this.shadow;
    return m;
  }
  make(key) {
    const g = new Group();
    g.scale.setScalar(0.001);
    if (key === "butterfly") {
      g.add(this.part("butterflyBody"));
      g.wings = [1, -1].map((s) => {
        const w = this.part("butterflyWing");
        w.scale.x = s;
        w.material = this.wingMaterial || this.material;
        g.add(w);
        return w;
      });
    } else {
      g.add(this.part(key));
      if (key === "bee")
        g.wings = [1, -1].map((s) => {
          const w = this.part("beeWing");
          w.scale.x = s;
          w.position.y = 0.035;
          w.material = this.wingMaterial || this.material;
          g.add(w);
          return w;
        });
    }
    g.born = null;
    g.luck = (key.charCodeAt(0) * 7 + key.length * 13) % 17;
    return g;
  }
  // list: [{key, x, z, asleep, home: {x, z, top}}]
  set(list) {
    const seen = new Set();
    list.forEach((c) => {
      seen.add(c.key);
      let g = this.living.get(c.key);
      if (!g) {
        g = this.make(c.key);
        this.living.set(c.key, g);
        this.group.add(g);
        g.position.set(c.x, height(c.x, c.z), c.z);
      }
      g.home = c;
    });
    this.living.forEach((g, key) => {
      if (!seen.has(key)) {
        this.group.remove(g);
        this.living.delete(key);
      }
    });
  }
  step(time, dt, still) {
    this.living.forEach((g, key) => {
      const c = g.home,
        s = SIZE[key] * (c.asleep ? 0.92 : 1),
        grown = g.scale.x + (s - g.scale.x) * (still ? 1 : 1 - Math.exp(-dt * 5));
      g.scale.setScalar(Math.max(0.001, grown));
      const t = time + g.luck * 3.1;
      let x = c.x,
        z = c.z,
        y = null,
        turn = g.luck;
      if (still || c.asleep) {
        if (FLIES.has(key)) y = c.asleep ? height(x, z) + 0.05 : height(x, z) + 0.75;
      } else if (key === "bee") {
        x += Math.sin(t * 0.9) * 0.55 + Math.sin(t * 2.3) * 0.16;
        z += Math.cos(t * 0.73) * 0.4 + 0.2;
        y = height(x, z) + 0.72 + Math.sin(t * 1.9) * 0.18;
        turn = Math.atan2(Math.cos(t * 0.9), -Math.sin(t * 0.73));
      } else if (key === "butterfly") {
        x += Math.sin(t * 0.47) * 0.85 + Math.sin(t * 1.7) * 0.2;
        z += Math.cos(t * 0.39) * 0.6 + 0.25;
        y = height(x, z) + 0.85 + Math.sin(t * 1.25) * 0.24 + Math.abs(Math.sin(t * 5)) * 0.05;
        turn = Math.atan2(Math.cos(t * 0.47), -Math.sin(t * 0.39));
      } else if (key === "bird") {
        const hop = Math.floor(t / 2.6),
          f = (t / 2.6) % 1,
          at = (n) => [Math.sin(n * 2.1) * 0.42, Math.cos(n * 1.7) * 0.32],
          a = at(hop),
          b = at(hop + 1),
          m = Math.min(1, f * 4.5);
        x += a[0] + (b[0] - a[0]) * m;
        z += a[1] + (b[1] - a[1]) * m;
        y = height(x, z) + Math.abs(Math.sin(m * Math.PI * 3)) * 0.07 * (m < 1 ? 1 : 0);
        turn = Math.atan2(b[0] - a[0], b[1] - a[1]);
        g.rotation.x = m >= 1 && Math.sin(t * 5) > 0.4 && f > 0.55 ? 0.55 : 0;
      } else if (key === "hedgehog") {
        const w = t * 0.16;
        x += Math.sin(w) * 0.5;
        z += Math.sin(w * 2) * 0.22 + 0.1;
        turn = Math.atan2(Math.cos(w) * 0.5, Math.cos(w * 2) * 0.44);
        y = height(x, z) + Math.abs(Math.sin(t * 5)) * 0.008;
      } else if (key === "ladybug" || key === "beetle") {
        const w = t * 0.21;
        x += Math.sin(w) * 0.26;
        z += Math.cos(w * 1.3) * 0.2 + 0.1;
        turn = Math.atan2(Math.cos(w) * 0.26, -Math.sin(w * 1.3) * 0.26);
      } else if (key === "worm") g.scale.z = g.scale.x * (1 + Math.sin(t * 1.4) * 0.12);
      g.position.set(x, y == null ? height(x, z) + 0.012 : y, z);
      g.rotation.y = turn;
      if (g.wings) {
        const flap = still || c.asleep ? 1.1 : key === "bee" ? Math.sin(time * 70) * 0.7 + 0.35 : Math.sin(t * 9) * 0.85 + 0.45;
        g.wings[0].rotation.z = flap;
        g.wings[1].rotation.z = -flap;
      }
    });
  }
}
