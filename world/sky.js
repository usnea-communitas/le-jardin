// The sky over the Cantal, and the hours of the day.
import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from "three";
import { U, clamp, lerp } from "./core.js";

const c = (hex) => new Color(hex);
// What each hour looks like. height: of the sun (or moon), in degrees; turn: where it stands
const HOURS = [
  {
    at: 0,
    height: 38,
    turn: -46,
    sun: c("#8fa9e6"),
    power: 1.9,
    sky: c("#5c74b4"),
    earth: c("#2b3140"),
    fill: 1.15,
    top: c("#0b1431"),
    low: c("#2a3d68"),
    glow: c("#6f86c4"),
    haze: c("#22314f"),
    night: 1,
    thick: 0.012,
  },
  {
    at: 5.4,
    height: 26,
    turn: -46,
    sun: c("#8ea4dc"),
    power: 1.0,
    sky: c("#5c70a8"),
    earth: c("#33343f"),
    fill: 1.1,
    top: c("#1b2850"),
    low: c("#7a6f8f"),
    glow: c("#c99aa0"),
    haze: c("#4d5575"),
    night: 0.8,
    thick: 0.014,
  },
  {
    at: 7.2,
    height: 15,
    turn: -72,
    sun: c("#ffb27a"),
    power: 2.9,
    sky: c("#a9b6d6"),
    earth: c("#6b5a48"),
    fill: 1.05,
    top: c("#6d8dc0"),
    low: c("#ffd0a0"),
    glow: c("#ffb56b"),
    haze: c("#dcbfa6"),
    night: 0.15,
    thick: 0.017,
  },
  {
    at: 9.5,
    height: 34,
    turn: -76,
    sun: c("#ffe2b4"),
    power: 3.5,
    sky: c("#b4cdf0"),
    earth: c("#77684e"),
    fill: 1.15,
    top: c("#5a90cf"),
    low: c("#dfeaf0"),
    glow: c("#ffe3b0"),
    haze: c("#cfdfe8"),
    night: 0,
    thick: 0.0068,
  },
  {
    at: 13,
    height: 50,
    turn: -70,
    sun: c("#fff0d2"),
    power: 3.6,
    sky: c("#b7d3f4"),
    earth: c("#7c6e52"),
    fill: 1.2,
    top: c("#4b86cb"),
    low: c("#dcebf2"),
    glow: c("#fff0cf"),
    haze: c("#cbdfec"),
    night: 0,
    thick: 0.0058,
  },
  {
    at: 16.4,
    height: 32,
    turn: -68,
    sun: c("#ffd9a0"),
    power: 3.5,
    sky: c("#b0c3e0"),
    earth: c("#7e6748"),
    fill: 1.05,
    top: c("#5f8fc6"),
    low: c("#f0e6d2"),
    glow: c("#ffd58e"),
    haze: c("#d6dfe0"),
    night: 0,
    thick: 0.0072,
  },
  {
    at: 18.8,
    height: 17,
    turn: -58,
    sun: c("#ffbe78"),
    power: 4.7,
    sky: c("#a3b2dc"),
    earth: c("#7a5a3a"),
    fill: 0.95,
    top: c("#5c7eb4"),
    low: c("#ffcb85"),
    glow: c("#ff9d45"),
    haze: c("#dfb9a0"),
    night: 0.12,
    thick: 0.0145,
  },
  {
    at: 20.6,
    height: 12,
    turn: -56,
    sun: c("#ff8d5e"),
    power: 1.8,
    sky: c("#7482b4"),
    earth: c("#4b4048"),
    fill: 1.0,
    top: c("#2c3f74"),
    low: c("#e88f6a"),
    glow: c("#ff7f4d"),
    haze: c("#8d7488"),
    night: 0.75,
    thick: 0.014,
  },
  {
    at: 22,
    height: 34,
    turn: -48,
    sun: c("#8fa9e6"),
    power: 1.9,
    sky: c("#6078b8"),
    earth: c("#2b3140"),
    fill: 1.15,
    top: c("#0d1735"),
    low: c("#33456f"),
    glow: c("#6f86c4"),
    haze: c("#28365a"),
    night: 1,
    thick: 0.012,
  },
];
export const HOUR = Object.freeze({ day: 14.6, golden: 18.7, night: 22.6 });

export function lightAt(hour, season) {
  const h = ((hour % 24) + 24) % 24;
  let a = HOURS[HOURS.length - 1],
    b = HOURS[0],
    t = 0;
  for (let i = 0; i < HOURS.length; i++) {
    const x = HOURS[i],
      y = HOURS[(i + 1) % HOURS.length],
      end = i + 1 < HOURS.length ? y.at : 24;
    if (h >= x.at && h < end) {
      a = x;
      b = y;
      t = (h - x.at) / (end - x.at);
      break;
    }
  }
  const mix = (key) => a[key].clone().lerp(b[key], t),
    n = (key) => lerp(a[key], b[key], t),
    winter = season === "Winter" ? 1 : 0,
    autumn = season === "Autumn" ? 1 : 0;
  const up = ((n("height") - (n("night") < 0.5 ? winter * 9 + autumn * 4 : 0)) * Math.PI) / 180,
    turn = (n("turn") * Math.PI) / 180,
    light = Math.max(0.11, up);
  const out = {
    dir: new Vector3(Math.sin(turn) * Math.cos(light), Math.sin(light), -Math.cos(turn) * Math.cos(light)),
    sun: mix("sun"),
    power: n("power"),
    sky: mix("sky"),
    earth: mix("earth"),
    fill: n("fill"),
    top: mix("top"),
    low: mix("low"),
    glow: mix("glow"),
    haze: mix("haze"),
    night: n("night"),
    thick: n("thick"),
  };
  if (winter) {
    const cold = c("#cfdcec");
    out.low.lerp(cold, 0.32 * (1 - out.night));
    out.haze.lerp(cold, 0.42 * (1 - out.night));
    out.top.lerp(c("#8fa9c8"), 0.3 * (1 - out.night));
    out.power *= 0.72;
    out.fill *= 0.62;
    out.earth.lerp(c("#a9b8cc"), 0.6 * (1 - out.night * 0.6));
    out.thick *= 1.25;
  }
  if (autumn) {
    out.haze.lerp(c("#d9b98c"), 0.25 * (1 - out.night));
    out.thick *= 1.5;
  }
  return out;
}

export class Sky {
  constructor() {
    this.uniforms = {
      uTop: { value: new Color() },
      uLow: { value: new Color() },
      uGlow: { value: new Color() },
      uClouds: { value: 0.5 },
      uSunDir: U.uSunDir,
      uNight: U.uNight,
      uTime: U.uTime,
      uGrain: U.uGrain,
      uHaze: U.uHaze,
    };
    const material = new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      depthTest: true,
      uniforms: this.uniforms,
      vertexShader:
        "varying vec3 vRay; void main(){ vRay = normalize(position); vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }",
      fragmentShader: /* glsl */ `
        varying vec3 vRay; uniform vec3 uTop, uLow, uGlow, uSunDir, uHaze; uniform float uClouds, uNight, uTime; uniform sampler2D uGrain;
        float star(vec2 p){ vec2 i = floor(p), f = fract(p) - .5; float h = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5); vec2 o = vec2(fract(h * 17.3), fract(h * 91.7)) - .5; return step(.93, h) * smoothstep(.09, 0., length(f - o * .7)) * (.4 + .6 * fract(h * 53.)); }
        void main(){
          vec3 ray = normalize(vRay), sun = normalize(uSunDir); float up = max(ray.y, 0.);
          vec3 sky = mix(uLow, uTop, pow(smoothstep(-.02, .62, up), .62));
          float near = max(dot(ray, sun), 0.);
          sky += uGlow * (pow(near, 7.) * .34 + pow(near, 60.) * .5) * (1. - uNight * .75);
          sky = mix(sky, uHaze, smoothstep(.13, -.04, ray.y) * .8);
          float disc = smoothstep(.99925, .9996, dot(ray, sun)); sky += mix(vec3(5., 3.7, 2.2), vec3(1.5, 1.6, 1.75), uNight) * disc;
          if (ray.y > .015) {
            vec2 p = ray.xz / (ray.y + .16); vec2 drift = vec2(uTime * .0016, uTime * .0005);
            float a = texture2D(uGrain, p * .072 + drift).r * .56 + texture2D(uGrain, p * .21 - drift * 1.4).r * .28 + texture2D(uGrain, p * .62 + drift).g * .16;
            float cloud = smoothstep(1. - uClouds * .62, 1.12 - uClouds * .45, a + .28) * smoothstep(.015, .2, ray.y);
            float b = texture2D(uGrain, p * .072 + drift + sun.xz * .012).r * .56 + texture2D(uGrain, p * .21 - drift * 1.4 + sun.xz * .02).r * .28 + .08;
            float lit = clamp(.52 + (a - b) * 3.4 + pow(near, 4.) * .5, 0., 1.2);
            vec3 body = mix(mix(uTop, uLow, .55) * .82, mix(vec3(1.), uGlow, .5) * mix(1.12, .34, uNight), lit);
            sky = mix(sky, body, cloud * .8);
            sky += vec3(.8, .87, 1.) * star(p * 13.) * uNight * uNight * (1. - cloud) * smoothstep(.06, .3, ray.y);
          }
          gl_FragColor = vec4(sky, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new Mesh(new SphereGeometry(100, 32, 20), material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
  }
  set(light, clouds) {
    this.uniforms.uTop.value.copy(light.top);
    this.uniforms.uLow.value.copy(light.low);
    this.uniforms.uGlow.value.copy(light.glow);
    this.uniforms.uClouds.value = clamp(clouds);
  }
}
