// The stage: puts the spatial garden (world.js) into the game's plot. It decides when the
// world may move (never under a dialog, in a hidden tab or after a minute of quiet), turns
// drags, wheels and pinches into steps of the camera, and remembers how the player looks
// at the garden. The rules, the words and the buttons stay with the game.
import { World } from "./world.js";
import { HOUR } from "./sky.js";
import { TREE, toPlot, toWorld } from "./core.js";

const KEY = "pg_world_v1";
const LIGHTS = ["auto", "day", "golden", "night"];

export function supported(any = false) {
  try {
    const canvas = document.createElement("canvas"),
      gl = canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: !any });
    if (!gl) return false;
    const lose = gl.getExtension("WEBGL_lose_context");
    if (lose) lose.loseContext();
    return true;
  } catch {
    return false;
  }
}
export const prefs = {
  read() {
    try {
      const p = JSON.parse(localStorage.getItem(KEY)) || {};
      return { flat: p.flat === true, light: LIGHTS.includes(p.light) ? p.light : "auto", been: p.been === true };
    } catch {
      return { flat: false, light: "auto", been: false };
    }
  },
  write(change) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...prefs.read(), ...change }));
    } catch {
      /* the view is only a comfort */
    }
  },
};
// With "auto" the garden keeps the player's own time of day; late in the evening it stays
// at dusk, when the lamps are lit and everything can still be read.
export function hourFor(light, now = new Date()) {
  if (light !== "auto") return HOUR[light];
  const h = now.getHours() + now.getMinutes() / 60;
  return h < 5 || h > 20.1 ? 20.1 : Math.max(7.6, h);
}
function tierFor() {
  const cores = navigator.hardwareConcurrency || 4,
    memory = navigator.deviceMemory || 8,
    touch = matchMedia("(pointer: coarse)").matches;
  if (memory <= 3 || cores <= 3) return "low";
  return touch || cores <= 6 || memory <= 4 ? "mid" : "high";
}

export class Stage {
  constructor({ plot, canvas, still = false, quality = null, onChange = () => {}, onSlow = () => {}, onLost = () => {} }) {
    this.plot = plot;
    this.canvas = canvas;
    this.still = still;
    this.onChange = onChange;
    this.light = prefs.read().light;
    this.points = new Map();
    this.covered = false;
    this.resting = false;
    this.pictures = new Map();
    this.offs = [];
    this.world = new World(canvas, {
      quality: quality || tierFor(),
      still,
      overlay: plot,
      onSlow,
      onLost: () => {
        this.destroy();
        onLost();
      },
    });
  }
  async start(model) {
    this.world.model = { ...this.world.model, ...model, hour: hourFor(this.light) };
    this.measure();
    await this.world.build();
    if (this.gone) return false;
    this.listen();
    this.shown = true;
    const first = !prefs.read().been,
      view = this.world.view;
    if (!this.still) {
      if (first) {
        this.arrival = true;
      } else {
        view.now = { ...view.home, dist: view.home.dist * 0.72, pitch: view.home.pitch + 0.16, az: -0.24 };
      }
    }
    this.clock = setInterval(() => {
      if (this.light === "auto") this.world.update({ hour: hourFor("auto") });
    }, 240000);
    this.run();
    return true;
  }
  on(target, type, handler, options) {
    target.addEventListener(type, handler, options);
    this.offs.push(() => target.removeEventListener(type, handler, options));
  }
  measure() {
    const box = this.plot.getBoundingClientRect(),
      w = this.plot.clientWidth || box.width,
      h = this.plot.clientHeight || box.height;
    this.seen = w > 40 && h > 40;
    if (this.seen && (w !== this.w || h !== this.h)) {
      this.w = w;
      this.h = h;
      if (this.world.reel) {
        this.world.reel.keep.w = w;
        this.world.reel.keep.h = h;
      } else this.world.resize(w, h);
    }
  }
  run() {
    const go = this.shown && !this.asleep && !document.hidden && (this.world.reel || (this.seen && !this.covered && !this.resting));
    if (go) {
      if (this.showerDue && !this.covered) {
        this.showerDue = false;
        this.shower = setTimeout(() => this.world.update({ weather: "" }), 26000);
      }
      if (this.held) {
        const { model, settle } = this.held;
        this.held = null;
        this.world.update(model, { settle });
      }
      this.world.start();
      if (this.arrival && !this.world.reel) {
        this.arrival = false;
        prefs.write({ been: true });
        this.world.view.arrive();
      }
    } else this.world.stop();
  }
  update(model) {
    if (model.turn != null && !this.shown) this.turn = model.turn;
    if (!this.shown) {
      this.world.model = { ...this.world.model, ...model };
      return;
    }
    if (model.turn != null && this.turn != null && model.turn !== this.turn && model.season === "Spring" && !this.still) {
      model = { ...model, weather: "rain" };
      clearTimeout(this.shower);
      this.showerDue = true;
    }
    if (model.turn != null) this.turn = model.turn;
    if (this.covered && !this.world.reel) {
      this.held = { model: { ...(this.held ? this.held.model : {}), ...model } };
      return;
    }
    this.world.update(model);
    this.world.touch();
  }
  setInsets(insets) {
    this.world.setInset(insets);
  }
  // the player chose the painted plot: the world waits without drawing
  sleep(on) {
    this.asleep = on;
    this.measure();
    this.run();
  }
  cover(covered) {
    if (covered !== this.covered) {
      this.covered = covered;
      this.run();
    }
  }
  rest(resting) {
    if (resting !== this.resting) {
      this.resting = resting;
      this.run();
    }
  }
  setStill(still) {
    if (still !== this.still) {
      this.still = still;
      this.world.setStill(still);
    }
  }

  // ---- looking around ----
  setLight(light) {
    this.light = light;
    prefs.write({ light });
    this.world.update({ hour: hourFor(light) });
    this.world.touch();
    this.onChange();
  }
  nextLight() {
    const at = LIGHTS.indexOf(this.light),
      shown = this.light === "auto" ? hourFor("auto") : null;
    let next = LIGHTS[(at + 1) % LIGHTS.length];
    if (shown != null && next !== "auto" && Math.abs(HOUR[next] - shown) < 1.5) next = LIGHTS[(at + 2) % LIGHTS.length];
    this.setLight(next);
  }
  get under() {
    return this.world.view.depthGoal === 1;
  }
  // down among the roots, or back to the light
  toggleUnder(on = !this.under) {
    if (on === this.under) return;
    this.world.veil = (k) => this.plot.style.setProperty("--pg-veil", k.toFixed(3));
    this.world.setUnder(on);
    this.onChange();
  }
  get walking() {
    return this.world.view.mode === "walk";
  }
  // a closer look at a place of the plot (in percent), and back
  lean(x, y) {
    if (this.world.still) return;
    const at = toWorld(x, y);
    this.world.view.lean(at.x, at.z);
    this.world.touch();
  }
  toggleWalk() {
    this.toggleUnder(false);
    this.world.view.path = null;
    this.world.view.setWalk(!this.walking);
    this.world.touch();
    this.onChange();
  }
  zoom(factor, at) {
    this.world.view.zoom(factor, at);
    this.world.touch();
  }
  home() {
    const was = this.walking;
    this.toggleUnder(false);
    this.world.view.reset();
    this.world.touch();
    if (was) this.onChange();
  }
  // plot percent under a point of the window, or null above the horizon
  pick(x, y) {
    const box = this.canvas.getBoundingClientRect(),
      p = this.world.pick(x - box.left, y - box.top, true);
    return p;
  }
  inside(x, y) {
    const box = this.plot.getBoundingClientRect();
    return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  }
  drag(d) {
    this.world.setDrag(d);
  }
  listen() {
    const plot = this.plot,
      view = this.world.view,
      own = (target) => target.closest("button,input,select,a,.pg-world-keep"),
      touch = () => this.world.touch();
    this.on(plot, "pointerdown", (e) => {
      if (this.asleep) return;
      if (e.button > 0 && e.button !== 2) return;
      if (own(e.target)) return;
      if (e.pointerType === "mouse" && e.target.closest("[data-drag-id]")) return;
      if (e.isPrimary) {
        this.points.clear();
        this.moved = false;
      }
      this.points.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
      if (view.path) {
        view.path = null;
        touch();
      }
    });
    this.on(window, "pointermove", (e) => {
      const p = this.points.get(e.pointerId);
      if (!p) {
        if (!this.still && e.pointerType === "mouse" && !this.covered && this.seen) {
          const inside = this.inside(e.clientX, e.clientY);
          if (inside) {
            const box = plot.getBoundingClientRect();
            view.tiltGoal = { x: ((e.clientX - box.left) / box.width) * 2 - 1, y: ((e.clientY - box.top) / box.height) * 2 - 1 };
            touch();
          }
        }
        return;
      }
      if (!this.moved && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < (e.pointerType === "touch" ? 9 : 5)) return;
      if (!this.moved) {
        this.moved = true;
        plot.classList.add("is-turning");
      }
      const all = [...this.points.values()],
        dx = (e.clientX - p.x) / Math.max(320, this.w),
        dy = (e.clientY - p.y) / Math.max(320, this.w);
      if (all.length === 1) {
        if (e.buttons === 2 || e.shiftKey) view.shift(-dx * view.goal.dist * 1.1, -dy * view.goal.dist * 1.6);
        else view.turn(dx * 1.5, dy * 1.5);
        p.x = e.clientX;
        p.y = e.clientY;
      } else if (all.length === 2) {
        const [a, b] = all,
          was = Math.hypot(a.x - b.x, a.y - b.y),
          mx = (a.x + b.x) / 2,
          my = (a.y + b.y) / 2;
        p.x = e.clientX;
        p.y = e.clientY;
        const now = Math.hypot(a.x - b.x, a.y - b.y),
          nx = (a.x + b.x) / 2,
          ny = (a.y + b.y) / 2;
        if (was > 10 && now > 10) {
          if (this.walking) view.step((now - was) / 60, 0);
          else {
            const at = this.pick(nx, ny);
            view.zoom(was / now, at && toWorld(at.x, at.y));
          }
        }
        if (!this.walking) view.shift((-(nx - mx) / this.w) * view.goal.dist, (-(ny - my) / this.w) * view.goal.dist * 1.5);
      }
      touch();
    });
    const lift = (e) => {
      if (this.points.delete(e.pointerId) && !this.points.size) {
        plot.classList.remove("is-turning");
        if (this.moved) {
          this.justMoved = true;
          setTimeout(() => {
            this.justMoved = false;
          }, 60);
        }
      }
    };
    this.on(window, "pointerup", lift);
    this.on(window, "pointercancel", lift);
    // a drag that turned the view is not a click on what lies under it
    this.on(
      plot,
      "click",
      (e) => {
        if (this.justMoved || (this.moved && this.points.size)) {
          this.justMoved = false;
          e.stopPropagation();
          e.preventDefault();
          return;
        }
        if (!this.asleep && this.walking && !this.world.model.placing && !e.target.closest("button,[role=button]")) {
          const at = this.pick(e.clientX, e.clientY);
          if (at) {
            const w = toWorld(at.x, at.y),
              g = view.walkGoal,
              d = Math.hypot(w.x - g.x, w.z - g.z),
              k = Math.min(1, 6 / Math.max(0.1, d));
            view.walkTo(g.x + (w.x - g.x) * k, g.z + (w.z - g.z) * k);
            touch();
          }
        }
      },
      true,
    );
    this.on(plot, "contextmenu", (e) => {
      if (this.moved) e.preventDefault();
    });
    this.on(
      plot,
      "wheel",
      (e) => {
        if (this.asleep || e.target.closest(".pg-world-keep")) return;
        e.preventDefault();
        const by = Math.max(-80, Math.min(80, e.deltaY * (e.deltaMode ? 24 : 1))),
          at = this.pick(e.clientX, e.clientY);
        if (this.walking) view.step(-by * 0.012, 0);
        else view.zoom(Math.exp(by * (e.ctrlKey ? 0.008 : 0.0022)), at && toWorld(at.x, at.y));
        view.path = null;
        touch();
      },
      { passive: false },
    );
    this.on(plot, "keydown", (e) => {
      if (this.asleep || e.target !== plot || this.world.model.placing || e.altKey || e.ctrlKey || e.metaKey) return;
      const walk = this.walking,
        way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
      if (way) {
        if (walk) {
          if (way[0]) view.turn(-way[0] * 0.16, 0);
          else view.step(way[1] * 0.7, 0);
        } else view.turn(-way[0] * 0.12, way[1] * 0.07);
      } else if (e.key === "+" || e.key === "=") view.zoom(0.84);
      else if (e.key === "-") view.zoom(1.19);
      else if (e.key === "0") {
        this.home();
      } else return;
      e.preventDefault();
      touch();
    });
    this.on(document, "visibilitychange", () => this.run());
    const look = new ResizeObserver(() => {
      this.measure();
      this.run();
    });
    look.observe(plot);
    this.offs.push(() => look.disconnect());
  }

  // ---- pictures ----
  // A garden as a picture (a blob address), drawn once for each garden and season.
  picture(key, model, { width = 1120, height = 800, hour = HOUR.day + 2, ...rest } = {}) {
    if (!this.shown) return "";
    if (!this.pictures.has(key)) {
      const c = this.world.snapshot({ model, width, height, hour, ...rest });
      if (!c) return "";
      this.pictures.set(key, c.toDataURL("image/webp", 0.86));
      if (this.pictures.size > 30) this.pictures.delete(this.pictures.keys().next().value);
    }
    return this.pictures.get(key);
  }
  film(canvas, wakes) {
    if (!this.shown) return;
    if (this.held) {
      const h = this.held;
      this.held = null;
      this.world.update(h.model);
    }
    this.world.film(canvas, wakes);
    this.run();
  }
  endFilm() {
    this.world.endFilm();
    this.run();
  }
  destroy() {
    if (this.gone) return;
    this.gone = true;
    this.shown = false;
    clearInterval(this.clock);
    clearTimeout(this.shower);
    this.offs.forEach((off) => off());
    this.world.destroy();
  }
}
window.PermacultureWorld = { Stage, World, supported, prefs, hourFor, HOUR, TREE, toWorld, toPlot };
