// The valley: Menet with its church, the wooded slopes and the old volcanoes behind.
import { BufferAttribute, BufferGeometry, Mesh, MeshLambertMaterial, PlaneGeometry } from "three";
import { CELL } from "./atlas.js";
import { Kit, LIFE } from "./kit.js";
import { HAZE, U, fbm, lerp, noise, random, smooth } from "./core.js";

// The far country, beyond the terrace: a bowl with ridges rising towards the back.
export function valley(x, z) {
  const far = -z,
    floor = -10.5 + (fbm(x * 0.03, z * 0.03, 3) - 0.5) * 5;
  const slope = smooth(62, 150, far + Math.abs(x) * 0.32) * (4 + fbm(x * 0.013 + 5, z * 0.013, 4) * 9);
  const ridge = smooth(130, 235, far) * (1 + Math.pow(fbm(x * 0.009 - 3, 7.5, 3), 1.5) * 36);
  const side = smooth(34, 95, Math.abs(x)) * smooth(-10, 40, far) * (6 + fbm(x * 0.03, z * 0.02, 3) * 13);
  return floor + slope + ridge + side;
}

export function makeValley() {
  const nx = 88,
    nz = 60,
    geometry = new PlaneGeometry(1, 1, nx, nz),
    p = geometry.attributes.position,
    color = new Float32Array(p.count * 3);
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const t = j / nz,
        z = 12 - Math.pow(t, 1.45) * 275,
        half = lerp(75, 270, Math.pow(t, 0.8)),
        x = ((i / nx) * 2 - 1) * half,
        n = j * (nx + 1) + i;
      let y = valley(x, z);
      if (z > -42) y = Math.min(y, -13 + (Math.abs(x) > 34 ? smooth(34, 70, Math.abs(x)) * 14 : 0));
      p.setXYZ(n, x, y, z);
      // fields, hedgerows and woods
      const field = noise(Math.round(x * 0.05 + noise(x * 0.04, z * 0.04) * 1.5) * 3.7, Math.round(z * 0.045) * 5.1),
        wood = smooth(0.48, 0.6, fbm(x * 0.028 + 2, z * 0.028, 4) + smooth(90, 230, -z) * 0.13);
      const a = field < 0.35 ? [0.16, 0.2, 0.055] : field < 0.7 ? [0.225, 0.235, 0.075] : [0.3, 0.245, 0.095],
        w = [0.045, 0.082, 0.028];
      color.set(
        [0, 1, 2].map((q) => lerp(a[q], w[q], wood)),
        n * 3,
      );
    }
  geometry.setAttribute("color", new BufferAttribute(color, 3));
  geometry.computeVertexNormals();
  // the plane was drawn from the front to the back: turn its faces to the sky
  const normal = geometry.attributes.normal;
  if (normal.getY(200) < 0) {
    const index = geometry.index;
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i);
      index.setX(i, index.getX(i + 1));
      index.setX(i + 1, a);
    }
    geometry.computeVertexNormals();
  }
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWorld; varying vec3 vUp;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWorld = position; vUp = normal;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vWorld; varying vec3 vUp; uniform sampler2D uGrain; uniform float uSnow, uAutumn, uDry;" + HAZE,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float tuft = texture2D(uGrain, vWorld.xz * .035 + vWorld.y * .02).g; float wood = 1. - smoothstep(.09, .16, vColor.r);
        diffuseColor.rgb *= .55 + tuft * .95;
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.30, .13, .03), vec3(.36, .23, .05), tuft), uAutumn * wood * .72);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .78, .87), uSnow * mix(.9, .42, wood) * smoothstep(.25, .6, vUp.y + tuft * .3));`,
      )
      .replace("#include <opaque_fragment>", "outgoingLight = gardenHaze(outgoingLight, vWorld);\n#include <opaque_fragment>");
  };
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

export function makeVillage(detail) {
  const k = new Kit(15400),
    rnd = random(154),
    walls = ["#d9cbb0", "#cbbb9c", "#e2d6bd", "#bfae92"],
    slate = ["#5a6068", "#666b70", "#4e555e", "#6d675f"];
  const window = (x, y, z, w, h, lit) =>
    k.box(w, h, 0.06, { x, y, z, color: lit ? "#ffc56b" : "#4b4d50", cell: CELL.plain, life: [0, 0, 0, lit ? 2 : 0], vary: 0.05 });
  const house = (x, z, w, d, h, turn) => {
    const y = valley(x, z) - 0.6;
    k.at({ x, y, z, ry: turn }, () => {
      k.box(w, h, d, { y: h / 2, color: k.pick(walls), cell: CELL.stone, vary: 0.06 });
      const rise = d * 0.44,
        color = k.pick(slate),
        run = Math.hypot(d / 2 + 0.3, rise);
      for (const s of [-1, 1])
        k.box(w + 0.6, 0.16, run, {
          y: h + rise / 2,
          z: s * (d / 4 + 0.08),
          rx: s * Math.atan2(rise, d / 2 + 0.15),
          color,
          cell: CELL.stone,
          vary: 0.05,
        });
      for (const s of [-1, 1])
        for (let i = 0; i < 5; i++) {
          const hh = rise / 5;
          k.box(0.14, hh, (d - 0.1) * (1 - (i + 0.5) / 5), {
            x: s * (w / 2 - 0.08),
            y: h + hh * (i + 0.5),
            color: "#d3c5a9",
            cell: CELL.stone,
            vary: 0.03,
          });
        }
      k.box(0.5, 1.5, 0.5, { x: w * 0.3, y: h + rise + 0.1, color: "#a79a83", cell: CELL.stone });
      for (const s of [-1, 1])
        for (let i = 0; i < Math.floor(w / 1.7); i++)
          for (let f = 0; f < Math.floor(h / 2.1); f++)
            window(-w / 2 + 1.1 + i * 1.65, 1.25 + f * 2, (s * d) / 2, 0.62, 0.95, rnd() < 0.55);
      for (const s of [-1, 1]) k.at({ ry: (s * Math.PI) / 2 }, () => window(0, h * 0.62, w / 2, 0.6, 0.9, rnd() < 0.6));
    });
  };
  const places = [];
  for (let i = 0; i < 46 && places.length < 31; i++) {
    const a = i * 2.399,
      r = 5 + Math.sqrt(i) * 5.3,
      x = -9 + Math.cos(a) * r * 1.55 + (rnd() - 0.5) * 3,
      z = -70 + Math.sin(a) * r * 0.72;
    if (Math.hypot(x + 9, z + 70) < 6.5 || z > -48) continue;
    places.push([x, z]);
    house(x, z, 4.6 + rnd() * 3.6, 3.7 + rnd() * 1.5, 3 + rnd() * 2.4, (rnd() - 0.5) * 1.1 + (rnd() < 0.3 ? 1.57 : 0));
  }
  // Saint-Pierre: nave, choir and the tower with its pointed roof
  k.at({ x: -9, y: valley(-9, -70) - 0.6, z: -70, ry: 0.42 }, () => {
    k.box(9.5, 6, 5, { y: 3, color: "#cdbfa3", cell: CELL.stone });
    for (const s of [-1, 1]) k.box(10, 0.2, 3.9, { y: 7.25, z: s * 1.38, rx: s * 0.77, color: "#565c64", cell: CELL.stone });
    for (let i = 0; i < 6; i++) k.box(9.3, 0.45, 5 * (1 - (i + 0.5) / 6), { y: 6 + i * 0.42, color: "#c9bb9f", cell: CELL.stone });
    k.box(3.3, 11.5, 3.3, { x: -5.6, y: 5.75, color: "#d6c9ae", cell: CELL.stone });
    k.box(3.6, 0.3, 3.6, { x: -5.6, y: 11.6, color: "#a9997d", cell: CELL.stone });
    k.pole([-5.6, 11.7, 0], [-5.6, 18.6, 0], 2.35, 0.05, { color: "#4f565f", cell: CELL.stone, sides: 4 });
    k.pole([-5.6, 18.4, 0], [-5.6, 19.8, 0], 0.06, 0.05, { color: "#b9953f", cell: CELL.plain });
    k.box(0.7, 0.1, 0.1, { x: -5.6, y: 19.3, color: "#b9953f", cell: CELL.plain });
    for (const s of [-1, 1]) {
      window(-5.6, 9.3, s * 1.66, 0.9, 1.7, false);
      for (let i = 0; i < 3; i++) window(-2 + i * 2.5, 3.3, s * 2.52, 0.7, 2, true);
    }
  });
  // trees among the houses, along the brook and up the slopes
  const wood = ["#4c6b31", "#5d7d3a", "#3f5c2b", "#718c42"],
    pines = ["#2f4a2c", "#38553a"];
  const many = Math.round(360 * detail);
  for (let i = 0; i < many; i++) {
    const near = i < many * 0.4,
      z = near ? -40 - rnd() * 48 : -60 - rnd() * 118,
      x = (rnd() - 0.5) * (near ? 108 : 210),
      y = valley(x, z);
    if (near && (places.some((p) => Math.hypot(p[0] - x, p[1] - z) < 4) || Math.hypot(x + 9, z + 70) < 8)) continue;
    if (!near && fbm(x * 0.028 + 2, z * 0.028, 4) < 0.44) continue;
    const r = 1.5 + rnd() * 1.7,
      pine = rnd() < 0.2;
    if (pine) {
      for (let j = 0; j < 4; j++)
        for (let q = 0; q < 3; q++)
          k.card(x, y + 1.2 + j * r * 0.75, z, r * (2 - j * 0.42), r * 1.3, {
            yaw: q * 1.05 + j,
            cell: CELL.needle,
            color: k.pick(pines),
            life: [LIFE.evergreen, 0, null, 0],
            n: [0.1, 0.8, 0.5],
          });
    } else
      k.crown(x, y + r * 0.95, z, r, near ? 12 : 7, r * 1.5, {
        colors: wood,
        cell: near ? CELL.small : CELL.broad,
        life: [LIFE.leaf, 0, null, 0],
        flat: 1,
        shell: 0.45,
      });
  }
  return { geometry: k.geometry(), chimneys: places.filter((_, i) => i % 4 === 1).map(([x, z]) => ({ x: x + 1, y: valley(x, z) + 7, z })) };
}
