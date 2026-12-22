// Relationships that show as they form, gifts that travel, and the one strip
// that says what to do now. Played on a desktop, a tablet and two phones.
import { chromium } from './load-playwright.mjs';

const baseUrl = process.env.GAME_URL || 'http://127.0.0.1:8787/';
const SIZES = [[1440, 900], [820, 1180], [390, 844], [844, 390]];
const at = (id, type, x, y) => ({ id, type, x, y, stage: 1, placedAtTurn: 0 });
const apart = [at('c', 'compost', 20, 38), at('r', 'rain', 30, 70), at('b', 'crop_leafy', 74, 42), at('h', 'bughotel', 88, 74)];
const SIX = ['soil', 'water', 'food', 'shelter', 'share', 'challenge'];
const base = {
  placed: [], shares: 12, budget: 300, pool: 65, goodwill: 0, given: 0, awarded: [], market: [], storySeen: true, introSeen: true, mode: 'guided',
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

async function open([width, height], garden, motion = 'no-preference') {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 1180, reducedMotion: motion, locale: 'en-US' });
  await context.addInitScript(state => { if (!localStorage.getItem('permagarden_v2')) localStorage.setItem('permagarden_v2', state); }, JSON.stringify({ ...base, ...garden }));
  const page = await context.newPage();
  const tag = width + 'x' + height;
  page.on('pageerror', e => errors.push(tag + ': ' + e.message));
  await page.goto(baseUrl, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__PERMAGARDEN_APP__?.state && document.querySelector('[data-plot]'), null, { timeout: 25000 });
  await page.waitForTimeout(900);
  await calm(page);
  return { page, context, tag };
}
// whatever the garden wants to say first: it is not what these checks are about
const calm = page => page.evaluate(() => window.__PERMAGARDEN_APP__.setState({ gardenWhisper: null, gardenWhisperQueue: [], gardenReflection: null, gardenReflectionQueue: [], unlockCard: null, guildCard: null, guildCardQueue: [], arrivalQueue: [], returnQueue: [], residentStory: null, pestStory: null, gate: null, visit: null, toast: null }));
const strip = page => page.locator('[data-testid="now-strip"]');
const place = (page, type, x, y) => page.evaluate(([t, a, b]) => window.__PERMAGARDEN_APP__.placeType(t, a, b, 'auto'), [type, x, y]);
const pane = page => page.evaluate(() => window.__PERMAGARDEN_APP__.state.phonePane);

try {
  // 1. A relationship is seen when it forms
  for (const size of SIZES) {
    const { page, context, tag } = await open(size, { placed: [at('r', 'rain', 40, 55)] });
    await place(page, 'arch', 53, 52);
    // a new layer may open the garden's reflection first: the relationship waits for it
    await page.waitForTimeout(1600);
    await calm(page);
    await page.waitForSelector('[data-testid="relation-chips"]', { timeout: 8000 });
    await page.waitForTimeout(1200);
    const seen = await page.evaluate(() => {
      const box = el => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
      const chips = box(document.querySelector('[data-testid="relation-chips"]')), plot = box(document.querySelector('[data-plot]'));
      const over = [...document.querySelectorAll('[data-plot] [data-drag-id] img, .pg-toast')].filter(el => el.offsetParent).map(box).filter(q => Math.min(q.r, chips.r) - Math.max(q.l, chips.l) > 6 && Math.min(q.b, chips.b) - Math.max(q.t, chips.t) > 6);
      return { text: document.querySelector('[data-testid="relation-chips"]').innerText.trim(), icons: document.querySelectorAll('[data-testid="relation-chips"] svg').length, lines: document.querySelectorAll('.pg-relation-art path, .pg-relation path').length,
        said: document.querySelector('[data-testid="relation-announcement"]').textContent, live: document.querySelector('[data-testid="relation-announcement"]').closest('[aria-live]')?.getAttribute('aria-live'),
        inside: chips.l >= plot.l - 1 && chips.r <= plot.r + 1 && chips.t >= plot.t - 1 && chips.b <= plot.b + 1, over: over.length };
    });
    check(/^Rain harvesting → .+: water$/.test(seen.text) && seen.icons === 1 && seen.lines >= 1, `${tag}: the pair, the direction and the help are named beside a line`, seen);
    check(/^New close relationship\. Rain harvesting → /.test(seen.said) && seen.live === 'polite', `${tag}: and said politely to a screen reader`, seen);
    check(seen.inside && !seen.over, `${tag}: the chip stays on the plot and covers no element or toast`, seen);
    if (size === SIZES[0]) {
      await page.waitForTimeout(6500);
      check(await page.evaluate(() => !document.querySelector('[data-testid="relation-chips"], .pg-relation') && !window.__PERMAGARDEN_APP__.state.linkFx), `${tag}: and it all goes away again`);
      await page.evaluate(() => window.__PERMAGARDEN_APP__.moveElement('r', 41, 55));
      await page.waitForTimeout(900);
      check(await page.evaluate(() => !window.__PERMAGARDEN_APP__.state.linkFx), `${tag}: a relationship that already stood is not told twice`);
    }
    await context.close();
  }
  {
    const { page, context } = await open(SIZES[2], { placed: [at('r', 'rain', 40, 55)] }, 'reduce');
    await place(page, 'arch', 53, 52);
    await page.waitForTimeout(1600);
    await calm(page);
    await page.waitForSelector('[data-testid="relation-chips"]', { timeout: 8000 });
    await page.waitForTimeout(300);
    const moving = await page.evaluate(() => document.getAnimations().filter(a => a.effect?.target?.closest?.('.pg-relation, .pg-relation-chips, .pg-relation-art') && a.playState === 'running' && (a.effect.getComputedTiming().duration || 0) > 50).length);
    check(moving === 0 && await page.locator('[data-testid="relation-chips"]').isVisible(), 'reduced motion: the same line and names, standing still', { moving });
    await context.close();
  }

  // 2. The gift travels, is answered, and is heard of again
  for (const size of SIZES) {
    const { page, context, tag } = await open(size, { placed: apart, basket: { cherries: 2 } });
    const before = await page.evaluate(() => { const s = window.__PERMAGARDEN_APP__.state; return { shares: s.shares, budget: s.budget, pool: s.pool }; });
    await strip(page).click();
    if (size[0] < 768 || size[1] < 600) check(await pane(page) === 'community', `${tag}: the strip leads to the community table`);
    await page.evaluate(() => { window.__flights = 0; new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(n => { if (n.classList?.contains('pg-gift-flight')) window.__flights++; }))).observe(document.body, { childList: true }); });
    await page.locator('.pg-share-call').first().click();
    await page.waitForTimeout(700);
    const gift = await page.evaluate(() => { const s = window.__PERMAGARDEN_APP__.state, note = document.querySelector('.pg-community-memory.is-fresh'), r = note?.getBoundingClientRect(); return { flights: window.__flights, text: note?.innerText, seen: !!r && r.top < innerHeight && r.bottom > 0, person: s.communityMemory[0]?.person, words: s.communityMemory[0]?.text, shares: s.shares, budget: s.budget, pool: s.pool }; });
    check(gift.flights === 1, `${tag}: the cherries fly to the table`, gift);
    check(!!gift.text && gift.seen && gift.text.includes(gift.person) && gift.text.includes(gift.words) && /On the table/.test(gift.text), `${tag}: a villager answers in view`, gift);
    check(gift.shares === before.shares && gift.budget === before.budget && gift.pool > before.pool, `${tag}: the giver is not paid, the shared pool grows`, { before, gift });
    if (size === SIZES[0]) {
      await page.waitForTimeout(1200);
      check(await page.locator('.pg-gift-flight').count() === 0, `${tag}: nothing is left flying`);
      await calm(page);
      await page.locator('.pg-next-season').first().click();
      await page.waitForFunction(() => window.__PERMAGARDEN_APP__.state.gate, null, { timeout: 8000 });
      await page.evaluate(() => window.__PERMAGARDEN_APP__.gateSkip());
      for (let i = 0; i < 40 && !(await page.evaluate(() => window.__PERMAGARDEN_APP__.state.communityMemory.some(m => m.became) && !!window.__PERMAGARDEN_APP__.state.toast)); i++) { await page.waitForTimeout(400); if (i % 5 === 4) await page.evaluate(() => { const a = window.__PERMAGARDEN_APP__; if (a.activeDialogKey()) a.setState({ gate: null, visit: null, gardenReflection: null, gardenReflectionQueue: [], guildCard: null, guildCardQueue: [], unlockCard: null }); }); }
      const news = await page.evaluate(() => { const s = window.__PERMAGARDEN_APP__.state; return { notes: s.communityMemory.map(m => [m.text, !!m.became]), toast: s.toast, seen: document.querySelector('.pg-community-memory')?.innerText }; });
      check(news.notes.filter(n => n[1]).length === 1 && news.notes.length === 1 && /What became of your gift/.test(news.seen || ''), `${tag}: a season later the village tells what became of it, once`, news);
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.__PERMAGARDEN_APP__?.state && document.querySelector('.pg-community-memory'), null, { timeout: 25000 });
      check(await page.evaluate(() => window.__PERMAGARDEN_APP__.state.communityMemory[0].became === true && /What became of your gift/.test(document.querySelector('.pg-community-memory').innerText)), `${tag}: and the garden remembers it after a reload`);
    }
    await context.close();
  }
  {
    // a garden saved by an older version, and one with nonsense in it
    const { page, context } = await open(SIZES[0], { placed: apart, communityMemory: [{ id: 'old', person: 'Camille', text: 'Camille will find a use.' }, { id: 'bad', person: 7, text: 'x', gift: 'constructor', kind: 'toString', turn: 'soon' }] });
    const memory = await page.evaluate(() => window.__PERMAGARDEN_APP__.state.communityMemory);
    check(memory.length === 2 && !memory[0].gift && !memory[1].gift && !memory[1].kind, 'old and damaged notes load without a gift', memory);
    await context.close();
  }

  // 3. One strip, from the first act to the completed journey
  for (const size of SIZES) {
    const { page, context, tag } = await open(size, {});
    const phone = size[0] < 768 || size[1] < 600;
    const box = await strip(page).boundingBox();
    check(await strip(page).count() === 1 && /Choose compost or mulch/.test(await strip(page).innerText()) && box.height >= 44, `${tag}: the first act says what to do now, once`, { box });
    await strip(page).click();
    await page.waitForTimeout(500);
    check(await page.evaluate(() => /compost|mulch/.test(document.activeElement?.closest('[data-drag-type]')?.getAttribute('data-drag-type') || document.activeElement?.querySelector?.('[data-drag-type]')?.getAttribute('data-drag-type') || '')), `${tag}: and leads to the right element`, await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 200)));
    if (phone) check(await pane(page) === 'build', `${tag}: in the build tab`);
    await context.close();

    const six = await open(size, { placed: apart, journeyMoments: SIX, sharedActs: 1, season: 'Autumn', seasonTurns: 1 });
    const said = await strip(six.page).innerText();
    check(/Just one thing left: bring Rain harvesting and Leafy greens close together\./.test(said), `${tag}: six acts without a relationship name the pair to bring together`, said);
    await strip(six.page).click();
    await six.page.waitForTimeout(300);
    check(await six.page.evaluate(() => window.__PERMAGARDEN_APP__.state.movingPlacedId) === 'r', `${tag}: and one of them is ready to be moved`);
    await six.page.evaluate(() => { const a = window.__PERMAGARDEN_APP__; a.moveElement('r', 62, 45); a.setState({ movingPlacedId: null }); });
    await six.page.waitForTimeout(400);
    const year = await strip(six.page).innerText();
    check(/whole year: 1 of 4 seasons/.test(year), `${tag}: then the garden asks for a whole year`, year);
    await six.page.evaluate(() => window.__PERMAGARDEN_APP__.setState({ seasonTurns: 4, finaleSeen: true }));
    await six.page.waitForTimeout(300);
    check(/Look back at your first garden cycle/.test(await strip(six.page).innerText()), `${tag}: and after it leads to the reflection`);
    await calm(six.page);
    await strip(six.page).click();
    await six.page.waitForTimeout(700);
    check(await six.page.evaluate(() => window.__PERMAGARDEN_APP__.state.showSummary), `${tag}: which opens`);
    await six.page.evaluate(() => window.__PERMAGARDEN_APP__.setState({ showSummary: false }));
    await six.page.waitForTimeout(400);
    const next = await strip(six.page).innerText();
    check(!/Look back/.test(next) && next.trim().length > 8, `${tag}: and afterwards it points onward`, next);
    await six.context.close();
  }
  {
    const { page, context } = await open(SIZES[0], { mode: 'explore' });
    check(await strip(page).count() === 0, 'free play is never told what to do');
    await context.close();
  }
  check(errors.length === 0, 'no page errors', errors);
} finally {
  await browser.close();
}
if (failures) { console.log(`\n${failures} check(s) failed.`); process.exit(1); }
console.log('\nRelationships, gifts and the Now strip OK.');
