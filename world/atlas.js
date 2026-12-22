// The garden's paint box: one picture with sixteen small paintings, made by brush
// strokes when the garden is first drawn, so nothing has to be downloaded. Leaves are
// painted in greys and take their colour from the plant that wears them.
import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace } from "three";
import { random } from "./core.js";

export const CELL = Object.freeze({
  plain: 0,
  wood: 1,
  stone: 2,
  broad: 3,
  small: 4,
  blossom: 5,
  grass: 6,
  herb: 7,
  daisy: 8,
  spike: 9,
  vine: 10,
  cabbage: 11,
  lettuce: 12,
  feather: 13,
  straw: 14,
  needle: 15,
});
const GRID = 4;

// A place inside a cell (u, v from 0 to 1) in the whole picture.
export function cellUv(cell, u, v) {
  const inset = 0.012,
    col = cell % GRID,
    row = Math.floor(cell / GRID);
  return [(col + inset + u * (1 - 2 * inset)) / GRID, 1 - (row + 1 - inset - v * (1 - 2 * inset)) / GRID];
}

export function makeAtlas(size = 1024) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d", { willReadFrequently: true }),
    S = size / GRID,
    rnd = random(20261222);
  const between = (a, b) => a + (b - a) * rnd();
  const grey = (v, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;

  const paint = (cell, draw) => {
    g.save();
    g.beginPath();
    g.rect((cell % GRID) * S, Math.floor(cell / GRID) * S, S, S);
    g.clip();
    g.translate((cell % GRID) * S, Math.floor(cell / GRID) * S);
    g.scale(S / 256, S / 256);
    draw();
    g.restore();
  };
  // one leaf from its stalk, with a lit half, a vein and a few strokes
  const leaf = (x, y, angle, length, width, tone, tip = 0.5) => {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    const outline = () => {
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(length * 0.2, -width, length * (0.3 + tip * 0.5), -width * 0.9, length, 0);
      g.bezierCurveTo(length * (0.3 + tip * 0.5), width * 0.9, length * 0.2, width, 0, 0);
      g.closePath();
    };
    outline();
    g.fillStyle = grey(tone * 0.78);
    g.fill();
    g.save();
    outline();
    g.clip();
    g.fillStyle = grey(Math.min(255, tone * 1.12));
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(length * 0.5, -width * 0.12, length, 0);
    g.lineTo(length, -width * 1.4);
    g.lineTo(0, -width * 1.4);
    g.fill();
    g.strokeStyle = grey(Math.min(255, tone * 1.3), 0.4);
    g.lineWidth = Math.max(0.7, width * 0.07);
    for (let i = 1; i < 5; i++) {
      const at = (length * i) / 5.4;
      g.beginPath();
      g.moveTo(at, 0);
      g.lineTo(at + length * 0.13, -width * 0.72);
      g.moveTo(at, 0);
      g.lineTo(at + length * 0.13, width * 0.72);
      g.stroke();
    }
    g.restore();
    g.strokeStyle = grey(Math.min(255, tone * 1.35), 0.6);
    g.lineWidth = Math.max(0.8, width * 0.09);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(length * 0.94, 0);
    g.stroke();
    g.restore();
  };
  const cluster = (count, length, width, spread, tones, tip) => {
    for (let i = 0; i < count; i++) {
      const t = i / count,
        r = Math.sqrt(1 - t) * spread,
        a = rnd() * Math.PI * 2;
      leaf(
        128 + Math.cos(a) * r,
        128 + Math.sin(a) * r,
        a + between(-0.9, 0.9),
        length * between(0.75, 1.15),
        width * between(0.8, 1.15),
        between(...tones) * (0.68 + 0.32 * t),
        tip,
      );
    }
  };
  const stem = (x0, y0, x1, y1, width, color, bend = 0) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo((x0 + x1) / 2 + bend, (y0 + y1) / 2, x1, y1);
    g.stroke();
  };

  paint(CELL.plain, () => {
    g.fillStyle = grey(236);
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 420; i++) {
      g.fillStyle = grey(rnd() < 0.5 ? 255 : 205, 0.13);
      g.beginPath();
      g.ellipse(rnd() * 256, rnd() * 256, between(3, 26), between(2, 9), rnd() * 3, 0, 7);
      g.fill();
    }
  });
  paint(CELL.wood, () => {
    g.fillStyle = grey(212);
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 150; i++) {
      const y = rnd() * 256;
      stem(
        between(-40, 160),
        y,
        between(120, 300),
        y + between(-7, 7),
        between(0.7, 4.5),
        grey(rnd() < 0.45 ? 244 : between(116, 180), between(0.18, 0.5)),
        between(-12, 12),
      );
    }
    for (let i = 0; i < 3; i++) {
      const x = between(30, 226),
        y = between(40, 216);
      for (let r = 13; r > 2; r -= 3) {
        g.strokeStyle = grey(120, 0.5);
        g.lineWidth = 1.4;
        g.beginPath();
        g.ellipse(x, y, r * 1.7, r * 0.8, 0, 0, 7);
        g.stroke();
      }
    }
    const edge = g.createLinearGradient(0, 0, 0, 256);
    edge.addColorStop(0, grey(60, 0.6));
    edge.addColorStop(0.09, grey(60, 0));
    edge.addColorStop(0.9, grey(60, 0));
    edge.addColorStop(1, grey(40, 0.7));
    g.fillStyle = edge;
    g.fillRect(0, 0, 256, 256);
  });
  paint(CELL.stone, () => {
    g.fillStyle = grey(200);
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 520; i++) {
      g.fillStyle = grey(rnd() < 0.5 ? 246 : 138, between(0.06, 0.28));
      g.beginPath();
      g.ellipse(rnd() * 256, rnd() * 256, between(1, 17), between(1, 11), rnd() * 3, 0, 7);
      g.fill();
    }
  });
  paint(CELL.broad, () => cluster(54, 58, 19, 78, [170, 245], 0.5));
  paint(CELL.small, () => cluster(120, 33, 11, 96, [160, 245], 0.45));
  paint(CELL.blossom, () => {
    for (let i = 0; i < 62; i++) {
      const t = i / 62,
        r = Math.sqrt(1 - t) * 96,
        a = rnd() * 7,
        x = 128 + Math.cos(a) * r,
        y = 128 + Math.sin(a) * r,
        s = between(10, 17),
        turn = rnd() * 7;
      for (let p = 0; p < 5; p++) {
        const b = turn + (p * Math.PI * 2) / 5;
        g.fillStyle = `rgb(${between(236, 255) | 0},${(between(198, 236) * (0.86 + 0.14 * t)) | 0},${(between(214, 242) * (0.9 + 0.1 * t)) | 0})`;
        g.beginPath();
        g.ellipse(x + Math.cos(b) * s * 0.62, y + Math.sin(b) * s * 0.62, s * 0.62, s * 0.47, b, 0, 7);
        g.fill();
      }
      g.fillStyle = "#c9506f";
      g.beginPath();
      g.arc(x, y, s * 0.2, 0, 7);
      g.fill();
    }
  });
  const blades = (count, tall, wide, tones) => {
    for (let i = 0; i < count; i++) {
      const x = 128 + between(-46, 46),
        lean = between(-74, 74),
        h = tall * between(0.5, 1),
        w = wide * between(0.7, 1.2),
        tone = between(...tones);
      const fill = g.createLinearGradient(0, 256, 0, 256 - h);
      fill.addColorStop(0, grey(tone * 0.42));
      fill.addColorStop(0.45, grey(tone * 0.8));
      fill.addColorStop(1, grey(Math.min(255, tone * 1.1)));
      g.fillStyle = fill;
      g.beginPath();
      g.moveTo(x - w, 257);
      g.quadraticCurveTo(x - w * 0.6 + lean * 0.25, 256 - h * 0.6, x + lean, 256 - h);
      g.quadraticCurveTo(x + w * 0.9 + lean * 0.25, 256 - h * 0.55, x + w, 257);
      g.fill();
    }
  };
  paint(CELL.grass, () => blades(34, 236, 7, [170, 250]));
  paint(CELL.herb, () => {
    for (let i = 0; i < 11; i++) {
      const x = 128 + between(-38, 38),
        lean = (x - 128) * 1.7 + between(-14, 14),
        h = between(140, 226);
      stem(x, 256, 128 + lean, 256 - h, 3, grey(130), 0);
      for (let k = 2; k < 13; k++) {
        const t = k / 13,
          px = x + (128 + lean - x) * t,
          py = 256 - h * t,
          l = 25 * (1.12 - t * 0.6);
        leaf(px, py, -0.5 + between(-0.3, 0.3), l, l * 0.3, between(170, 245), 0.4);
        leaf(px, py, Math.PI + 0.5 + between(-0.3, 0.3), l, l * 0.3, between(150, 225), 0.4);
      }
    }
  });
  const flower = (x, y, s, petals, heart) => {
    for (let p = 0; p < petals; p++) {
      const b = (p * Math.PI * 2) / petals;
      g.fillStyle = grey(p % 2 ? 255 : 226);
      g.beginPath();
      g.ellipse(x + Math.cos(b) * s * 0.62, y + Math.sin(b) * s * 0.5, s * 0.5, s * 0.24, b, 0, 7);
      g.fill();
    }
    g.fillStyle = heart;
    g.beginPath();
    g.ellipse(x, y, s * 0.27, s * 0.23, 0, 0, 7);
    g.fill();
    g.fillStyle = "rgba(255,240,170,.5)";
    g.beginPath();
    g.arc(x - s * 0.06, y - s * 0.07, s * 0.1, 0, 7);
    g.fill();
  };
  const greens = ["#4c6d2c", "#5f8436", "#3f5e28", "#7c9b45"];
  paint(CELL.daisy, () => {
    for (let i = 0; i < 26; i++)
      stem(128 + between(-50, 50), 256, 128 + between(-104, 104), between(120, 210), between(2.5, 6), greens[i % 4], between(-16, 16));
    for (let i = 0; i < 9; i++) {
      const x = 128 + between(-96, 96),
        y = between(26, 150);
      stem(128 + (x - 128) * 0.35, 256, x, y, 3, greens[i % 4], between(-14, 14));
      flower(x, y, between(27, 38), 11, "#c98a1c");
    }
  });
  paint(CELL.spike, () => {
    for (let i = 0; i < 18; i++)
      stem(128 + between(-40, 40), 256, 128 + between(-98, 98), between(130, 220), between(2, 5), greens[i % 4], between(-16, 16));
    for (let i = 0; i < 12; i++) {
      const x = 128 + between(-100, 100),
        top = between(12, 86),
        base = 128 + (x - 128) * 0.3;
      stem(base, 256, x, top, 2.6, greens[i % 4], 0);
      for (let k = 0; k < 24; k++) {
        const t = k / 24,
          y = top + t * 86,
          w = 4 + t * 9;
        g.fillStyle = grey(between(196, 255));
        g.beginPath();
        g.ellipse(x + (base - x) * t * 0.36 + between(-w, w), y, 5.4, 4.2, rnd() * 3, 0, 7);
        g.fill();
      }
    }
  });
  paint(CELL.vine, () => cluster(46, 50, 23, 86, [165, 245], 0.75));
  const bigLeaf = (wavy, rib) => {
    g.save();
    g.translate(128, 250);
    const edge = [];
    for (let i = 0; i <= 44; i++) {
      const t = (i / 44) * Math.PI,
        wobble = 1 + Math.sin(i * wavy) * 0.045 + between(-0.02, 0.02);
      edge.push([
        -Math.cos(t) * 112 * Math.pow(Math.sin(t), 0.42) * wobble,
        -Math.sin(t) * 6 - Math.pow(Math.sin(t / 1), 0.7) * 226 * wobble * (0.62 + 0.38 * Math.sin(t)),
      ]);
    }
    g.beginPath();
    g.moveTo(0, 0);
    edge.forEach((p) => g.lineTo(...p));
    g.closePath();
    const fill = g.createRadialGradient(0, -60, 10, 0, -110, 170);
    fill.addColorStop(0, grey(rib));
    fill.addColorStop(0.55, grey(196));
    fill.addColorStop(1, grey(238));
    g.fillStyle = fill;
    g.fill();
    g.clip();
    for (let i = 0; i < 90; i++) {
      g.fillStyle = grey(rnd() < 0.5 ? 255 : 120, 0.08);
      g.beginPath();
      g.ellipse(between(-110, 110), -between(0, 236), between(6, 22), between(4, 12), rnd() * 3, 0, 7);
      g.fill();
    }
    g.strokeStyle = grey(255, 0.75);
    g.lineCap = "round";
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -200);
    g.stroke();
    for (let i = 0; i < 7; i++) {
      const y = -24 - i * 25;
      g.lineWidth = 4 - i * 0.35;
      g.beginPath();
      g.moveTo(0, y);
      g.quadraticCurveTo(46, y - 20, 96, y - 62);
      g.moveTo(0, y);
      g.quadraticCurveTo(-46, y - 20, -96, y - 62);
      g.stroke();
    }
    g.restore();
  };
  paint(CELL.cabbage, () => bigLeaf(0.7, 236));
  paint(CELL.lettuce, () => bigLeaf(2.4, 250));
  paint(CELL.feather, () => {
    for (let i = 0; i < 17; i++) {
      const lean = between(-104, 104),
        h = between(130, 238),
        x = 128 + between(-12, 12);
      stem(x, 256, 128 + lean, 256 - h, 2.6, grey(150), 0);
      for (let k = 3; k < 19; k++) {
        const t = k / 19,
          px = x + (128 + lean - x) * t,
          py = 256 - h * t,
          l = 21 * Math.sin(t * 2.7);
        for (const s of [-1, 1]) {
          stem(px, py, px + s * l, py - l * 0.55, 2, grey(between(180, 250)), 0);
          stem(px + s * l * 0.5, py - l * 0.3, px + s * l * 0.72, py - l * 0.85, 1.7, grey(220), 0);
        }
      }
    }
  });
  paint(CELL.straw, () => {
    for (let i = 0; i < 110; i++) {
      const a = rnd() * 7,
        r = rnd() * 74,
        x = 128 + Math.cos(a) * r,
        y = 128 + Math.sin(a) * r,
        b = rnd() * 7,
        l = between(18, 52);
      stem(
        x - Math.cos(b) * l,
        y - Math.sin(b) * l,
        x + Math.cos(b) * l,
        y + Math.sin(b) * l,
        between(2, 4.6),
        grey(between(130, 255)),
        between(-8, 8),
      );
    }
  });
  paint(CELL.needle, () => {
    for (let i = 0; i < 330; i++) {
      const a = rnd() * 7,
        r = Math.sqrt(rnd()) * 92,
        x = 128 + Math.cos(a) * r,
        y = 128 + Math.sin(a) * r,
        b = a + between(-0.7, 0.7);
      stem(x, y, x + Math.cos(b) * 26, y + Math.sin(b) * 26, 2.8, grey(between(120, 240)), 0);
    }
  });

  // Colour under the clear parts, so far-away leaves keep no dark rim. It goes to
  // the graphics card as plain numbers, because a canvas forgets the colour of what
  // is clear. A browser that will not hand the pixels over (Safari has refused with
  // "InvalidStateError") gives the picture itself: a darker rim beats no garden.
  let texture;
  try {
    const px = g.getImageData(0, 0, size, size).data;
    for (let i = 0; i < px.length; i += 4)
      if (px[i + 3] < 8) px[i] = px[i + 1] = px[i + 2] = 150;
    texture = new DataTexture(new Uint8Array(px.buffer), size, size);
    texture.flipY = true;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
  } catch {
    texture = new CanvasTexture(canvas);
  }
  texture.colorSpace = SRGBColorSpace;
  texture.premultiplyAlpha = false;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 4;
  return texture;
}

// Soft, tileable grain for soil, snow and clouds.
export function makeGrain(size = 512) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d"),
    image = g.createImageData(size, size),
    rnd = random(77);
  const layers = [4, 8, 16, 32, 64, 160].map((n) => ({ n, cells: Array.from({ length: n * n }, rnd) }));
  const at = (l, x, y) => l.cells[((y + l.n) % l.n) * l.n + ((x + l.n) % l.n)];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const out = [0, 0, 0];
      layers.forEach((l, i) => {
        const u = (x / size) * l.n,
          v = (y / size) * l.n,
          ix = Math.floor(u),
          iy = Math.floor(v);
        let fx = u - ix,
          fy = v - iy;
        fx = fx * fx * (3 - 2 * fx);
        fy = fy * fy * (3 - 2 * fy);
        const value =
          (at(l, ix, iy) * (1 - fx) + at(l, ix + 1, iy) * fx) * (1 - fy) + (at(l, ix, iy + 1) * (1 - fx) + at(l, ix + 1, iy + 1) * fx) * fy;
        out[0] += value * [0.4, 0.25, 0.17, 0.1, 0.05, 0.03][i];
        out[1] += value * [0.04, 0.08, 0.17, 0.26, 0.25, 0.2][i];
        out[2] += value * [0.62, 0.28, 0.1, 0, 0, 0][i];
      });
      const i = (y * size + x) * 4;
      image.data[i] = out[0] * 255;
      image.data[i + 1] = out[1] * 255;
      image.data[i + 2] = out[2] * 255;
      image.data[i + 3] = 255;
    }
  g.putImageData(image, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}
