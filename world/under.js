// The garden from below: what every element does under the ground. Roots hang where the
// element stands, threads of fungi carry water and food between neighbours who help each
// other, and threads that found nobody yet reach out and end in the dark. It draws the same
// garden the world shows above and decides nothing.
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
} from "three";
import { TREE, U, clamp, fbm, lerp, random, seedOf } from "./core.js";
import { SHAPES } from "./critters.js";
import { HELP_COLOR } from "./effects.js";
import { Kit } from "./kit.js";

const OUT = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";
const DEEP = 4.6; // metres from the grass to the rock

// Everything solid down here is lit by one lantern that goes with the player.
const LANTERN = /* glsl */ `
uniform vec3 uDark;
vec3 lantern(vec3 color, vec3 normal, vec3 world, float self) {
  vec3 to = cameraPosition - world; float far = length(to); to /= max(far, .001);
  float face = clamp(dot(normal, to) * .75 + .25, 0., 1.), above = clamp(1. + world.y * .42, 0., 1.);
  vec3 light = vec3(1.25, .98, .68) * face * 2.1 / (1. + far * far * .012) + vec3(.42, .5, .34) * above * (.35 + .65 * max(0., normal.y * .5 + .5)) + self;
  return mix(uDark, color * light, exp(-max(0., far - 5.) * .062));
}`;
const dark = { uDark: { value: new Color(0.012, 0.0075, 0.004) } };

function solidMaterial(wiggle = false) {
  return new ShaderMaterial({
    side: DoubleSide,
    vertexColors: true,
    uniforms: { ...dark, uTime: U.uTime },
    vertexShader:
      "varying vec3 vWorld, vTone, vUp; uniform float uTime;\nvoid main(){ vec3 p = position;" +
      (wiggle ? " float s = uTime * 1.6 + modelMatrix[3].x * 5.; p.y += sin(p.x * 9. - s) * .055; p.z += cos(p.x * 6. - s * .7) * .07; p.x *= 1. + sin(s) * .12;" : "") +
      " vec4 w = modelMatrix * vec4(p, 1.); vWorld = w.xyz; vTone = color; vUp = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader:
      "varying vec3 vWorld, vTone, vUp;" +
      LANTERN +
      "\nvoid main(){ vec3 n = normalize(vUp); if (!gl_FrontFacing) n = -n; gl_FragColor = vec4(lantern(vTone, n, vWorld, .04), 1.);" +
      OUT +
      "}",
  });
}
// Soil in its layers: dark humus, brown earth, ochre clay and the basalt of the Cantal.
function soilMaterial(ceiling) {
  return new ShaderMaterial({
    side: ceiling ? DoubleSide : BackSide,
    uniforms: { ...dark, uGrain: U.uGrain, uLife: { value: 0 }, uFrost: { value: 0 } },
    vertexShader:
      "varying vec3 vWorld, vUp; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; vUp = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader:
      "varying vec3 vWorld, vUp; uniform sampler2D uGrain; uniform float uLife, uFrost;" +
      LANTERN +
      /* glsl */ `
      void main(){
        vec2 at = ${ceiling ? "vWorld.xz" : "vec2(atan(vWorld.x, vWorld.z) * 9., vWorld.y)"};
        vec3 a = texture2D(uGrain, at * .11).rgb, b = texture2D(uGrain, at * .47 + 3.).rgb, c = texture2D(uGrain, at * 1.7).rgb;
        float y = vWorld.y + (a.r - .5) * 1.5;
        vec3 humus = mix(vec3(.15, .085, .045), vec3(.085, .046, .026), uLife), earth = vec3(.27, .155, .08), clay = vec3(.36, .235, .135), rock = vec3(.12, .115, .115);
        vec3 color = mix(humus, earth, smoothstep(-.35, -1.15, y));
        color = mix(color, clay, smoothstep(-1.7, -2.6, y));
        color = mix(color, rock, smoothstep(-3.1, -3.6, y));
        color *= .5 + b.g * .75 + c.g * .35;
        float pebble = smoothstep(.62, .68, b.r) * smoothstep(-.2, -.9, y);
        color = mix(color, vec3(.3, .27, .23) * (.6 + c.r), pebble * .75);
        color = mix(color, vec3(.5, .58, .66) * (.5 + c.g), uFrost * smoothstep(-.5, .05, vWorld.y) * (.16 + .5 * smoothstep(.5, .75, a.g) * smoothstep(.4, .8, c.g)));
        vec3 bump = normalize(normalize(vUp) * ${ceiling ? "1." : "-1."} + (vec3(c.r, b.g, c.g) - .5) * 1.1);
        gl_FragColor = vec4(lantern(color, bump, vWorld, 0.), 1.);` +
      OUT +
      "}",
  });
}
// Threads: `aRun` is the way along (0–1), whose thread it is, how far it reaches and its strength.
function threadMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    vertexColors: true,
    uniforms: { uTime: U.uTime, uGrow: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec4 aRun; attribute vec3 aSide; varying vec4 vRun; varying vec3 vTone; varying float vFar, vAcross; uniform float uTime;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.);
        w.y += sin(uTime * .5 + aRun.y * 9. + aRun.x * 5.) * .018;
        vFar = distance(cameraPosition, w.xyz);
        vec3 wide = normalize(cross(aSide, cameraPosition - w.xyz)); float edge = sign(aRun.w);
        w.xyz += wide * edge * abs(aRun.w) * .011 * (1. + vFar * .07);
        vAcross = edge; vRun = aRun; vTone = color;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec4 vRun; varying vec3 vTone; varying float vFar, vAcross; uniform float uTime, uGrow;
      void main(){
        float reach = abs(vRun.z), searching = step(vRun.z, 0.);
        float way = vRun.x / reach, body = 1. - smoothstep(uGrow - .1, uGrow, vRun.x);
        float end = mix(1., (1. - smoothstep(.35, 1., way)) * (.7 + .3 * sin(uTime * 1.6 + vRun.y * 20.)), searching);
        float pulse = pow(1. - abs(fract(vRun.x * 1.5 - uTime * .22 + vRun.y) * 2. - 1.), 9.);
        float core = 1. - vAcross * vAcross * .85;
        vec3 color = mix(vec3(1., .86, .62), vTone, .72) * (.34 + pulse * 2.6 * (1. - searching * .8)) * abs(vRun.w);
        gl_FragColor = vec4(color * core * end * body * exp(-max(0., vFar - 6.) * .06), 1.);` +
      OUT +
      "}",
  });
}
// Dust in the lantern's light, and drops that sink from the rain barrel.
function specks(count, place, size, color, fall) {
  const g = new BufferGeometry(),
    p = new Float32Array(count * 3),
    s = new Float32Array(count),
    rnd = random(5);
  for (let i = 0; i < count; i++) {
    const at = place(rnd);
    p.set(at, i * 3);
    s[i] = rnd();
  }
  g.setAttribute("position", new BufferAttribute(p, 3));
  g.setAttribute("aLuck", new BufferAttribute(s, 1));
  const points = new Points(
    g,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { uTime: U.uTime, uTint: { value: new Color(color) }, uSize: { value: size } },
      vertexShader: `attribute float aLuck; varying float vShow; uniform float uTime, uSize;
        void main(){ vec4 w = modelMatrix * vec4(position, 1.); float t = uTime * .1 + aLuck * 40.;
          ${fall ? "float f = fract(uTime * (.09 + aLuck * .07) + aLuck * 7.); w.y -= f * 2.6; w.x += sin(f * 9. + aLuck * 30.) * .07; vShow = smoothstep(0., .08, f) * (1. - f);" : "w.xyz += vec3(sin(t), cos(t * .8), sin(t * 1.3)) * .3; vShow = .35 + .65 * pow(sin(uTime * .7 + aLuck * 50.) * .5 + .5, 3.);"}
          vec4 v = viewMatrix * w; gl_Position = projectionMatrix * v; gl_PointSize = uSize * (.5 + aLuck) / max(.6, -v.z); }`,
      fragmentShader:
        "varying float vShow; uniform vec3 uTint; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; gl_FragColor = vec4(uTint * vShow * pow(1. - r, 1.6), 1.);" +
        OUT +
        "}",
    }),
  );
  points.frustumCulled = false;
  return points;
}

// ---- what each element has under it ----
const TAN = ["#d8bf94", "#c9a878", "#e2cfa8"];
// one root and its branches, growing down and away
function root(k, at, dir, long, thick, { forks = 2, droop = 0.5, bend = 0.5, color = null, sides = 5 } = {}) {
  const steps = Math.max(3, Math.round(long / 0.16)),
    p = [at.slice()],
    d = dir.slice(),
    tone = color || k.pick(TAN);
  for (let i = 0; i < steps; i++) {
    d[0] += k.between(-bend, bend) * 0.5;
    d[2] += k.between(-bend, bend) * 0.5;
    d[1] -= droop * 0.22 + k.rnd() * 0.1;
    const l = Math.hypot(...d) || 1,
      s = long / steps,
      last = p[p.length - 1];
    for (let j = 0; j < 3; j++) d[j] /= l;
    p.push([last[0] + d[0] * s, Math.max(-DEEP + 0.5, last[1] + d[1] * s), last[2] + d[2] * s]);
  }
  k.tube(p, thick, thick * 0.16, { color: tone, sides, vary: 0.08 });
  if (forks > 0)
    for (let i = 0; i < 3; i++) {
      const from = p[1 + Math.floor(k.rnd() * (p.length - 2))],
        a = k.rnd() * 6.28;
      root(k, from, [Math.cos(a) * 0.8, -0.35, Math.sin(a) * 0.8], long * k.between(0.35, 0.6), thick * 0.45, { forks: forks - 1, droop, bend, color: tone, sides: 3 });
    }
}
function roots(k, { count, long, thick, spread = 0.2, flat = 0.6, forks = 2, droop = 0.5 }) {
  const turn = k.rnd() * 6;
  for (let i = 0; i < count; i++) {
    const a = turn + (i / count) * 6.283 + k.between(-0.25, 0.25);
    root(k, [Math.cos(a) * spread, 0.06, Math.sin(a) * spread], [Math.cos(a) * flat, -0.7, Math.sin(a) * flat], long * k.between(0.7, 1.15), thick, { forks, droop });
  }
}
const fibres = (k, wide, long, count) => {
  for (let i = 0; i < count; i++) {
    const a = k.rnd() * 6.28,
      r = Math.sqrt(k.rnd()) * wide;
    root(k, [Math.cos(a) * r, 0.05, Math.sin(a) * r], [Math.cos(a) * 0.35, -1, Math.sin(a) * 0.35], long * k.between(0.5, 1.2), 0.012, { forks: 1, droop: 0.35, sides: 3 });
  }
};
const posts = (k, places, long, thick = 0.05) => {
  for (const [x, z] of places) {
    k.pole([x, 0.1, z], [x, -long, z], thick, thick * 0.8, { color: "#7d5a36", sides: 7 });
    k.lump(thick * 3, 0.1, thick * 3, { x, y: -long, z, color: "#6f6a63", rough: 0.3 });
  }
};
const humus = (k, wide) => {
  for (let i = 0; i < 34; i++) {
    const a = k.rnd() * 6.28,
      r = Math.sqrt(k.rnd()) * wide;
    k.lump(k.between(0.05, 0.16), k.between(0.03, 0.09), k.between(0.05, 0.14), { x: Math.cos(a) * r, y: -k.rnd() * 0.24, z: Math.sin(a) * r, color: k.pick(["#4b3018", "#6d4a24", "#8a6231", "#3a2614"]), rough: 0.35, rows: 3, sides: 5 });
  }
};
const FOUR = (w, d) => [
  [-w, -d],
  [w, -d],
  [-w, d],
  [w, d],
];
const UNDER = {
  compost(k) {
    humus(k, 0.75);
    fibres(k, 0.6, 0.35, 8);
  },
  mulch(k) {
    humus(k, 0.85);
    fibres(k, 0.7, 0.3, 10);
  },
  hugel(k) {
    for (let i = 0; i < 4; i++) k.pole([-0.75, -0.2 - (i % 2) * 0.2, -0.3 + i * 0.2], [0.75, -0.24 - (i % 2) * 0.18, -0.26 + i * 0.2], 0.11, 0.09, { color: k.pick(["#6b4a2c", "#5a3d24", "#80603c"]), sides: 8 });
    fibres(k, 0.7, 0.9, 16);
  },
  rain(k) {
    posts(k, FOUR(0.26, 0.26), 0.35, 0.05);
    fibres(k, 0.5, 0.4, 6);
  },
  pollinator(k) {
    for (let i = 0; i < 9; i++) k.lump(0.055, 0.075, 0.055, { x: k.between(-0.6, 0.6), y: -k.between(0.12, 0.25), z: k.between(-0.35, 0.35), color: k.pick(["#c79a5e", "#d9c39a", "#a86f48"]), rough: 0.05 });
    fibres(k, 0.65, 0.75, 22);
  },
  bughotel(k) {
    posts(k, [[-0.3, 0], [0.3, 0]], 0.5, 0.045); // prettier-ignore
    fibres(k, 0.4, 0.3, 5);
  },
  birdhouse: (k) => posts(k, [[0, 0]], 0.75, 0.05),
  birdbath: (k) => posts(k, [[0, 0]], 0.3, 0.16),
  bench: (k) => posts(k, FOUR(0.5, 0.15), 0.35, 0.045),
  sign: (k) => posts(k, FOUR(0.4, 0.02).slice(0, 2), 0.6, 0.045),
  seedbank: (k) => posts(k, FOUR(0.38, 0.22), 0.3, 0.045),
  kitchen: (k) => posts(k, FOUR(0.75, 0.55), 0.55, 0.075),
  arch(k) {
    posts(k, FOUR(0.55, 0.12), 0.45, 0.035);
    for (const x of [-0.55, 0.55]) k.at({ x }, () => roots(k, { count: 4, long: 1.3, thick: 0.03 }));
  },
  herbspiral(k) {
    for (let i = 0; i < 16; i++) k.lump(0.1, 0.07, 0.09, { x: Math.cos(i * 0.4) * 0.5, y: -0.05, z: Math.sin(i * 0.4) * 0.5, color: "#8b8478", rough: 0.25, rows: 3, sides: 6 });
    fibres(k, 0.45, 0.65, 18);
  },
  greenhouse(k) {
    posts(k, FOUR(0.62, 0.42), 0.35, 0.05);
    fibres(k, 0.5, 0.7, 14);
  },
  appletree: (k) => roots(k, { count: 7, long: 2.1, thick: 0.075, forks: 2, flat: 0.95, droop: 0.35 }),
  crop_potato(k, stage) {
    for (let i = 0; i < 2 + stage * 4; i++) k.lump(0.05 + stage * 0.022, 0.042 + stage * 0.016, 0.045 + stage * 0.018, { x: k.between(-0.45, 0.45), y: -k.between(0.14, 0.42), z: k.between(-0.3, 0.3), ry: k.rnd() * 3, color: k.pick(["#d2a765", "#c4965a", "#dfbd80"]), rough: 0.12 });
    fibres(k, 0.4, 0.5, 12);
  },
  crop_root(k, stage) {
    for (let i = 0; i < 9; i++) {
      const x = -0.4 + (i % 3) * 0.4,
        z = -0.28 + Math.floor(i / 3) * 0.28,
        l = 0.16 + stage * 0.17;
      k.pole([x, 0.02, z], [x + k.between(-0.03, 0.03), -l * k.between(0.8, 1.15), z], 0.03 + stage * 0.017, 0.004, { color: k.pick(["#e2742c", "#dc6526", "#b8405e"]), sides: 8 });
      root(k, [x, -l * 0.8, z], [0, -1, 0], 0.3, 0.006, { forks: 0, sides: 3 });
    }
  },
  crop: (k, stage) => fibres(k, 0.4, 0.35 + stage * 0.2, 10 + stage * 5),
};
const REACH = { appletree: 1.1, hugel: 0.7, arch: 0.8, compost: 0.4, mulch: 0.35 }; // how deep its threads begin

export class Under {
  constructor({ still = false } = {}) {
    this.still = still;
    this.scene = new Scene();
    this.stuff = solidMaterial();
    this.living = solidMaterial(true);
    this.shapes = new Map();
    this.items = new Map();
    this.holder = new Group();
    this.scene.add(this.holder);
    const roof = new PlaneGeometry(30, 24, 60, 48);
    roof.rotateX(Math.PI / 2);
    const p = roof.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, 0.12 - (fbm(p.getX(i) * 0.7, p.getZ(i) * 0.7, 3) - 0.3) * 0.5);
    roof.computeVertexNormals();
    this.roof = soilMaterial(true);
    this.wall = soilMaterial(false);
    this.scene.add(new Mesh(roof, this.roof));
    const round = new CylinderGeometry(12.5, 10.5, DEEP + 0.6, 64, 14, true);
    round.translate(0, -DEEP / 2, 0);
    round.scale(1, 1, 0.8);
    const q = round.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const a = Math.atan2(q.getX(i), q.getZ(i)),
        k = 1 + (fbm(Math.cos(a) * 3 + 7, q.getY(i) * 1.1 + Math.sin(a) * 3, 3) - 0.5) * 0.3;
      q.setX(i, q.getX(i) * k);
      q.setZ(i, q.getZ(i) * k);
    }
    round.computeVertexNormals();
    this.scene.add(new Mesh(round, this.wall));
    const bed = new PlaneGeometry(30, 24, 20, 16);
    bed.rotateX(-Math.PI / 2);
    bed.translate(0, -DEEP - 0.05, 0);
    const rock = soilMaterial(false);
    rock.side = DoubleSide;
    this.scene.add(new Mesh(bed, rock));
    const k = new Kit(77);
    // the rock below, the stones between and the roots of the old cherry
    for (let i = 0; i < 90; i++) {
      const a = k.rnd() * 6.283,
        r = 1 + Math.sqrt(k.rnd()) * 10,
        s = k.between(0.35, 1.2);
      k.lump(s * 1.3, s * 0.7, s, { x: Math.cos(a) * r, y: -DEEP + k.between(-0.35, 0.1), z: Math.sin(a) * r * 0.8, ry: k.rnd() * 3, color: k.pick(["#4a4644", "#3f3d3e", "#5a534c"]), rough: 0.3, rows: 5, sides: 8 });
    }
    for (let i = 0; i < 46; i++) {
      const a = k.rnd() * 6.283,
        r = 5.5 + k.rnd() * 5,
        s = k.between(0.07, 0.3);
      k.lump(s * 1.25, s * 0.8, s, { x: Math.cos(a) * r, y: -k.between(0.2, 3.2), z: Math.sin(a) * r * 0.8, ry: k.rnd() * 3, color: k.pick(["#8d8171", "#6b6259", "#a08c6e"]), rough: 0.25, rows: 4, sides: 7 });
    }
    k.at({ x: TREE.x, z: TREE.z }, () => {
      k.lump(0.5, 0.35, 0.5, { y: 0, color: "#a98358", rough: 0.3 });
      roots(k, { count: 9, long: 3.5, thick: 0.15, spread: 0.3, flat: 1.15, forks: 2, droop: 0.24 });
    });
    this.scene.add(new Mesh(k.geometry(), this.stuff));
    this.threads = new Mesh(new BufferGeometry(), threadMaterial());
    this.threads.frustumCulled = false;
    this.scene.add(this.threads);
    this.scene.add(specks(150, (r) => [(r() - 0.5) * 15, -r() * 3.6, (r() - 0.5) * 11], 26, "#8f7a4a", false));
    this.rainAt = specks(70, (r) => [(r() - 0.5) * 0.9, -0.1, (r() - 0.5) * 0.9], 62, "#4aa6d8", true);
    this.scene.add(this.rainAt);
    const w = new Kit(4),
      ring = [];
    for (let i = 0; i <= 16; i++) ring.push([-0.24 + i * 0.03, 0, 0]);
    for (let i = 0; i < 16; i++) {
      const fat = (t) => 0.026 * Math.pow(Math.sin(Math.PI * clamp(t * 0.94 + 0.03)), 0.45);
      w.pole(ring[i], ring[i + 1], fat(i / 16), fat((i + 1) / 16), { color: i > 9 && i < 13 ? "#e6a08c" : "#c97a6a", sides: 7, caps: false, vary: 0.02 });
    }
    this.worm = w.geometry();
    // a queen bumblebee asleep in her chamber: next year's whole colony
    const b = new Kit(6);
    b.lump(0.26, 0.2, 0.24, { color: "#5a3c20", rough: 0.2, rows: 6, sides: 10, half: true });
    b.at({ y: 0.02, z: 0.06, ry: 0.7, s: 2.1 }, () => SHAPES.bee(b));
    this.queen = new Mesh(b.geometry(), this.stuff);
    this.scene.add(this.queen);
    this.worms = [];
  }
  shape(type, stage) {
    const key = type + stage;
    if (!this.shapes.has(key)) {
      const k = new Kit(seedOf(key));
      (UNDER[type] || (type.startsWith("crop") ? UNDER.crop : UNDER.sign))(k, stage);
      this.shapes.set(key, k.geometry());
    }
    return this.shapes.get(key);
  }
  // at: Map(id → element with x, z in metres); pairs: who helps whom; seekers: who could, but stands too far
  set(at, pairs, seekers, health, season) {
    const seen = new Set();
    for (const p of at.values()) {
      seen.add(p.id);
      const stage = p.type.startsWith("crop") ? clamp(p.stage || 0, 0, 2) : 0,
        key = p.type + stage;
      let m = this.items.get(p.id);
      if (!m) {
        m = new Mesh(this.shape(p.type, stage), this.stuff);
        m.rotation.y = seedOf(p.id) % 6;
        this.items.set(p.id, m);
        this.holder.add(m);
      } else m.geometry = this.shape(p.type, stage);
      m.key = key;
      m.position.set(p.x, 0, p.z);
      const grown = p.type === "appletree" && p.grown != null ? 0.4 + 0.6 * clamp(p.grown) : 1;
      m.scale.setScalar(grown);
    }
    for (const [id, m] of this.items)
      if (!seen.has(id)) {
        this.holder.remove(m);
        this.items.delete(id);
      }
    const barrel = [...at.values()].find((p) => p.type === "rain");
    this.rainAt.visible = !!barrel;
    if (barrel) this.rainAt.position.set(barrel.x, 0, barrel.z);
    const bed = season === "Winter" && [...at.values()].find((p) => ["mulch", "bughotel", "hugel", "pollinator"].includes(p.type));
    this.queen.visible = !!bed;
    if (bed) this.queen.position.set(bed.x + 0.5, -0.8, bed.z + 0.75);
    this.wall.uniforms.uLife.value = this.roof.uniforms.uLife.value = clamp(health);
    this.roof.uniforms.uFrost.value = season === "Winter" ? 1 : 0;
    this.weave([...at.values()], pairs, seekers, clamp(health));
    this.crawl([...at.values()], clamp(health), season);
  }
  weave(list, pairs, seekers, life) {
    const p = [],
      s = [],
      c = [],
      r = [],
      index = [];
    const line = (points, tone, seed, reach, strength) => {
      const n = points.length,
        base = p.length / 3;
      for (let i = 0; i < n; i++) {
        const a = points[Math.max(0, i - 1)],
          b = points[Math.min(n - 1, i + 1)];
        for (const edge of [-1, 1]) {
          p.push(...points[i]);
          s.push(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
          c.push(...tone);
          r.push(i / (n - 1), seed, reach, edge * strength);
        }
        if (i < n - 1) index.push(base + i * 2, base + i * 2 + 1, base + i * 2 + 2, base + i * 2 + 1, base + i * 2 + 3, base + i * 2 + 2);
      }
    };
    const wander = (a, b, rnd, sag, loose, n = 26) => {
      const f = [rnd() * 6, rnd() * 6, rnd() * 6, 2 + rnd() * 3];
      return Array.from({ length: n }, (_, i) => {
        const t = i / (n - 1),
          e = Math.sin(Math.PI * t);
        return [
          lerp(a[0], b[0], t) + Math.sin(t * f[3] * 3 + f[0]) * loose * e,
          lerp(a[1], b[1], t) - sag * e + Math.sin(t * f[3] * 4 + f[1]) * loose * 0.6 * e,
          lerp(a[2], b[2], t) + Math.sin(t * f[3] * 2.6 + f[2]) * loose * e,
        ];
      });
    };
    const foot = (q, rnd) => [q.x + (rnd() - 0.5) * 0.7, -(REACH[q.type] || 0.25) - rnd() * 0.45, q.z + (rnd() - 0.5) * 0.55];
    const pale = [0.95, 0.85, 0.62];
    for (const q of list) {
      // its own web, richer in a living soil
      const rnd = random(seedOf(q.id) + 3),
        many = Math.round(5 + life * 13);
      for (let i = 0; i < many; i++) {
        const a = rnd() * 6.283,
          l = 0.5 + rnd() * (0.6 + life);
        line(wander(foot(q, rnd), [q.x + Math.cos(a) * l, -0.3 - rnd() * 1.1, q.z + Math.sin(a) * l], rnd, 0.12, 0.12, 12), pale, rnd(), -1, 0.32);
      }
    }
    const tone = (help) => new Color(HELP_COLOR[help] || "#e0b45c").toArray();
    for (const l of pairs) {
      const rnd = random(seedOf(l.a.id + l.b.id));
      for (let i = 0; i < 9; i++) line(wander(foot(l.a, rnd), foot(l.b, rnd), rnd, 0.3 + rnd() * 0.55, 0.2), tone(l.help), rnd(), 1, i < 3 ? 1.5 : 0.7);
    }
    for (const l of seekers) {
      const rnd = random(seedOf(l.a.id + l.b.id) + 1);
      for (const [a, b] of [
        [l.a, l.b],
        [l.b, l.a],
      ])
        for (let i = 0; i < 4; i++) {
          const from = foot(a, rnd),
            to = foot(b, rnd);
          line(wander(from, [lerp(from[0], to[0], 0.42), from[1] - 0.2, lerp(from[2], to[2], 0.42)], rnd, 0.25, 0.16, 20), pale, rnd(), -1, 1.1);
        }
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
    g.setAttribute("aSide", new BufferAttribute(new Float32Array(s), 3));
    g.setAttribute("color", new BufferAttribute(new Float32Array(c), 3));
    g.setAttribute("aRun", new BufferAttribute(new Float32Array(r), 4));
    g.setIndex(index);
    this.threads.geometry.dispose();
    this.threads.geometry = g;
    this.threads.visible = p.length > 0;
  }
  crawl(list, life, season) {
    const many = Math.round(2 + life * 8);
    while (this.worms.length < many) {
      const m = new Mesh(this.worm, this.living);
      this.worms.push(m);
      this.scene.add(m);
    }
    const homes = list.filter((p) => ["compost", "mulch", "hugel"].includes(p.type)),
      rnd = random(31);
    this.worms.forEach((m, i) => {
      m.visible = i < many;
      const home = homes.length && i % 3 ? homes[i % homes.length] : null,
        low = season === "Winter" ? 1.4 : 0.35;
      m.home = [home ? home.x + (rnd() - 0.5) * 1.6 : (rnd() - 0.5) * 11, -low - rnd() * 1.1, home ? home.z + (rnd() - 0.5) * 1.2 : (rnd() - 0.4) * 7];
      m.luck = rnd() * 6.28;
      m.scale.setScalar(0.6 + rnd() * 0.35);
    });
    this.move(0);
  }
  move(time) {
    for (const m of this.worms) {
      const t = time * 0.05 + m.luck,
        x = Math.sin(t) * 0.7,
        y = Math.sin(t * 2) * 0.12;
      m.position.set(m.home[0] + x, m.home[1] + y, m.home[2] + Math.cos(t * 0.7) * 0.4);
      m.rotation.set(0, Math.atan2(Math.sin(t * 0.7) * 0.28, Math.cos(t) * 0.7), Math.cos(t * 2) * 0.3);
    }
  }
  grow(k) {
    this.threads.material.uniforms.uGrow.value = k * 1.15;
  }
  dispose() {
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
    this.shapes.forEach((g) => g.dispose());
    this.worm.dispose();
  }
}
