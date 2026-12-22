// Light things that are not solid: water, glass, threads between neighbours, rings on
// the ground, weather, smoke, lamps.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from "three";
import { HAZE, U, clamp, height, random } from "./core.js";

const OUT = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";
const uniforms = (more) => ({ ...U, ...more });
export const skyUniforms = { uSkyTop: { value: new Color() }, uSkyLow: { value: new Color() } };

// ---- water that holds the sky ----
export function waterMaterial() {
  return new ShaderMaterial({
    uniforms: uniforms(skyUniforms),
    vertexShader:
      "varying vec3 vWorld; varying vec2 vAt; void main(){ vAt = uv * 2. - 1.; vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader:
      /* glsl */ `
      varying vec3 vWorld; varying vec2 vAt; uniform vec3 uSkyTop, uSkyLow, uSunTint; uniform float uTime, uSnow, uSunPower; uniform sampler2D uGrain;` +
      HAZE +
      /* glsl */ `
      void main(){
        float r = length(vAt); float t = uTime * .22;
        float wave = 0.; for (int i = 0; i < 2; i++) { float beat = fract(t + float(i) * .5); vec2 c = vec2(sin(floor(t + float(i) * .5) * 12.9 + float(i)), cos(floor(t + float(i) * .5) * 7.7)) * .32; float d = length(vAt - c); wave += sin((d - beat * 1.5) * 34.) * exp(-abs(d - beat * 1.5) * 9.) * (1. - beat); }
        vec2 g = texture2D(uGrain, vWorld.xz * .8 + uTime * .02).rg - .5;
        vec3 n = normalize(vec3(g.x * .16 + wave * vAt.x * .22, 1., g.y * .16 + wave * vAt.y * .22));
        vec3 view = normalize(cameraPosition - vWorld), mirror = reflect(-view, n);
        float fresnel = .08 + .92 * pow(1. - max(dot(view, n), 0.), 4.);
        vec3 sky = mix(uSkyLow, uSkyTop, smoothstep(0., .8, mirror.y));
        vec3 color = mix(vec3(.02, .06, .055), sky, clamp(fresnel + .22, 0., 1.));
        color += uSunTint * uSunPower * pow(max(dot(mirror, normalize(uSunDir)), 0.), 180.) * 1.6;
        color = mix(color, mix(vec3(.55, .68, .78), vec3(.9, .94, .98), texture2D(uGrain, vWorld.xz * 2.).g), clamp(uSnow * 1.1 - .1, 0., .92));
        color *= 1. - smoothstep(.86, 1., r) * .45;
        gl_FragColor = vec4(gardenHaze(color, vWorld), 1.);` +
      OUT +
      "}",
  });
}
export const waterDisc = (r) => {
  const g = new CircleGeometry(r, 28);
  g.rotateX(-Math.PI / 2);
  return g;
};

// ---- the panes of the greenhouse ----
export function glassMaterial() {
  return new ShaderMaterial({
    uniforms: uniforms(skyUniforms),
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader:
      "varying vec3 vWorld; varying vec3 vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader:
      "varying vec3 vWorld; varying vec3 vN; uniform vec3 uSkyTop, uSkyLow, uSunTint; uniform float uSunPower, uNight, uSnow; uniform sampler2D uGrain;" +
      HAZE +
      /* glsl */ `
      void main(){
        vec3 view = normalize(cameraPosition - vWorld), n = normalize(vN); n *= sign(dot(n, view)); vec3 mirror = reflect(-view, n);
        float f = .10 + .8 * pow(1. - max(dot(n, view), 0.), 3.); vec3 sky = mix(uSkyLow, uSkyTop, smoothstep(-.1, .7, mirror.y));
        float glint = pow(max(dot(mirror, normalize(uSunDir)), 0.), 40.); float streak = smoothstep(.55, .75, texture2D(uGrain, vec2(vWorld.x + vWorld.z, vWorld.y * 2.) * .22).r);
        vec3 color = sky + uSunTint * uSunPower * glint * .8; float a = clamp(f + streak * .07 + glint * .5, 0., .85);
        color = mix(color, vec3(1., .72, .36), uNight * .5); a = mix(a, .3, uNight * .55);
        float snow = uSnow * smoothstep(.25, .6, abs(n.y) * .9 + texture2D(uGrain, vWorld.xz * .9).r * .4); color = mix(color, vec3(.88, .92, .98), snow); a = mix(a, .9, snow * .8);
        gl_FragColor = vec4(gardenHaze(color, vWorld), a);` +
      OUT +
      "}",
  });
}
export function glassPanes({ w, d, h, roof, y }) {
  const x = w / 2,
    z = d / 2,
    p = [],
    quad = (...c) => {
      const [a, b, e, f] = c;
      p.push(...a, ...b, ...e, ...a, ...e, ...f);
    };
  for (const s of [-1, 1]) {
    quad([-x, y, s * z], [x, y, s * z], [x, h, s * z], [-x, h, s * z]);
    quad([-x, h, s * z], [x, h, s * z], [x, h + roof, 0], [-x, h + roof, 0]);
    quad([s * x, y, -z], [s * x, y, z], [s * x, h, z], [s * x, h, -z]);
    p.push(s * x, h, -z, s * x, h, z, s * x, h + roof, 0);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
  g.computeVertexNormals();
  return g;
}

// ---- threads: how neighbours help each other, drawn as light in the soil ----
export const HELP_COLOR = {
  water: "#58b9e8",
  nutrients: "#e08a3c",
  cover: "#e6c25a",
  shelter: "#8fd06a",
  pollination: "#f07fb0",
  learning: "#b39af0",
};
export class Threads {
  constructor() {
    this.material = new ShaderMaterial({
      uniforms: uniforms({ uGrowth: { value: 1 } }),
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: NormalBlending,
      vertexShader:
        "attribute vec4 aLine; attribute vec3 aTone; varying vec4 vLine; varying vec3 vTone; varying vec3 vWorld; void main(){ vLine = aLine; vTone = aTone; vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }",
      fragmentShader:
        "varying vec4 vLine; varying vec3 vTone; varying vec3 vWorld; uniform float uTime, uNight; uniform sampler2D uGrain;" +
        HAZE +
        /* glsl */ `
        void main(){
          float t = vLine.x, side = vLine.y, age = uTime - vLine.z, power = vLine.w; float grown = clamp(age / 1.5, 0., 1.); grown = 1. - pow(1. - grown, 3.);
          if (t > grown) discard; float line = exp(-side * side * 9.), core = exp(-side * side * 26.);
          float fresh = exp(-max(age - 1.2, 0.) * .32); float beat = fract(uTime * .19 - t * 1.0 + vLine.z * .37); float pulse = exp(-pow((beat - .5) * 11., 2.));
          float tip = smoothstep(.09, 0., grown - t) * step(grown, .999); float ends = smoothstep(0., .07, t) * smoothstep(1., .93, t);
          float a = (line * (.34 + pulse * .5 + fresh * .25) + core * (.8 + pulse * .3)) * mix(.82, 1., power) * (1. + fresh * 1.1) + tip * line; vec3 c = mix(vTone, vec3(1., .96, .82), clamp(core * (.12 + pulse * .6) + tip, 0., .9)) * (1.15 + fresh * .5 + pulse * .35) * mix(1., .75, uNight);
          gl_FragColor = vec4(c, clamp(a * ends, 0., 1.));` +
        OUT +
        "}",
    });
    this.mesh = new Mesh(new BufferGeometry(), this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.born = new Map();
    this.key = "";
  }
  // links: [{id, a:{x,z}, b:{x,z}, help, strong}]
  set(links, time, still) {
    const key = links
      .map((l) => [l.id, l.a.x.toFixed(2), l.a.z.toFixed(2), l.b.x.toFixed(2), l.b.z.toFixed(2), l.strong ? 1 : 0].join())
      .join("|");
    if (key === this.key) return;
    this.key = key;
    const alive = new Set(),
      p = [],
      line = [],
      tone = [],
      index = [],
      c = new Color();
    links.forEach((l, n) => {
      alive.add(l.id);
      if (!this.born.has(l.id)) this.born.set(l.id, still ? time - 99 : time + n * 0.12);
      const born = this.born.get(l.id);
      c.set(HELP_COLOR[l.help] || HELP_COLOR.shelter);
      const dx = l.b.x - l.a.x,
        dz = l.b.z - l.a.z,
        len = Math.hypot(dx, dz) || 1,
        nx = -dz / len,
        nz = dx / len,
        strands = l.strong ? 3 : 2,
        steps = 26,
        bow = 0.16 + len * 0.05;
      for (let s = 0; s < strands; s++)
        for (let i = 0; i <= steps; i++) {
          const t = i / steps,
            off =
              Math.sin(t * Math.PI) * bow * (s - (strands - 1) / 2) * 1.1 + Math.sin(t * 9 + s * 2.1 + n) * 0.045 * Math.sin(t * Math.PI),
            x = l.a.x + dx * t + nx * off,
            z = l.a.z + dz * t + nz * off,
            w = (l.strong ? 0.17 : 0.13) * (s ? 0.8 : 1);
          for (const q of [-1, 1]) {
            p.push(x + nx * w * q, height(x, z) + 0.14 + Math.sin(t * Math.PI) * (0.34 + len * 0.09), z + nz * w * q);
            line.push(t, q, born + s * 0.12, l.strong ? 1 : 0);
            tone.push(c.r, c.g, c.b);
          }
          if (i < steps) {
            const a = p.length / 3 - 2;
            index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
          }
        }
    });
    this.born.forEach((_, id) => {
      if (!alive.has(id)) this.born.delete(id);
    });
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
    g.setAttribute("aLine", new BufferAttribute(new Float32Array(line), 4));
    g.setAttribute("aTone", new BufferAttribute(new Float32Array(tone), 3));
    g.setIndex(index);
    this.mesh.geometry.dispose();
    this.mesh.geometry = g;
    this.mesh.visible = links.length > 0;
  }
}

// ---- rings on the ground: how far a neighbour reaches ----
export class Rings {
  constructor() {
    this.material = new ShaderMaterial({
      uniforms: uniforms({}),
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      vertexShader:
        "attribute vec3 aRing; varying vec3 vRing; void main(){ vRing = aRing; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }",
      fragmentShader:
        "varying vec3 vRing; uniform float uTime; void main(){ float dash = smoothstep(.36, .44, abs(fract(vRing.x * 22. + uTime * .06) - .5)); float edge = smoothstep(1., .82, abs(vRing.y)); vec3 c = mix(vec3(1., .74, .3), vec3(1., .93, .7), vRing.z); gl_FragColor = vec4(c * 1.15, vRing.z < .5 ? edge * mix(.85, .12, dash) : edge);" +
        OUT +
        "}",
    });
    this.mesh = new Mesh(new BufferGeometry(), this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
    this.key = "";
  }
  set(rings) {
    const key = rings.map((r) => [r.x.toFixed(2), r.z.toFixed(2), r.r, r.solid ? 1 : 0].join()).join("|");
    if (key === this.key) return;
    this.key = key;
    const p = [],
      ring = [],
      index = [],
      n = 80;
    rings.forEach((r) => {
      const wide = r.solid ? 0.03 : 0.038;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        for (const s of [-1, 1]) {
          const x = r.x + Math.cos(a) * (r.r + s * wide),
            z = r.z + Math.sin(a) * (r.r + s * wide);
          p.push(x, height(x, z) + 0.05, z);
          ring.push(i / n, s, r.solid ? 1 : 0);
        }
        if (i < n) {
          const b = p.length / 3 - 2;
          index.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
      }
    });
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
    g.setAttribute("aRing", new BufferAttribute(new Float32Array(ring), 3));
    g.setIndex(index);
    this.mesh.geometry.dispose();
    this.mesh.geometry = g;
    this.mesh.visible = rings.length > 0;
  }
}

// ---- weather ----
const AIR = {
  petal: { count: 150, size: 0.085, box: [17, 5.4, 13], fall: 0.42, drift: 0.55 },
  leaf: { count: 170, size: 0.13, box: [18, 5.6, 14], fall: 0.6, drift: 0.8 },
  snow: { count: 900, size: 0.04, box: [20, 7, 16], fall: 0.72, drift: 0.35 },
  rain: { count: 700, size: 0.011, box: [20, 8, 16], fall: 9.5, drift: 0 },
  mote: { count: 130, size: 0.03, box: [16, 2.3, 12], fall: -0.04, drift: 0.5 },
};
const KIND = { petal: 0, leaf: 1, snow: 2, rain: 3, mote: 4 };
export class Air {
  constructor(kind, share = 1) {
    const a = AIR[kind],
      count = Math.round(a.count * share),
      g = new InstancedBufferGeometry(),
      quad = new PlaneGeometry(1, 1),
      rnd = random(kind.length * 97),
      seeds = new Float32Array(count * 4);
    g.index = quad.index;
    g.attributes.position = quad.attributes.position;
    g.attributes.uv = quad.attributes.uv;
    for (let i = 0; i < seeds.length; i++) seeds[i] = rnd();
    g.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 4));
    g.instanceCount = count;
    this.amount = { value: 0 };
    this.goal = 0;
    const material = new ShaderMaterial({
      uniforms: uniforms({
        uAmount: this.amount,
        uBox: { value: new Vector3(...a.box) },
        uFall: { value: a.fall },
        uDrift: { value: a.drift },
        uSize: { value: a.size },
      }),
      defines: { KIND: KIND[kind] },
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: kind === "mote" ? AdditiveBlending : NormalBlending,
      vertexShader: /* glsl */ `
        attribute vec4 aSeed; varying vec2 vAt; varying float vLuck; varying float vShow; uniform float uTime, uAmount, uFall, uDrift, uSize; uniform vec3 uBox;
        void main(){
          vAt = uv * 2. - 1.; vLuck = aSeed.w; vec3 at = aSeed.xyz * uBox; float pace = .7 + aSeed.w * .6;
          at.y -= uTime * uFall * pace; at.x += uTime * uDrift * .5 * pace + sin(uTime * .9 * pace + aSeed.z * 30.) * uDrift * .5; at.z += cos(uTime * .7 * pace + aSeed.x * 30.) * uDrift * .4; at = mod(at, uBox); vShow = smoothstep(0., .35, at.y) * smoothstep(uBox.y, uBox.y * .82, at.y) * step(aSeed.w, uAmount * 1.001);
          at += vec3(-uBox.x * .5, -.1, -uBox.z * .5 - .4); vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); float s = uSize * (.65 + aSeed.y * .7) * step(.001, vShow);
          #if KIND < 2
            float a = uTime * (1.4 + aSeed.x * 2.) + aSeed.y * 20., b = uTime * (.9 + aSeed.z) + aSeed.w * 9.; vec3 u = vec3(cos(a), sin(b) * .5, sin(a)), v = normalize(vec3(-sin(b), cos(b), sin(a) * .6)); at += (u * position.x + v * position.y * .72) * s;
          #elif KIND == 3
            at += right * position.x * s + vec3(.03, 1., 0.) * position.y * .42;
          #else
            at += (right * position.x + up * position.y) * s;
          #endif
          gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.);
        }`,
      fragmentShader:
        /* glsl */ `
        varying vec2 vAt; varying float vLuck; varying float vShow; uniform float uNight, uTime, uSunPower; uniform vec3 uSunTint;
        void main(){
          float r = length(vAt), a; vec3 c;
          #if KIND == 0
            a = step(length(vec2(vAt.x * 1.35, vAt.y)) , .95); c = mix(vec3(.96, .72, .80), vec3(1., .90, .93), vLuck) * mix(1., .4, uNight);
          #elif KIND == 1
            a = step(abs(vAt.y) + pow(abs(vAt.x), 1.7) * .9, .85); c = mix(vec3(.62, .19, .03), vec3(.84, .52, .10), vLuck) * (.7 + .3 * smoothstep(.0, .12, abs(vAt.y))) * mix(1., .35, uNight);
          #elif KIND == 2
            a = smoothstep(1., .35, r) * .92; c = vec3(.94, .97, 1.) * mix(1., .5, uNight);
          #elif KIND == 3
            a = (1. - abs(vAt.x)) * smoothstep(1., .2, abs(vAt.y)) * .34; c = vec3(.78, .87, .96) * mix(1., .5, uNight);
          #else
            float blink = pow(.5 + .5 * sin(uTime * (.8 + vLuck) + vLuck * 40.), mix(1., 4., uNight)); a = exp(-r * r * 5.) * mix(.34, 1.3, uNight) * blink; c = mix(uSunTint * 1.1, vec3(1.3, 1.5, .4), uNight);
          #endif
          gl_FragColor = vec4(c, a * vShow); if (gl_FragColor.a < .01) discard;` +
        OUT +
        "}",
    });
    this.mesh = new Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
  }
  step(dt, still) {
    const k = still ? 1 : 1 - Math.exp(-dt * 0.9);
    this.amount.value += (this.goal - this.amount.value) * k;
    this.mesh.visible = this.amount.value > 0.01;
  }
}

// ---- smoke and steam ----
export class Puffs {
  constructor(max = 90) {
    const g = new InstancedBufferGeometry(),
      quad = new PlaneGeometry(1, 1);
    g.index = quad.index;
    g.attributes.position = quad.attributes.position;
    g.attributes.uv = quad.attributes.uv;
    this.from = new InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.how = new InstancedBufferAttribute(new Float32Array(max * 4), 4);
    g.setAttribute("aFrom", this.from);
    g.setAttribute("aHow", this.how);
    g.instanceCount = 0;
    this.max = max;
    this.geometry = g;
    this.mesh = new Mesh(
      g,
      new ShaderMaterial({
        uniforms: uniforms({}),
        transparent: true,
        depthWrite: false,
        vertexShader:
          "attribute vec4 aFrom; attribute vec4 aHow; varying vec2 vAt; varying float vAge; varying float vThick; varying vec3 vWorld; uniform float uTime; void main(){ vAt = uv * 2. - 1.; vAge = fract(uTime * aHow.y + aFrom.w); vThick = aHow.w; vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec3 at = aFrom.xyz + vec3(sin(aFrom.w * 20. + vAge * 3.) * .3 + vAge * 1.1, vAge * aHow.z / aHow.x, cos(aFrom.w * 31. + vAge * 2.) * .25) * aHow.x; at += (right * position.x + up * position.y) * aHow.x * (.45 + vAge * 1.5); vWorld = at; gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.); }",
        fragmentShader:
          "varying vec2 vAt; varying float vAge; varying float vThick; varying vec3 vWorld; uniform float uNight; uniform sampler2D uGrain;" +
          HAZE +
          "void main(){ float r = length(vAt) + (texture2D(uGrain, vAt * .16 + vAge * .3).r - .5) * .9; float a = smoothstep(1., .1, r) * smoothstep(0., .15, vAge) * (1. - vAge) * vThick; gl_FragColor = vec4(gardenHaze(mix(vec3(.9, .9, .88), vec3(.32, .36, .46), uNight), vWorld), a);" +
          OUT +
          "}",
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
  }
  // from: [{x, y, z, size, pace, rise, thick, n}]
  set(sources) {
    let i = 0;
    const rnd = random(4);
    for (const s of sources)
      for (let j = 0; j < s.n && i < this.max; j++, i++) {
        this.from.setXYZW(i, s.x, s.y, s.z, (j + rnd() * 0.4) / s.n);
        this.how.setXYZW(i, s.size, s.pace, s.rise, s.thick);
      }
    this.geometry.instanceCount = i;
    this.from.needsUpdate = this.how.needsUpdate = true;
    this.mesh.visible = i > 0;
  }
}

// ---- lamps, embers and the glow of something ready ----
export class Glows {
  constructor(max = 80) {
    const g = new InstancedBufferGeometry(),
      quad = new PlaneGeometry(1, 1);
    g.index = quad.index;
    g.attributes.position = quad.attributes.position;
    g.attributes.uv = quad.attributes.uv;
    this.at = new InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.tone = new InstancedBufferAttribute(new Float32Array(max * 4), 4);
    g.setAttribute("aAt", this.at);
    g.setAttribute("aTone", this.tone);
    g.instanceCount = 0;
    this.max = max;
    this.geometry = g;
    this.mesh = new Mesh(
      g,
      new ShaderMaterial({
        uniforms: uniforms({}),
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        // aTone.w: 0 a lamp (only at night), 1 a lamp's pool of light on the ground, 2 fire, 3 ready to pick (on the ground)
        vertexShader:
          "attribute vec4 aAt; attribute vec4 aTone; varying vec2 vAt; varying vec4 vTone; uniform float uTime, uNight; void main(){ vAt = uv * 2. - 1.; vTone = aTone; float k = aTone.w; float on = k < 1.5 ? uNight : k < 2.5 ? .55 + .3 * uNight : .8 + .2 * sin(uTime * 2.4 + aAt.x); if (k > 1.5 && k < 2.5) on *= .82 + .18 * sin(uTime * 11. + aAt.x * 9.) * sin(uTime * 7.3); vTone.rgb *= on; vec3 at = aAt.xyz; if ((k > .5 && k < 1.5) || k > 2.5) at += vec3(position.x, 0., -position.y) * aAt.w; else { vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); at += (right * position.x + up * position.y) * aAt.w; at += normalize(cameraPosition - at) * .16; } gl_Position = projectionMatrix * viewMatrix * vec4(at, on < .02 ? 0. : 1.); }",
        fragmentShader:
          "varying vec2 vAt; varying vec4 vTone; void main(){ float r = length(vAt); float a = exp(-r * r * 4.5) * smoothstep(1., .7, r); gl_FragColor = vec4(vTone.rgb, a);" +
          OUT +
          "}",
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }
  set(list) {
    const n = Math.min(this.max, list.length);
    for (let i = 0; i < n; i++) {
      const g = list[i];
      this.at.setXYZW(i, g.x, g.y, g.z, g.size);
      this.tone.setXYZW(i, ...g.tone, g.kind);
    }
    this.geometry.instanceCount = n;
    this.at.needsUpdate = this.tone.needsUpdate = true;
    this.mesh.visible = n > 0;
  }
}
