// The living soil. What the player builds decides what the ground looks like: around
// every element the bare earth turns dark and then green, mulch leaves its cover, and
// two neighbours that help each other close the gap between them. Nothing here is a
// rule of the game; it only shows where care has reached.
import { BufferAttribute, DataTexture, LinearFilter, Mesh, MeshLambertMaterial, PlaneGeometry, RGBAFormat } from "three";
import { GATE, HAZE, LAND, TREE, U, clamp, fbm, height, noise, smooth, toWorld } from "./core.js";

const W = 112,
  H = 88;
// how far and how strongly each element brings the soil to life
const CARE = {
  compost: [1.5, 0.75],
  mulch: [1.5, 0.8],
  hugel: [1.6, 0.9],
  rain: [1.7, 0.8],
  birdbath: [1.4, 0.7],
  pollinator: [1.9, 1],
  herbspiral: [1.6, 0.85],
  greenhouse: [1.4, 0.6],
  arch: [1.5, 0.8],
  appletree: [1.9, 0.95],
  bughotel: [1.4, 0.75],
  birdhouse: [1.3, 0.7],
  bench: [1, 0.4],
  sign: [1, 0.4],
  seedbank: [1.2, 0.6],
  kitchen: [1.1, 0.35],
};
// the foot of each element, kept free of grass
const FOOT = { greenhouse: 0.7, kitchen: 0.75, hugel: 0.62, compost: 0.5, mulch: 0.55, seedbank: 0.35, herbspiral: 0.6 };

export function pathAmount(x, z) {
  // trodden ways: from the gate past the tree to where the player stands
  const way = (ax, az, bx, bz, bend) => {
    const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)),
      px = ax + (bx - ax) * t + Math.sin(t * Math.PI) * bend,
      pz = az + (bz - az) * t;
    return Math.hypot(x - px, z - pz);
  };
  const d =
    Math.min(way(GATE.x, GATE.z - 1.6, 0.4, 8.5, -1.7), way(-2.6, -2, 6.6, -5.6, 0.4) + 0.12) + (fbm(x * 1.7, z * 1.7, 2) - 0.5) * 0.5;
  return 1 - smooth(0.16, 0.62, d);
}

export class Soil {
  constructor() {
    this.now = new Float32Array(W * H * 4);
    this.aim = new Float32Array(W * H * 4);
    this.data = new Uint8Array(W * H * 4);
    this.base = new Float32Array(W * H * 2);
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const [x, z] = this.place(i, j),
          ragged = (fbm(x * 0.55 + 4, z * 0.55, 3) - 0.5) * 2.6;
        // outside the worked plot the meadow never went away
        const out = Math.max(
          smooth(6.3, 8.1, Math.abs(x) + ragged * 0.6),
          smooth(4.6, 6.2, -z + ragged * 0.6),
          smooth(5.1, 6.9, z + ragged * 0.5),
        );
        const tree = 1 - smooth(0.6, 1.5, Math.hypot(x - TREE.x, z - TREE.z));
        this.base[(j * W + i) * 2] = Math.max(
          out * (0.72 + fbm(x, z, 2) * 0.4),
          tree * 0.75,
          smooth(0.62, 0.86, fbm(x * 0.9 - 7, z * 0.9 + 2, 3)) * 0.34,
        );
        this.base[(j * W + i) * 2 + 1] = pathAmount(x, z);
      }
    this.texture = new DataTexture(this.data, W, H, RGBAFormat);
    this.texture.minFilter = this.texture.magFilter = LinearFilter;
    U.uSoil.value = this.texture;
    this.set([], [], 0);
    this.settle();
  }
  place(i, j) {
    return [(((i + 0.5) / W) * 2 - 1) * LAND.x, (((j + 0.5) / H) * 2 - 1) * LAND.z];
  }
  // placed: [{type, x, z}], links: [[a, b]], health 0–1
  set(placed, links, health) {
    const aim = this.aim;
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const n = j * W + i,
          [x, z] = this.place(i, j);
        let green = this.base[n * 2],
          straw = 0,
          foot = 0,
          rich = 0;
        const path = this.base[n * 2 + 1];
        green = Math.max(green, health * 0.62 * (0.45 + noise(x * 0.8, z * 0.8) * 0.8));
        for (const p of placed) {
          const d = Math.hypot(x - p.x, z - p.z);
          if (d > 2.6) continue;
          const crop = p.type.startsWith("crop_"),
            [reach, power] = CARE[p.type] || [1.25, 0.6],
            k = 1 - smooth(reach * 0.35, reach, d + (noise(x * 2.2, z * 2.2) - 0.5) * 0.7);
          green = 1 - (1 - green) * (1 - k * power);
          rich = Math.max(rich, 1 - smooth(0.5, 1.15, d));
          if (p.type === "mulch") straw = Math.max(straw, 1 - smooth(0.5, 1.35, d + (noise(x * 3, z * 3) - 0.5) * 0.5));
          foot = Math.max(foot, 1 - smooth((FOOT[p.type] || (crop ? 0.6 : 0.3)) * 0.8, (FOOT[p.type] || (crop ? 0.6 : 0.3)) * 1.25, d));
        }
        for (const [a, b] of links) {
          const l2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1,
            t = clamp(((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / l2),
            d = Math.hypot(x - a.x - (b.x - a.x) * t, z - a.z - (b.z - a.z) * t);
          if (d < 1.2) green = 1 - (1 - green) * (1 - (1 - smooth(0.25, 1.05, d + (noise(x * 2, z * 2) - 0.5) * 0.4)) * 0.85);
        }
        aim[n * 4] = clamp(green * (1 - path * 0.88));
        aim[n * 4 + 1] = straw;
        aim[n * 4 + 2] = Math.max(foot, path * 0.55);
        aim[n * 4 + 3] = Math.max(rich, 0);
      }
    this.moving = true;
  }
  settle() {
    this.now.set(this.aim);
    this.write();
    this.moving = false;
  }
  step(dt) {
    if (!this.moving) return false;
    const k = 1 - Math.exp(-dt * 1.15);
    let far = 0;
    for (let i = 0; i < this.now.length; i++) {
      const d = this.aim[i] - this.now[i];
      this.now[i] += d * k;
      if (d > far || -d > far) far = Math.abs(d);
    }
    this.write();
    if (far < 0.006) this.moving = false;
    return true;
  }
  write() {
    for (let i = 0; i < this.now.length; i++) this.data[i] = this.now[i] * 255;
    this.texture.needsUpdate = true;
  }
}

export function makeGround(fine) {
  const wide = 74,
    deep = 62,
    geometry = new PlaneGeometry(wide, deep, fine ? 148 : 96, fine ? 124 : 80);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0, -11);
  const p = geometry.attributes.position;
  // more points where the player looks, fewer far away
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) / (wide / 2),
      z = (p.getZ(i) + 11) / (deep / 2);
    x = (Math.sign(x) * Math.pow(Math.abs(x), 1.5) * wide) / 2;
    z = p.getZ(i);
    p.setXYZ(i, x, height(x, z), z);
  }
  geometry.computeVertexNormals();
  const material = new MeshLambertMaterial({ color: 0xffffff });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWorld; varying vec3 vUp;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWorld = (modelMatrix * vec4(position, 1.)).xyz; vUp = normal;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWorld; varying vec3 vUp; uniform sampler2D uSoil, uGrain; uniform vec2 uLand; uniform float uSnow, uDry, uAutumn, uTime, uBlossom; uniform vec4 uHot;
        vec2 turned(vec2 p, float a) { return vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a)); }` + HAZE,
      )
      .replace(
        "#include <color_fragment>",
        `
        vec2 land = vWorld.xz / (uLand * 2.) + .5;
        float inside = step(0., land.x) * step(land.x, 1.) * step(0., land.y) * step(land.y, 1.);
        vec4 soil = mix(vec4(.88, 0., 0., 0.), texture2D(uSoil, land), inside);
        vec3 far = texture2D(uGrain, vWorld.xz * .061).rgb, mid = texture2D(uGrain, vWorld.xz * .23 + .3).rgb, close = texture2D(uGrain, turned(vWorld.xz, .62) * .57).rgb, tiny = texture2D(uGrain, turned(vWorld.xz, 1.9) * 1.31 + .17).rgb;
        float crumbs = close.g * .55 + tiny.g * .45;
        vec3 earth = mix(vec3(.105, .058, .031), vec3(.235, .142, .082), smoothstep(.32, .72, mid.r * .6 + crumbs * .5));
        earth *= .72 + .56 * smoothstep(.3, .7, crumbs);
        earth = mix(earth, earth * vec3(.5, .47, .46), soil.a * .75);
        float worn = soil.b * (1. - soil.a);
        earth = mix(earth, mix(vec3(.29, .195, .12), vec3(.40, .29, .185), crumbs), worn * .8);
        float stones = smoothstep(.71, .75, tiny.g) * smoothstep(.5, .6, close.g); earth = mix(earth, vec3(.36, .33, .28), stones * .7);
        vec3 grass = mix(vec3(.075, .125, .026), vec3(.17, .235, .052), smoothstep(.3, .7, close.g * .6 + mid.r * .45));
        grass = mix(grass, vec3(.215, .245, .068), smoothstep(.5, .75, far.r) * .55);
        grass = mix(grass, vec3(.27, .215, .085), uDry * (.45 + .4 * mid.r));
        float cover = smoothstep(.22, .72, soil.r + (mid.r - .5) * .55 + (crumbs - .5) * .42);
        vec3 land3 = mix(earth, grass, cover);
        float leaves = uAutumn * smoothstep(.56, .63, tiny.g * .65 + close.r * .4) * smoothstep(.36, .62, far.r + .12);
        land3 = mix(land3, mix(vec3(.42, .16, .03), vec3(.52, .30, .05), close.g), leaves * .8);
        float straw = smoothstep(.2, .65, soil.g + (crumbs - .5) * .9); land3 = mix(land3, mix(vec3(.21, .12, .045), vec3(.50, .335, .13), smoothstep(.35, .65, tiny.g)), straw);
        float petals = uBlossom * smoothstep(.70, .73, tiny.g) * (1. - smoothstep(1.2, 4.2, length(vWorld.xz - vec2(${TREE.x.toFixed(1)}, ${TREE.z.toFixed(1)})) + mid.r * 2.)); land3 = mix(land3, vec3(.85, .62, .68), petals);
        float drift = smoothstep(1.02 - uSnow * 1.15, 1.3 - uSnow * 1.0, mid.r * .55 + close.g * .3 + vUp.y * .33 - soil.a * .13 - worn * .16);
        vec3 snow = mix(vec3(.58, .66, .78), vec3(.78, .82, .87), close.r * .5 + tiny.r * .5);
        land3 = mix(land3, snow, drift * step(.01, uSnow));
        diffuseColor.rgb = land3;`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        { vec2 e = vec2(.03, 0.); float hx = texture2D(uGrain, turned(vWorld.xz + e, .62) * .57).g + texture2D(uGrain, turned(vWorld.xz + e, 1.9) * 1.31 + .17).g * .6, hz = texture2D(uGrain, turned(vWorld.xz + e.yx, .62) * .57).g + texture2D(uGrain, turned(vWorld.xz + e.yx, 1.9) * 1.31 + .17).g * .6, h0 = close.g + tiny.g * .6;
          normal = normalize(normal + mat3(viewMatrix) * vec3(h0 - hx, 0., h0 - hz) * mix(2.1, .7, max(uSnow, cover * .5))); }`,
      )
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        reflectedLight.directDiffuse += diffuseColor.rgb * gardenBounce(normal, .8);`,
      )
      .replace(
        "#include <opaque_fragment>",
        `
        if (uHot.w > .001) { float ring = length((vWorld.xz - uHot.xy) ); float w = fwidth(ring) + .012; outgoingLight += vec3(1., .72, .28) * uHot.w * (smoothstep(uHot.z + .05 + w, uHot.z + .02, ring) * smoothstep(uHot.z - .05 - w, uHot.z - .02, ring) * .55 + smoothstep(uHot.z, 0., ring) * .1); }
        outgoingLight = gardenHaze(outgoingLight, vWorld);
        #include <opaque_fragment>`,
      );
  };
  const mesh = new Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}
