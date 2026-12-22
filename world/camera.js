// Where the player stands: above the garden, or in it.
import { PerspectiveCamera, Raycaster, Vector2, Vector3 } from "three";
import { clamp, height, lerp } from "./core.js";

const near = (a, b, k) => a + (b - a) * k;
const D2R = Math.PI / 180;
export class View {
  constructor() {
    this.camera = new PerspectiveCamera(44, 1.6, 0.12, 460);
    this.mode = "over";
    this.aspect = 1.6;
    this.home = { az: 0, pitch: 27 * D2R, dist: 12, x: 0, z: 0 };
    this.goal = { ...this.home };
    this.now = { ...this.home };
    this.walk = { x: 0.6, z: 6, yaw: 0, look: -0.12 };
    this.walkGoal = { ...this.walk };
    this.blend = 0;
    this.blendGoal = 0;
    this.tilt = { x: 0, y: 0 };
    this.tiltGoal = { x: 0, y: 0 };
    this.path = null;
    this.leaning = null;
    this.depth = 0; // 0 above the ground, 1 under it (under.js)
    this.depthGoal = 0;
    this.ray = new Raycaster();
    this.moved = true;
    this.last = "";
  }
  // the whole plot in the window, whatever its shape; `inset` are the edges of the window covered by
  // the game's panels: the garden is framed in what they leave free and goes on behind them
  fit(width, height2, inset = null) {
    const free = inset ? { w: Math.max(200, width - inset.left - inset.right), h: Math.max(200, height2 - inset.top - inset.bottom) } : { w: width, h: height2 },
      aspect = (this.aspect = Math.max(0.3, free.w / Math.max(1, free.h))),
      tall = clamp((1.15 - aspect) / 0.65),
      wide = clamp((aspect - 1.6) / 1.1);
    this.camera.fov = 42 - tall * 5 - wide * 3;
    this.camera.aspect = aspect;
    this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.tall = free.h;
    const pitch = (16.5 + tall * 21) * D2R,
      probe = this.camera.clone(),
      p = new Vector3();
    let lo = 5,
      hi = 32;
    const z = -3.3 + tall * 1.7,
      side = 6.55 - tall * 0.35;
    for (let i = 0; i < 22; i++) {
      const d = (lo + hi) / 2;
      this.place(probe, { az: 0, pitch, dist: d, x: 0, z });
      probe.updateMatrixWorld();
      let ok = true;
      for (const [x, q] of [
        [-side, 4.55],
        [side, 4.55],
        [-side, -4.4],
        [side, -4.4],
      ]) {
        p.set(x, 0, q).project(probe);
        if (Math.abs(p.x) > 0.97 || p.y < -0.95 || p.y > 0.9) ok = false;
      }
      if (ok) hi = d;
      else lo = d;
    }
    if (inset && (inset.left || inset.right || inset.top || inset.bottom)) this.camera.setViewOffset(free.w, free.h, -inset.left, -inset.top, width, height2);
    const old = this.home,
      was = old.dist;
    this.home = { az: 0, pitch, dist: hi, x: 0, z };
    if (this.fitted) {
      this.goal.dist *= hi / was;
      this.now.dist *= hi / was;
      if (Math.abs(this.goal.pitch - old.pitch) < 0.01) {
        this.goal.pitch = pitch;
        this.now.pitch = pitch;
      }
    } else {
      this.goal = { ...this.home };
      this.now = { ...this.home };
      this.fitted = true;
    }
    this.moved = true;
  }
  // from under the ground: the same circle around the garden, below the roots
  dive(camera, v) {
    const k = clamp(this.depth * 2 - 1),
      e = 1 - (1 - k) * (1 - k),
      d = Math.min(10.6, 5.6 + (v.dist / Math.max(1, this.home.dist)) * 4.8),
      deep = lerp(0.5, 2.05 + clamp(v.pitch - 0.29, -0.2, 0.9) * 1.2, e);
    camera.position.set(v.x * 0.6 + Math.sin(v.az) * d, -deep, v.z * 0.4 + 0.6 + Math.cos(v.az) * d * 0.86);
    camera.lookAt(v.x * 0.8, lerp(-0.5, -1.32, e), v.z * 0.4 - 0.6);
  }
  setDepth(on) {
    this.depthGoal = on ? 1 : 0;
    this.settleLean();
    if (on) {
      this.setWalk(false);
      this.path = null;
    }
  }
  place(camera, v) {
    if (this.depth > 0.5) return this.dive(camera, v);
    if (this.depth > 0) {
      // the way down: closer and lower, until the grass closes over the player
      const e = this.depth * this.depth * 4;
      v = { ...v, dist: lerp(v.dist, v.dist * 0.42, e), pitch: lerp(v.pitch, 0.02, e), z: lerp(v.z, 1.5, e) };
    }
    const y = height(v.x, v.z) * 0.4 + 0.35,
      c = Math.cos(v.pitch) * v.dist;
    camera.position.set(v.x + Math.sin(v.az) * c, y + Math.sin(v.pitch) * v.dist, v.z + Math.cos(v.az) * c);
    const floor = height(camera.position.x, camera.position.z) + 0.45;
    if (camera.position.y < floor) camera.position.y = floor;
    camera.lookAt(v.x, y, v.z);
  }
  // The garden leans in to what has just begun there, and back again. It ends the
  // moment the player moves the view, from where it stands.
  lean(x, z) {
    if (this.mode === "walk" || this.depthGoal || this.path) return;
    this.settleLean();
    this.leaning = { x: clamp(x, -4.6, 4.6), z: clamp(z, -3.4, 3), at: 0 };
  }
  leant(v) {
    const l = this.leaning;
    if (!l) return v;
    const rise = clamp(l.at / 1.3),
      fall = clamp((l.at - 3) / 1.7),
      k = rise * rise * (3 - 2 * rise) * (1 - fall * fall * (3 - 2 * fall));
    return { ...v, x: lerp(v.x, l.x, k * 0.72), z: lerp(v.z, l.z, k * 0.62), dist: lerp(v.dist, Math.max(4.6, v.dist * 0.6), k), pitch: lerp(v.pitch, v.pitch * 0.9, k) };
  }
  settleLean() {
    if (this.leaning) this.now = this.leant(this.now);
    this.leaning = null;
  }
  turn(dx, dy) {
    this.settleLean();
    if (this.mode === "walk") {
      this.walkGoal.yaw += dx * 1.15;
      this.walkGoal.look = clamp(this.walkGoal.look + dy * 0.9, -0.9, 0.55);
    } else {
      this.goal.az = clamp(this.goal.az - dx * 1.9, -1.35, 1.35);
      this.goal.pitch = clamp(this.goal.pitch + dy * 1.3, 0.13, 1.42);
    }
    this.path = null;
  }
  shift(dx, dz) {
    this.settleLean();
    const g = this.goal,
      s = Math.sin(g.az),
      c = Math.cos(g.az);
    g.x = clamp(g.x + dx * c + dz * s, -6.4, 6.4);
    g.z = clamp(g.z - dx * s + dz * c, -4.8, 4.6);
    this.path = null;
  }
  // nearer or farther; `at` keeps the place under the pointer
  zoom(factor, at) {
    this.settleLean();
    if (this.mode === "walk") {
      this.step(factor < 1 ? 0.7 : -0.7, 0);
      return;
    }
    const g = this.goal,
      before = g.dist;
    g.dist = clamp(g.dist * factor, 2.6, this.home.dist * 1.25);
    const k = 1 - g.dist / before;
    if (at && k > 0) {
      g.x = clamp(near(g.x, at.x, k), -6.4, 6.4);
      g.z = clamp(near(g.z, at.z, k), -4.8, 4.6);
    } else if (k < 0) {
      const back = clamp((g.dist - before) / Math.max(0.1, this.home.dist - before));
      g.x = near(g.x, this.home.x, back);
      g.z = near(g.z, this.home.z, back);
    }
    this.path = null;
  }
  reset() {
    this.settleLean();
    this.goal = { ...this.home };
    this.now.az = ((this.now.az + Math.PI) % (Math.PI * 2)) - Math.PI;
    this.path = null;
    this.setWalk(false);
  }
  setWalk(on) {
    if ((this.mode === "walk") === on) return;
    this.settleLean();
    this.mode = on ? "walk" : "over";
    this.blendGoal = on ? 1 : 0;
    if (on) {
      this.walkGoal = { x: 0.9, z: 6.4, yaw: 0.12, look: -0.1 };
      this.walkTo(0.9, 6.4);
      this.walk = { ...this.walkGoal };
    }
  }
  step(forward, side, blocks) {
    const g = this.walkGoal,
      s = Math.sin(g.yaw),
      c = Math.cos(g.yaw);
    this.walkTo(g.x - s * forward + c * side, g.z - c * forward - s * side, blocks);
  }
  walkTo(x, z, blocks = this.blocks || []) {
    x = clamp(x, -7.3, 7.3);
    z = clamp(z, -5.7, 7.4);
    for (const b of blocks) {
      const d = Math.hypot(x - b.x, z - b.z),
        r = b.r + 0.55;
      if (d < r) {
        const k = r / Math.max(0.05, d);
        x = b.x + (x - b.x) * k;
        z = b.z + (z - b.z) * k;
      }
    }
    this.walkGoal.x = x;
    this.walkGoal.z = z;
  }
  // a camera journey: points [{t, x, y, z, lx, ly, lz}], seconds
  travel(points, done) {
    this.path = { points, at: 0, done };
  }
  update(dt, still) {
    const k = still ? 1 : 1 - Math.exp(-dt * 6.5),
      n = this.now,
      g = this.goal;
    for (const key of ["az", "pitch", "dist", "x", "z"]) n[key] = near(n[key], g[key], k);
    if (this.leaning && (still || (this.leaning.at += dt) > 4.7)) this.leaning = null;
    const wk = still ? 1 : 1 - Math.exp(-dt * 2.6),
      w = this.walk,
      wg = this.walkGoal;
    w.x = near(w.x, wg.x, wk);
    w.z = near(w.z, wg.z, wk);
    const turn = still ? 1 : 1 - Math.exp(-dt * 9);
    w.yaw = near(w.yaw, wg.yaw, turn);
    w.look = near(w.look, wg.look, turn);
    this.blend = still ? this.blendGoal : near(this.blend, this.blendGoal, 1 - Math.exp(-dt * 2.4));
    if (Math.abs(this.blend - this.blendGoal) < 0.002) this.blend = this.blendGoal;
    if (this.depth !== this.depthGoal) this.depth = still ? this.depthGoal : clamp(this.depth + Math.sign(this.depthGoal - this.depth) * dt * 0.62);
    const tk = still ? 1 : 1 - Math.exp(-dt * 3);
    this.tilt.x = near(this.tilt.x, this.tiltGoal.x, tk);
    this.tilt.y = near(this.tilt.y, this.tiltGoal.y, tk);
    const camera = this.camera;
    if (this.path) {
      const p = this.path,
        list = p.points;
      p.at += dt * (p.hurry ? 5 : 1);
      const end = list[list.length - 1].t;
      let i = 0;
      while (i < list.length - 2 && p.at > list[i + 1].t) i++;
      const a = list[i],
        b = list[i + 1],
        before = list[Math.max(0, i - 1)],
        after = list[Math.min(list.length - 1, i + 2)],
        raw = clamp((p.at - a.t) / (b.t - a.t)),
        t = i === list.length - 2 ? 1 - Math.pow(1 - raw, 2.2) : raw;
      const c = (key) => {
        const v0 = (b[key] - before[key]) * 0.5,
          v1 = (after[key] - a[key]) * 0.5,
          t2 = t * t,
          t3 = t2 * t;
        return (2 * t3 - 3 * t2 + 1) * a[key] + (t3 - 2 * t2 + t) * v0 + (-2 * t3 + 3 * t2) * b[key] + (t3 - t2) * v1;
      };
      camera.position.set(c("x"), c("y"), c("z"));
      const floor = height(camera.position.x, camera.position.z) + 0.3;
      if (camera.position.y < floor) camera.position.y = floor;
      camera.lookAt(c("lx"), c("ly"), c("lz"));
      if (p.at >= end) {
        this.path = null;
        if (p.done) p.done();
      }
    } else {
      const e = this.blend * this.blend * (3 - 2 * this.blend);
      if (e < 1) {
        const v = this.leant(n);
        this.place(camera, { ...v, az: v.az + this.tilt.x * 0.055 * (1 - e), pitch: v.pitch + this.tilt.y * 0.022 * (1 - e) });
      }
      if (e > 0) {
        const over = camera.position.clone(),
          q = camera.quaternion.clone();
        camera.position.set(w.x, height(w.x, w.z) + 1.22, w.z);
        camera.rotation.set(w.look, w.yaw, 0, "YXZ");
        if (e < 1) {
          const p = camera.position.clone(),
            to = camera.quaternion.clone();
          camera.position.lerpVectors(over, p, e);
          camera.quaternion.slerpQuaternions(q, to, e);
        }
      }
    }
    camera.updateMatrixWorld();
    const sig = camera.matrixWorld.elements.map((v) => v.toFixed(4)).join() + camera.fov.toFixed(2) + camera.aspect.toFixed(3) + (this.depth > 0.5);
    this.moved = sig !== this.last;
    this.last = sig;
    return this.moved;
  }
  // where a line through the window meets the ground
  ground(nx, ny) {
    this.ray.setFromCamera(new Vector2(nx, ny), this.camera);
    const o = this.ray.ray.origin,
      d = this.ray.ray.direction;
    if (d.y > -0.004) return null;
    let t = -o.y / d.y;
    for (let i = 0; i < 5; i++) {
      const x = o.x + d.x * t,
        z = o.z + d.z * t;
      t = (height(clamp(x, -14, 14), clamp(z, -9, 12)) - o.y) / d.y;
    }
    return t > 0 ? { x: o.x + d.x * t, z: o.z + d.z * t } : null;
  }
  // someone wants to plant already: the way in ends quickly, over the garden
  hurry() {
    if (this.path) this.path.hurry = true;
  }
  // the way in: from among the flowers, across the soil and up over the garden
  arrive(done) {
    const h = this.home,
      y = 0.35,
      c = Math.cos(h.pitch) * h.dist,
      tall = h.dist > 15 ? 1.4 : 1;
    this.travel(
      [
        { t: 0, x: 2.7, y: 0.62, z: 6.9, lx: -0.6, ly: 1.75, lz: -4.6 },
        { t: 2.4, x: 0.7, y: 1.0, z: 4.6, lx: -0.9, ly: 1.6, lz: -5 },
        { t: 4.6, x: -2.5 * tall, y: 2.3, z: 5.8, lx: -0.2, ly: 0.9, lz: -3.2 },
        {
          t: 7,
          x: h.x,
          y: y * 0.4 + height(h.x, h.z) * 0.4 + y * 0.6 + Math.sin(h.pitch) * h.dist,
          z: h.z + c,
          lx: h.x,
          ly: height(h.x, h.z) * 0.4 + y,
          lz: h.z,
        },
      ],
      done,
    );
    this.goal = { ...h };
    this.now = { ...h };
  }
}
