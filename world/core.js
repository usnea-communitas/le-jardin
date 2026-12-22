// The spatial garden's common ground: measures, chance, the shape of the land and
// the light every material shares. The plot's percent (x 0–100, y 0–100, the rules'
// own measure) becomes metres here: 14 m wide and 10 m deep, so a step to the side
// counts 1.4 times more, exactly as lib/relationships.js measures distance.
import { Color, DoubleSide, FrontSide, MeshDepthMaterial, MeshLambertMaterial, Vector2, Vector3, Vector4 } from "three";

export const PLOT = Object.freeze({ w: 14, d: 10 });
// The painted ground: what the soil map covers, in metres around the centre.
export const LAND = Object.freeze({ x: 14, z: 11 });
export const TREE = Object.freeze({ x: -0.1, z: -4.35 });
export const GATE = Object.freeze({ x: -4.9, z: -6.35 });

export const toWorld = (x, y) => ({ x: ((x - 50) * PLOT.w) / 100, z: ((y - 50) * PLOT.d) / 100 });
export const toPlot = (x, z) => ({ x: (x * 100) / PLOT.w + 50, y: (z * 100) / PLOT.d + 50 });

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// The same garden is drawn the same way every time: chance comes from a seed.
export function random(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function seedOf(text) {
  let h = 2166136261;
  for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

function cell(ix, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x, z) {
  const ix = Math.floor(x),
    iz = Math.floor(z),
    fx = x - ix,
    fz = z - iz;
  const u = fx * fx * (3 - 2 * fx),
    v = fz * fz * (3 - 2 * fz);
  return lerp(lerp(cell(ix, iz), cell(ix + 1, iz), u), lerp(cell(ix, iz + 1), cell(ix + 1, iz + 1), u), v);
}
export function fbm(x, z, octaves = 4) {
  let sum = 0,
    amp = 0.5,
    total = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise(x, z) * amp;
    total += amp;
    amp *= 0.5;
    x = x * 2.03 + 17.1;
    z = z * 2.03 - 9.7;
  }
  return sum / total;
}

// The land: a gently uneven terrace above the valley of Menet.
export function height(x, z) {
  const bump = (fbm(x * 0.42 + 3, z * 0.42 + 8, 3) - 0.5) * 0.24;
  const sides = smooth(8.2, 13, Math.abs(x)) * (0.55 + fbm(x * 0.2, z * 0.2, 2) * 0.7);
  const back = z < -7.2 ? -Math.pow((-7.2 - z) * 0.17, 1.75) : 0;
  const front = z > 6.5 ? -0.05 * (z - 6.5) : 0;
  return bump + sides * smooth(-22, -9, z) + Math.max(-15, back) + front;
}

// Shared by every material, so one turn of the season or of the day reaches all.
export const U = {
  uTime: { value: 0 },
  uWind: { value: 1 },
  uSnow: { value: 0 }, // how much snow lies
  uLeaf: { value: 1 }, // leaves on the deciduous plants
  uBlossom: { value: 0 }, // spring blossom
  uFlower: { value: 1 }, // summer flowers and fruit
  uAutumn: { value: 0 }, // leaves turned
  uDry: { value: 0 }, // meadow gone pale
  uNight: { value: 0 }, // lamps and windows
  uSunDir: { value: new Vector3(-0.5, 0.5, -0.6) },
  uSunTint: { value: new Color(1, 0.8, 0.5) },
  uSunPower: { value: 1 },
  uBounce: { value: new Color(0.3, 0.28, 0.25) },
  uHaze: { value: new Color(0.8, 0.75, 0.6) },
  uHazeSun: { value: new Color(1, 0.8, 0.5) },
  uHazeDensity: { value: 0.012 },
  uHazeFrom: { value: 15 },
  uTreeFade: { value: 0 }, // the cherry lets the player see what stands behind it
  uSoil: { value: null }, // the living soil map (ground.js)
  uGrain: { value: null }, // a small noise picture
  uLand: { value: new Vector2(LAND.x, LAND.z) },
  uHot: { value: new Vector4(0, 0, 0, 0) },
};

export const HAZE = /* glsl */ `
uniform vec3 uHaze; uniform vec3 uHazeSun; uniform float uHazeDensity, uHazeFrom; uniform vec3 uSunDir;
uniform vec3 uBounce;
// light thrown back by the sky and the meadow in front, so what faces the player stays readable
vec3 gardenBounce(vec3 n, float more) { return uBounce * more * (.35 + .65 * clamp(dot(n, vec3(.23, .44, .87)) * .6 + .4, 0., 1.)); }
vec3 gardenHaze(vec3 color, vec3 world) {
  vec3 ray = world - cameraPosition; float far = length(ray); ray /= max(far, .001);
  float low = exp(-max(0., world.y + 4.) * .045);
  float amount = 1. - exp(-max(0., far - uHazeFrom) * uHazeDensity * mix(.4, 1., low));
  color = max(vec3(0.), mix(vec3(dot(color, vec3(.2126, .7152, .0722))), color, 1.06));
  float toSun = pow(clamp(dot(ray, normalize(uSunDir)), 0., 1.), 5.);
  return mix(color, mix(uHaze, uHazeSun, toSun * .85), clamp(amount, 0., .97));
}`;

// How a leaf, a flower or a fruit answers the season. `aLife` holds
//   x  what it is: 0 lasting, 1 leaf that falls, 2 spring blossom, 3 summer flower or fruit, 4 autumn fruit, 5 evergreen leaf
//   y  how much the wind moves it
//   z  its own chance (when it falls, how it turns)
//   w  1 a flower (only its petals take the colour), 2 a lamp or a window, 3 always without snow
const LIFE_VERTEX = /* glsl */ `
attribute vec4 aLife; varying vec4 vLife; varying vec3 vWorld; varying vec3 vUp;
uniform float uTime; uniform float uWind;
vec3 gardenSway(vec3 at, vec3 world, float amount) {
  float gust = sin(uTime * .55 + world.x * .32 + world.z * .21) * .5 + .5;
  float a = sin(uTime * 1.7 + world.x * 1.3 + world.z * .9 + aLife.z * 4.) * (.35 + gust);
  float b = cos(uTime * 1.23 + world.z * 1.6 - world.x * .7 + aLife.z * 6.);
  return at + vec3(a, -abs(a) * .12, b * .6) * amount * uWind * .055;
}`;
const LIFE_FRAGMENT = /* glsl */ `
varying vec4 vLife; varying vec3 vWorld; varying vec3 vUp;
uniform float uSnow, uLeaf, uBlossom, uFlower, uAutumn, uDry, uNight, uTreeFade, uTime;
uniform sampler2D uGrain; uniform vec3 uSunTint; uniform float uSunPower;
bool gardenGone(float kind, float luck) {
  if (kind > .5 && kind < 1.5) return luck > uLeaf;
  if (kind > 1.5 && kind < 2.5) return luck > uBlossom;
  if (kind > 2.5 && kind < 3.5) return luck > uFlower;
  if (kind > 3.5 && kind < 4.5) return luck > uAutumn || uLeaf < .3;
  return false;
}`;

export function gardenMaterial({
  map,
  leafy = false,
  side = leafy ? DoubleSide : FrontSide,
  fade = false,
  instanced = null,
  ...rest
} = {}) {
  const material = new MeshLambertMaterial({ map, vertexColors: true, side, alphaTest: leafy ? 0.42 : 0, alphaToCoverage: false, ...rest });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\n" + LIFE_VERTEX + (instanced ? instanced.pars : ""))
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vLife = aLife;
        ${instanced ? instanced.main : ""}
        #ifdef USE_INSTANCING
          vec4 gw = modelMatrix * instanceMatrix * vec4(transformed, 1.);
        #else
          vec4 gw = modelMatrix * vec4(transformed, 1.);
        #endif
        transformed = gardenSway(transformed, gw.xyz, aLife.y);
        vWorld = gw.xyz;
        #ifdef USE_INSTANCING
          vUp = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
        #else
          vUp = normalize(mat3(modelMatrix) * objectNormal);
        #endif`,
      );
    let frag = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + LIFE_FRAGMENT + HAZE)
      .replace(
        "#include <map_fragment>",
        `
        if (gardenGone(vLife.x, vLife.z)) discard;
        ${fade ? `if (uTreeFade > .01) { float d = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))); if (d < uTreeFade * .82) discard; }` : ""}
        vec4 texel = texture2D(map, vMapUv);
        float petal = step(.5, vLife.w) * step(vLife.w, 1.5);
        float white = 1. - smoothstep(.06, .2, max(texel.r, max(texel.g, texel.b)) - min(texel.r, min(texel.g, texel.b)));
        vec3 tint = mix(vColor.rgb, mix(vec3(1.), vColor.rgb, white), petal);
        diffuseColor.rgb *= texel.rgb * tint; diffuseColor.a *= texel.a;
        ${instanced ? instanced.tint || "" : ""}`,
      )
      .replace(
        "#include <color_fragment>",
        `
        if (vLife.x > .5 && vLife.x < 1.5 && uAutumn > 0.) {
          float turn = smoothstep(vLife.z * .7, vLife.z * .7 + .3, uAutumn);
          float light = dot(diffuseColor.rgb, vec3(.35, .5, .15)) * 2.4;
          vec3 warm = mix(vec3(.78, .30, .05), vec3(.86, .52, .09), fract(vLife.z * 7.3));
          diffuseColor.rgb = mix(diffuseColor.rgb, warm * (.35 + light), turn * .92);
        }`,
      )
      .replace(
        "#include <normal_fragment_begin>",
        `#include <normal_fragment_begin>
        if (vLife.y > .001) normal = normalize(vNormal);`,
      )
      .replace(
        "#include <lights_fragment_begin>",
        `#include <lights_fragment_begin>
        #if NUM_DIR_LIGHTS > 0
          float leafy = step(.001, vLife.y);
          float through = pow(saturate(dot(-geometryViewDir, directLight.direction)), 3.) * .75 + .22;
          reflectedLight.directDiffuse += leafy * directLight.color * diffuseColor.rgb * vec3(1.1, 1.05, .55) * through * .36;
          float edge = pow(1. - saturate(dot(geometryViewDir, normal)), 3.);
          reflectedLight.directDiffuse += (1. - leafy) * edge * directLight.color * .06;
          reflectedLight.directDiffuse += diffuseColor.rgb * gardenBounce(normal, vLife.x > 1.5 && vLife.x < 2.5 ? 1.7 : 1.);
        #endif`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `
        if (uSnow > .01 && vLife.w < 2.5) {
          float speck = texture2D(uGrain, vWorld.xz * .9 + vWorld.y * .3).r;
          float lies = smoothstep(.95 - uSnow * .75, 1.12 - uSnow * .62, vUp.y * .82 + speck * .42);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .80, .88), lies * min(1., uSnow * 1.4));
        }
        if (vLife.w > 1.5 && vLife.w < 2.5) totalEmissiveRadiance += vColor.rgb * uNight * 2.6;`,
      )
      .replace(
        "#include <opaque_fragment>",
        `outgoingLight = gardenHaze(outgoingLight, vWorld);
        #include <opaque_fragment>`,
      );
    shader.fragmentShader = frag;
  };
  material.customProgramCacheKey = () => ["garden", leafy, fade, instanced ? instanced.key : ""].join("|");
  return material;
}

// The shadow falls only from what is there this season.
export function gardenShadow({ map, instanced = null } = {}) {
  const material = new MeshDepthMaterial({ map, alphaTest: 0.42, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aLife; varying vec4 vLife;" + (instanced ? instanced.pars : ""))
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLife = aLife;" + (instanced ? instanced.main : ""));
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec4 vLife; uniform float uLeaf, uBlossom, uFlower, uAutumn;`,
      )
      .replace(
        "#include <map_fragment>",
        `
        if ((vLife.x > .5 && vLife.x < 1.5 && vLife.z > uLeaf) || (vLife.x > 1.5 && vLife.x < 2.5 && vLife.z > uBlossom) || (vLife.x > 2.5 && vLife.x < 3.5 && vLife.z > uFlower) || (vLife.x > 3.5 && vLife.x < 4.5 && (vLife.z > uAutumn || uLeaf < .3))) discard;
        #include <map_fragment>`,
      );
  };
  material.customProgramCacheKey = () => "garden-shadow" + (instanced ? instanced.key : "");
  return material;
}
