// The icons for a phone's home screen and an installed game, drawn from the leaf of
// the boot screen and favicon.ico: `node scripts/make-icons.mjs` after a change of the
// leaf or its colours, then `npm run generate`. They are the only PNG files the game
// has (scripts/build.mjs): iOS and the installers of Android do not take WebP.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "./load-playwright.mjs";

const folder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../assets/icons");
// leaf: its share of the picture's width. iOS cuts the corners itself and a maskable
// icon may be cut to a circle of 80%, so those two fill the whole square.
const icons = [
  { file: "apple-touch-icon.png", size: 180, leaf: 0.66, round: 0 },
  { file: "icon-192.png", size: 192, leaf: 0.68, round: 0.22 },
  { file: "icon-512.png", size: 512, leaf: 0.68, round: 0.22 },
  { file: "icon-maskable-512.png", size: 512, leaf: 0.54, round: 0 }
];
// the leaf's own box in the boot screen's drawing (64 × 64), with its line
const box = { x: 10.8, y: 9, side: 47 };
const drawing = ({ leaf, round }) => {
  const scale = (100 * leaf) / box.side;
  const at = (100 - box.side * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b8d55"/><stop offset="1" stop-color="#4f6d3e"/></linearGradient></defs>
    <rect width="100" height="100" rx="${100 * round}" fill="url(#g)"/>
    <g transform="translate(${at} ${at}) scale(${scale}) translate(${-box.x} ${-box.y})" fill="none" stroke-linejoin="round" stroke-linecap="round">
      <path d="M13 52c0-25 15-39 43-41-3 28-18 43-43 41z" fill="#fbf8f1" stroke="#fbf8f1" stroke-width="4"/>
      <path d="M13 52c7-15 17-25 31-31" stroke="#5e7e4a" stroke-width="4"/>
    </g></svg>`;
};

await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ headless: true });
for (const icon of icons) {
  const page = await browser.newPage({ viewport: { width: icon.size, height: icon.size } });
  await page.setContent(`<style>html,body{margin:0;background:none}svg{display:block}</style>${drawing(icon)}`);
  await writeFile(path.join(folder, icon.file), await page.screenshot({ omitBackground: true }));
  await page.close();
  console.log(`${icon.file}: ${icon.size} × ${icon.size}`);
}
await browser.close();
