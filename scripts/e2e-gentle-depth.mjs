// The gentle depth of the painted plot: its planes lean with the pointer and come
// back, an element still lands where it is put, and nothing moves for a player who
// asked for less motion. Played with a mouse, a finger and reduced motion.
import { chromium } from './load-playwright.mjs';

const baseUrl = process.env.GAME_URL || 'http://127.0.0.1:8787/';
const at = (id, type, x, y) => ({ id, type, x, y, stage: 1, placedAtTurn: 0 });
const garden = {
  placed: [at('r', 'rain', 28, 34), at('h', 'herbspiral', 42, 48), at('p', 'pollinator', 70, 78)],
  shares: 12, budget: 300, pool: 65, goodwill: 0, given: 0, awarded: [], market: [], storySeen: true, introSeen: true, mode: 'free',
  journeyMoments: [], gardenEffects: {}, discovered: [], muted: true, season: 'Summer', seasonTurns: 0, basket: {}, cherryPicks: 0, communityMemory: [],
  seenWildlife: ['worm', 'winecap', 'oyster', 'field', 'bee', 'butterfly', 'bird', 'hedgehog', 'ladybug', 'beetle'],
  gardenReflectionsSeen: [], unlocksSeen: ['sharing', 'seedbank', 'kitchen', 'askgarden', 'seedsaved']
};
let failures = 0;
const errors = [];
const check = (condition, message, evidence) => {
  console.log((condition ? 'PASS  ' : 'FAIL  ') + message + (condition || evidence === undefined ? '' : '\nEvidence: ' + JSON.stringify(evidence, null, 2)));
  if (!condition) failures++;
};
const browser = await chromium.launch({ headless: true });

async function open([width, height], { season = 'Summer', motion = 'no-preference' } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 1180, reducedMotion: motion, locale: 'en-US' });
  await context.addInitScript(state => { if (!localStorage.getItem('permagarden_v2')) localStorage.setItem('permagarden_v2', state); }, JSON.stringify({ ...garden, season }));
  const page = await context.newPage(), asked = [];
  page.on('request', r => asked.push(new URL(r.url()).pathname));
  page.on('pageerror', e => errors.push(width + 'x' + height + ': ' + e.message));
  await page.goto(baseUrl, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__PERMAGARDEN_APP__?.state && document.querySelector('[data-plot]'), null, { timeout: 25000 });
  await page.waitForTimeout(900);
  await calm(page);
  return { page, context, asked };
}
const calm = page => page.evaluate(() => window.__PERMAGARDEN_APP__.setState({ gardenWhisper: null, gardenWhisperQueue: [], gardenReflection: null, gardenReflectionQueue: [], unlockCard: null, guildCard: null, guildCardQueue: [], arrivalQueue: [], returnQueue: [], residentStory: null, pestStory: null, gate: null, visit: null, toast: null }));
// how far the planes and two elements have moved, in pixels
const lean = page => page.evaluate(() => {
  const x = el => parseFloat(getComputedStyle(el).translate) || 0, one = q => document.querySelector(q);
  return { far: x(one('.pg-depth-far')), near: x(one('.pg-depth-near')), leaves: x(one('.pg-depth-leaves')), back: x(one('[data-drag-id="r"]')), front: x(one('[data-drag-id="p"]')) };
});
const settled = page => page.waitForFunction(() => !window.__PERMAGARDEN_APP__._depth.frame, null, { timeout: 15000 });
const over = async (page, fx, fy) => { const b = await page.locator('[data-plot]').boundingBox(); await page.mouse.move(b.x + b.width * fx, b.y + b.height * fy, { steps: 3 }); };

try {
  {
    const { page, context } = await open([1440, 900]);
    const rest = await lean(page);
    check(Object.values(rest).every(v => Math.abs(v) < .05), 'the plot is at rest until the pointer comes', rest);
    await over(page, .1, .5); await settled(page);
    const left = await lean(page);
    check(left.leaves > left.near && left.near > left.back && left.back > 0 && left.far < 0, 'each plane moves more than the one behind it', left);
    check(left.front > left.back && left.leaves < 30, 'an element at the front moves more than one by the fence, and only by a few pixels', left);
    await page.mouse.move(20, 20); await settled(page);
    const home = await lean(page);
    check(Object.values(home).every(v => Math.abs(v) < .05), 'the view comes back when the pointer leaves', home);

    // planting: the view stands still, the element lands under the pointer
    await over(page, .9, .9); await settled(page);
    await page.evaluate(() => window.__PERMAGARDEN_APP__.setState({ plantType: 'birdbath' }));
    await over(page, .56, .58); await settled(page);
    const still = await lean(page);
    check(Math.abs(still.near) < .05, 'the view stands still while something is being planted', still);
    const b = await page.locator('[data-plot]').boundingBox();
    await page.mouse.click(b.x + b.width * .56, b.y + b.height * .58);
    await page.waitForTimeout(300);
    const spot = await page.evaluate(() => { const p = window.__PERMAGARDEN_APP__.state.placed.find(e => e.type === 'birdbath'); return p && { x: p.x, y: p.y }; });
    check(spot && Math.abs(spot.x - 56) < 1 && Math.abs(spot.y - 58) < 1, 'the element stands where the player pointed', spot);
    await calm(page);

    const shadows = await page.evaluate(() => [...document.querySelectorAll('[data-plot] [data-drag-id]')].map(el => ({ id: el.dataset.dragId, cast: !!el.querySelector('.pg-cast img'), hidden: el.querySelector('.pg-cast')?.getAttribute('aria-hidden') })));
    check(shadows.length >= 4 && shadows.every(s => s.cast && s.hidden === 'true'), 'every element throws a shadow that a screen reader does not meet', shadows);
    await context.close();
  }
  // the same painting in four seasons, and in the picture of the reflection
  for (const season of ['Spring', 'Summer', 'Autumn', 'Winter']) {
    const { page, context, asked } = await open([1440, 900], { season });
    const painted = await page.evaluate(() => getComputedStyle(document.querySelector('[data-plot]')).backgroundImage);
    const named = season === 'Summer' ? 'garden-growing.webp' : 'garden-growing-' + season.toLowerCase() + '.webp';
    check(painted.includes(named) && asked.some(p => p.endsWith(named)), season + ' has its own painting of the plot', painted);
    check(!asked.some(p => /garden-(growing|flourishing)/.test(p) && !p.endsWith(named)), season + ' fetches no other season', asked.filter(p => /map-stages/.test(p)));
    await context.close();
  }
  {
    const { page, context } = await open([390, 844]);
    await page.evaluate(() => { const plot = document.querySelector('[data-plot]'), b = plot.getBoundingClientRect(); plot.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'touch', clientX: b.left + 10, clientY: b.top + b.height / 2 })); });
    await settled(page);
    const touched = await lean(page);
    check(touched.near > 1, 'a finger on the plot leans the view too', touched);
    await page.evaluate(() => document.querySelector('[data-plot]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' })));
    await settled(page);
    check(Math.abs((await lean(page)).near) < .05, 'and lets it go');
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the phone does not scroll sideways');
    await context.close();
  }
  {
    const { page, context } = await open([1440, 900], { motion: 'reduce', season: 'Winter' });
    await over(page, .05, .1); await page.waitForTimeout(400);
    const quiet = await lean(page);
    const running = await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect.target?.closest?.('.pg-depth, .pg-token-art, .pg-cast') && a.effect.getComputedTiming().iterations === Infinity).map(a => a.animationName));
    check(Object.values(quiet).every(v => Math.abs(v) < .05) && !running.length, 'with reduced motion the garden keeps still', { quiet, running });
    await context.close();
  }
  check(!errors.length, 'no page errors', errors);
} finally { await browser.close(); }
if (failures) { console.error(failures + ' checks failed'); process.exit(1); }
console.log('Gentle depth: all checks passed.');
