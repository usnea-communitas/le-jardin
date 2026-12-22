// The workshop: small parts (planks, stones, leaves, petals) joined into one shape,
// so a whole barrel or a whole tree is a single thing for the graphics card to draw.
import { BufferAttribute, BufferGeometry, Color, Euler, Matrix4, Quaternion, Vector3 } from "three";
import { CELL, cellUv } from "./atlas.js";
import { clamp, random } from "./core.js";

const colors = new Map();
export function rgb(hex) {
  let c = colors.get(hex);
  if (!c) {
    const k = new Color(hex);
    c = [k.r, k.g, k.b];
    colors.set(hex, c);
  }
  return c;
}
export const LIFE = Object.freeze({ lasting: 0, leaf: 1, blossom: 2, summer: 3, autumn: 4, evergreen: 5 });
const V = new Vector3(),
  N = new Vector3(),
  Q = new Quaternion(),
  E = new Euler(),
  M = new Matrix4(),
  UPV = new Vector3(0, 1, 0);

export class Kit {
  constructor(seed = 1) {
    this.p = [];
    this.n = [];
    this.c = [];
    this.t = [];
    this.l = [];
    this.i = [];
    this.rnd = random(seed);
    this.stack = [new Matrix4()];
  }
  between(a, b) {
    return a + (b - a) * this.rnd();
  }
  pick(list) {
    return list[Math.floor(this.rnd() * list.length) % list.length];
  }
  // draw inside a moved, turned and scaled place
  at({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1 }, draw) {
    const m = new Matrix4().compose(
      new Vector3(x, y, z),
      new Quaternion().setFromEuler(new Euler(rx, ry, rz, "YXZ")),
      typeof s === "number" ? new Vector3(s, s, s) : new Vector3(...s),
    );
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m));
    draw(this);
    this.stack.pop();
    return this;
  }
  vertex(x, y, z, nx, ny, nz, color, u, v, life) {
    const m = this.stack[this.stack.length - 1];
    V.set(x, y, z).applyMatrix4(m);
    N.set(nx, ny, nz).transformDirection(m);
    this.p.push(V.x, V.y, V.z);
    this.n.push(N.x, N.y, N.z);
    this.c.push(color[0], color[1], color[2]);
    this.t.push(u, v);
    this.l.push(life[0], life[1], life[2], life[3]);
    return this.p.length / 3 - 1;
  }
  tint(hex, vary = 0.1) {
    const c = rgb(hex),
      k = 1 + (this.rnd() * 2 - 1) * vary;
    return [c[0] * k, c[1] * k, c[2] * k];
  }

  // a plank or a block; the grain runs along the longest side
  box(
    w,
    h,
    d,
    { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, color = "#8a6844", cell = CELL.wood, vary = 0.12, life = [0, 0, 0, 0], ao = 0 } = {},
  ) {
    const c = this.tint(color, vary);
    return this.at({ x, y, z, rx, ry, rz }, () => {
      const X = w / 2,
        Y = h / 2,
        Z = d / 2,
        slip = this.rnd() * 0.5;
      const face = (o, a, b, n, la, lb) => {
        const along = la >= lb,
          long = Math.min(1, Math.max(la, lb) * 0.9),
          short = Math.min(1, Math.max(0.45, Math.min(la, lb) * 3)),
          base = this.p.length / 3;
        for (const [s, t] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          const px = o[0] + a[0] * s + b[0] * t,
            py = o[1] + a[1] * s + b[1] * t,
            pz = o[2] + a[2] * s + b[2] * t;
          const dark = ao ? 1 - ao * clamp(0.5 - py / Math.max(h, 0.01)) : 1;
          const su = (s + 1) / 2,
            tv = (t + 1) / 2;
          const [u, v] = along
            ? cellUv(cell, slip * (1 - long) + su * long, tv * short)
            : cellUv(cell, slip * (1 - long) + tv * long, su * short);
          this.vertex(px, py, pz, ...n, [c[0] * dark, c[1] * dark, c[2] * dark], u, v, life);
        }
        this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
      };
      face([0, 0, Z], [X, 0, 0], [0, Y, 0], [0, 0, 1], w, h);
      face([0, 0, -Z], [-X, 0, 0], [0, Y, 0], [0, 0, -1], w, h);
      face([X, 0, 0], [0, 0, -Z], [0, Y, 0], [1, 0, 0], d, h);
      face([-X, 0, 0], [0, 0, Z], [0, Y, 0], [-1, 0, 0], d, h);
      face([0, Y, 0], [X, 0, 0], [0, 0, -Z], [0, 1, 0], w, d);
      face([0, -Y, 0], [X, 0, 0], [0, 0, Z], [0, -1, 0], w, d);
    });
  }
  // a pole between two points
  pole(
    a,
    b,
    r0,
    r1 = r0,
    { color = "#7b5c3a", cell = CELL.wood, sides = 7, vary = 0.1, life = [0, 0, 0, 0], caps = true, wobble = 0 } = {},
  ) {
    const A = new Vector3(...a),
      D = new Vector3(...b).sub(A),
      len = D.length(),
      q = new Quaternion().setFromUnitVectors(UPV, D.clone().normalize());
    const c = this.tint(color, vary),
      base = this.p.length / 3,
      P = new Vector3(),
      Nn = new Vector3();
    for (let j = 0; j <= 1; j++)
      for (let i = 0; i <= sides; i++) {
        const t = (i / sides) * Math.PI * 2,
          r = (j ? r1 : r0) * (1 + (wobble ? Math.sin(t * 3 + j) * wobble : 0));
        Nn.set(Math.cos(t), (r0 - r1) / Math.max(len, 0.001), Math.sin(t))
          .normalize()
          .applyQuaternion(q);
        P.set(Math.cos(t) * r, j * len, Math.sin(t) * r)
          .applyQuaternion(q)
          .add(A);
        const [u, v] = cellUv(cell, j * Math.min(1, len * 0.8), i / sides);
        this.vertex(P.x, P.y, P.z, Nn.x, Nn.y, Nn.z, c, u, v, life);
      }
    for (let i = 0; i < sides; i++) {
      const a0 = base + i,
        b0 = a0 + sides + 1;
      this.i.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
    }
    if (caps)
      for (const j of [0, 1]) {
        const r = j ? r1 : r0;
        if (r < 0.004) continue;
        Nn.set(0, j ? 1 : -1, 0).applyQuaternion(q);
        P.set(0, j * len, 0)
          .applyQuaternion(q)
          .add(A);
        const [mu, mv] = cellUv(CELL.plain, 0.5, 0.5),
          light = c.map((k) => k * 1.25),
          m = this.vertex(P.x, P.y, P.z, Nn.x, Nn.y, Nn.z, light, mu, mv, life),
          ring = [];
        for (let i = 0; i <= sides; i++) {
          const t = (i / sides) * Math.PI * 2;
          P.set(Math.cos(t) * r, j * len, Math.sin(t) * r)
            .applyQuaternion(q)
            .add(A);
          const [u, v] = cellUv(CELL.plain, 0.5 + Math.cos(t) * 0.4, 0.5 + Math.sin(t) * 0.4);
          ring.push(this.vertex(P.x, P.y, P.z, Nn.x, Nn.y, Nn.z, c, u, v, life));
        }
        for (let i = 0; i < sides; i++) j ? this.i.push(m, ring[i + 1], ring[i]) : this.i.push(m, ring[i], ring[i + 1]);
      }
    return this;
  }
  // a bent pole through several points
  tube(points, r0, r1 = r0, options = {}) {
    for (let i = 0; i < points.length - 1; i++) {
      const a = r0 + ((r1 - r0) * i) / (points.length - 1),
        b = r0 + ((r1 - r0) * (i + 1)) / (points.length - 1);
      this.pole(points[i], points[i + 1], a, b, { caps: false, vary: 0.03, ...options });
    }
    return this;
  }
  // something turned on a wheel: a barrel, a bowl, a pot. profile: [radius, height] from below
  turned(
    profile,
    {
      x = 0,
      y = 0,
      z = 0,
      color = "#9b8f7c",
      cell = CELL.stone,
      sides = 18,
      paint = null,
      life = [0, 0, 0, 0],
      vary = 0.05,
      staves = 0,
    } = {},
  ) {
    const c = this.tint(color, vary),
      base = this.p.length / 3,
      rows = profile.length,
      tones = Array.from({ length: sides + 1 }, () => 1 + (this.rnd() - 0.5) * 0.3 * (staves ? 1 : 0));
    return this.at({ x, y, z }, () => {
      for (let j = 0; j < rows; j++)
        for (let i = 0; i <= sides; i++) {
          const t = (i / sides) * Math.PI * 2,
            [r, h] = profile[j],
            before = profile[Math.max(0, j - 1)],
            after = profile[Math.min(rows - 1, j + 1)];
          const dr = after[0] - before[0],
            dh = after[1] - before[1],
            l = Math.hypot(dr, dh) || 1;
          const own = paint ? rgb(paint(j / (rows - 1), i / sides)) : c,
            k = tones[i % sides];
          const [u, v] = cellUv(cell, j / (rows - 1), ((i / sides) * 3) % 1);
          this.vertex(
            Math.cos(t) * r,
            h,
            Math.sin(t) * r,
            (Math.cos(t) * dh) / l,
            -dr / l,
            (Math.sin(t) * dh) / l,
            [own[0] * k, own[1] * k, own[2] * k],
            u,
            v,
            life,
          );
        }
      for (let j = 0; j < rows - 1; j++)
        for (let i = 0; i < sides; i++) {
          const a = base + j * (sides + 1) + i,
            b = a + sides + 1;
          this.i.push(a, b, a + 1, a + 1, b, b + 1);
        }
    });
  }
  // a rounded, uneven lump: a stone, a heap, a cabbage heart
  lump(
    rx,
    ry,
    rz,
    {
      x = 0,
      y = 0,
      z = 0,
      ry: turn = 0,
      color = "#8d8574",
      cell = CELL.stone,
      rough = 0.16,
      rows = 5,
      sides = 8,
      vary = 0.14,
      life = [0, 0, 0, 0],
      half = false,
      paint = null,
    } = {},
  ) {
    const c = this.tint(color, vary),
      base = this.p.length / 3,
      off = this.rnd() * 20;
    return this.at({ x, y, z, ry: turn }, () => {
      for (let j = 0; j <= rows; j++) {
        const f = half ? ((j / rows) * Math.PI) / 2 : (j / rows) * Math.PI;
        for (let i = 0; i <= sides; i++) {
          const t = ((i % sides) / sides) * Math.PI * 2,
            nx = Math.sin(f) * Math.cos(t),
            ny = Math.cos(f),
            nz = Math.sin(f) * Math.sin(t);
          const k = 1 + (Math.sin(nx * 5 + off) * Math.cos(nz * 6 - off) + Math.sin(ny * 7 + off * 2 + nx * 3)) * 0.5 * rough;
          const shade = 0.72 + 0.28 * clamp((ny + 1) / 1.4),
            own = paint ? rgb(paint(ny, i / sides, this.rnd())) : c,
            [u, v] = cellUv(cell, i / sides, j / rows);
          this.vertex(
            nx * rx * k,
            ny * ry * k,
            nz * rz * k,
            nx / rx,
            ny / ry,
            nz / rz,
            [own[0] * shade, own[1] * shade, own[2] * shade],
            u,
            v,
            life,
          );
        }
      }
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < sides; i++) {
          const a = base + j * (sides + 1) + i,
            b = a + sides + 1;
          this.i.push(a, a + 1, b, a + 1, b + 1, b);
        }
    });
  }
  // a painted card: a cluster of leaves, a tuft, a petal. `n` bends its light.
  card(
    x,
    y,
    z,
    w,
    h,
    {
      yaw = 0,
      pitch = 0,
      roll = 0,
      n = null,
      color = "#6f9440",
      cell = CELL.broad,
      life = [LIFE.leaf, 0.6, null, 0],
      vary = 0.16,
      foot = false,
      dark = 0,
    } = {},
  ) {
    const c = this.tint(color, vary),
      luck = life[2] == null ? this.rnd() : life[2],
      base = this.p.length / 3;
    E.set(pitch, yaw, roll, "YXZ");
    Q.setFromEuler(E);
    M.makeRotationFromQuaternion(Q);
    const P = new Vector3(),
      up = new Vector3(0, 0, 1).applyQuaternion(Q),
      nn = n || [up.x, Math.abs(up.y) + 0.5, up.z];
    for (const [s, t] of [
      [-0.5, 0],
      [0.5, 0],
      [0.5, 1],
      [-0.5, 1],
    ]) {
      P.set(s * w, foot ? t * h : (t - 0.5) * h, 0).applyQuaternion(Q);
      const [u, v] = cellUv(cell, s + 0.5, t),
        k = 1 - dark * (1 - t),
        sway = foot ? life[1] * t : life[1];
      this.vertex(x + P.x, y + P.y, z + P.z, nn[0], nn[1], nn[2], [c[0] * k, c[1] * k, c[2] * k], u, v, [life[0], sway, luck, life[3]]);
    }
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    return this;
  }
  // a plant of crossed cards standing on the ground
  tuft(x, y, z, w, h, { cards = 3, turn = this.rnd() * 3, tilt = 0.16, ...options } = {}) {
    const luck = this.rnd();
    for (let i = 0; i < cards; i++)
      this.card(x, y, z, w, h, {
        yaw: turn + (i * Math.PI) / cards,
        pitch: -this.rnd() * tilt,
        foot: true,
        dark: 0.45,
        n: [0, 1, 0.25],
        life: [LIFE.leaf, 0.7, luck, 0],
        ...options,
      });
    return this;
  }
  // a cloud of leaves lit as if it were one round crown
  crown(
    x,
    y,
    z,
    r,
    count,
    size,
    {
      flat = 0.85,
      color = "#648a3a",
      colors: many = null,
      cell = CELL.broad,
      life = [LIFE.leaf, 0.8, null, 0],
      center = null,
      shell = 0.62,
      floor = -0.75,
    } = {},
  ) {
    const mid = center || [x, y - r * 0.3, z];
    for (let i = 0; i < count; i++) {
      const cy = this.between(floor, 1),
        a = i * 2.39996 + this.rnd() * 0.6,
        s = Math.sqrt(Math.max(0, 1 - cy * cy)),
        k = r * (shell + (1 - shell) * Math.sqrt(this.rnd()));
      const px = x + Math.cos(a) * s * k,
        py = y + cy * k * flat,
        pz = z + Math.sin(a) * s * k,
        n = [px - mid[0], (py - mid[1]) * 1.1 + r * 0.12, pz - mid[2]];
      const depth = clamp((py - (y - r)) / (2 * r)),
        size1 = size * this.between(0.75, 1.25);
      this.card(px, py, pz, size1, size1, {
        yaw: this.rnd() * 6.3,
        pitch: this.between(-0.9, 0.9),
        roll: this.rnd() * 6.3,
        n,
        color: many ? this.pick(many) : color,
        cell,
        life,
        vary: 0.2,
        dark: 0.35 * (1 - depth),
      });
    }
    return this;
  }
  geometry() {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute("color", new BufferAttribute(new Float32Array(this.c), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(this.t), 2));
    g.setAttribute("aLife", new BufferAttribute(new Float32Array(this.l), 4));
    g.setIndex(new BufferAttribute(this.p.length / 3 > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
  // the size of the finished shape, in triangles
  get size() {
    return this.i.length / 3;
  }
}
