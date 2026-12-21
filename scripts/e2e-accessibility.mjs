import { chromium } from './load-playwright.mjs';

const baseUrl = process.env.GAME_URL || 'http://127.0.0.1:8787/';
const storeKey = 'permagarden_v2';

const check = (condition, message, evidence) => {
  if (!condition) {
    const detail = evidence === undefined ? '' : '\nEvidence: ' + JSON.stringify(evidence, null, 2);
    throw new Error(message + detail);
  }
  console.log('PASS  ' + message);
};

const savedState = overrides => ({
  placed: [],
  shares: 10,
  budget: 300,
  pool: 65,
  goodwill: 0,
  given: 0,
  awarded: [],
  market: [],
  storySeen: true,
  introSeen: true,
  mode: 'explore',
  journeyMoments: [],
  gardenEffects: {},
  communityMemory: [],
  reflectionOpened: false,
  endingSeen: false,
  discovered: [],
  seenWildlife: [],
  sharedActs: 0,
  unlocksSeen: ['sharing', 'seedbank', 'kitchen', 'askgarden', 'seedsaved'],
  muted: true,
  playerName: '',
  season: 'Summer',
  springBonusDone: false,
  autumnHarvestDone: false,
  rakeRewardDone: false,
  springForageDone: false,
  springSprouts: 0,
  leafPiles: 0,
  cherryPicks: 0,
  basket: {},
  materials: {},
  harvestEver: false,
  gatesPlayed: {},
  guests: [],
  visitsDone: {},
  ...overrides
});

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  reducedMotion: 'no-preference'
});
const page = await context.newPage();
const browserErrors = [];
page.on('pageerror', error => browserErrors.push('pageerror: ' + error.message));
page.on('console', message => {
  if (message.type() === 'error') browserErrors.push('console: ' + message.text());
});

const waitForApp = async () => {
  await page.waitForFunction(() => window.__PERMAGARDEN_APP__, null, { timeout: 15000 });
  await page.waitForTimeout(100);
};

const setAppState = async patch => {
  await page.evaluate(async next => {
    const app = window.__PERMAGARDEN_APP__;
    // These checks inject a dialog directly into state. Keep unrelated narrative
    // schedulers quiet so a legitimately queued story/unlock cannot become the
    // topmost dialog and consume Escape before the dialog under test.
    const quiet = {
      residentStory: null,
      pestStory: null,
      unlockCard: null,
      gardenWhisper: null,
      gardenReflection: null,
      gardenCinematic: null
    };
    await new Promise(resolve => app.setState({ ...app.state, ...quiet, ...next }, resolve));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, patch);
};

const appState = keys => page.evaluate(requested => {
  const state = window.__PERMAGARDEN_APP__.state;
  return Object.fromEntries(requested.map(key => [key, state[key]]));
}, keys);

const cssTimeInMilliseconds = value => {
  const first = String(value).split(',')[0].trim();
  if (first.endsWith('ms')) return Number.parseFloat(first);
  if (first.endsWith('s')) return Number.parseFloat(first) * 1000;
  return Number.NaN;
};

try {
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await waitForApp();
  await page.evaluate(({ key, state }) => {
    localStorage.setItem(key, JSON.stringify(state));
    sessionStorage.clear();
  }, {
    key: storeKey,
    state: savedState({
      discovered: ['classroom'],
      placed: [{ id: 'nudge-1', type: 'compost', x: 50, y: 50 }]
    })
  });
  await page.reload({ waitUntil: 'networkidle' });
  await waitForApp();
  await page.evaluate(() => {
    const app = window.__PERMAGARDEN_APP__;
    for (const key of ['_residentStoryT', '_pestStoryT', '_unlockT', '_whisperStartT', '_reflectionT']) {
      if (app[key]) clearTimeout(app[key]);
      app[key] = null;
    }
  });

  // -----------------------------------------------------------------------
  // The central interactive surface is exposed as a named landmark.
  // -----------------------------------------------------------------------
  const plot = page.locator('[data-plot="1"]');
  const plotSemantics = await plot.evaluate(element => ({
    role: element.getAttribute('role'),
    tabIndex: element.tabIndex,
    label: element.getAttribute('aria-label')
  }));
  check(
    plotSemantics.role === 'region' && plotSemantics.tabIndex === 0 && /garden plot/i.test(plotSemantics.label || ''),
    'the garden plot is a named, keyboard-focusable region',
    plotSemantics
  );

  // -----------------------------------------------------------------------
  // Bird multi-select: real disabled state until exactly three choices.
  // -----------------------------------------------------------------------
  await setAppState({ visit: { key: 'bird', status: 'ask', picked: [] }, visitSeason: 'Summer' });
  const confirmMenu = page.getByRole('button', { name: /Offer the menu/i });
  const initialConfirm = {
    disabled: await confirmMenu.isDisabled(),
    disabledAttribute: await confirmMenu.getAttribute('disabled'),
    ariaDisabled: await confirmMenu.getAttribute('aria-disabled')
  };
  check(
    initialConfirm.disabled && initialConfirm.disabledAttribute !== null && initialConfirm.ariaDisabled === 'true',
    'the bird-menu confirmation is truly disabled before a valid selection',
    initialConfirm
  );

  for (const option of ['Mealworms & caterpillars', 'Spiders', 'Autumn berries']) {
    await page.getByRole('button', { name: option, exact: true }).click();
  }
  const validConfirm = {
    disabled: await confirmMenu.isDisabled(),
    disabledAttribute: await confirmMenu.getAttribute('disabled'),
    ariaDisabled: await confirmMenu.getAttribute('aria-disabled')
  };
  check(
    !validConfirm.disabled && validConfirm.disabledAttribute === null && validConfirm.ariaDisabled === 'false',
    'the bird-menu confirmation becomes operable after three valid selections',
    validConfirm
  );

  // -----------------------------------------------------------------------
  // Deferring must preserve the opportunity and must not consume the visit.
  // -----------------------------------------------------------------------
  await setAppState({
    visit: { key: 'bird', status: 'ask', picked: [0, 1, 2] },
    visitsDone: { bee: 'won' },
    guests: ['bee']
  });
  await page.getByRole('button', { name: /Not now; let this visitor return another season/i }).click();
  await page.waitForFunction(() => window.__PERMAGARDEN_APP__.state.visit === null);
  const deferred = await appState(['visit', 'visitsDone', 'guests']);
  check(
    deferred.visit === null &&
      deferred.visitsDone.bee === 'won' &&
      !Object.prototype.hasOwnProperty.call(deferred.visitsDone, 'bird') &&
      JSON.stringify(deferred.guests) === JSON.stringify(['bee']),
    'Not now defers the visitor without consuming or recording the attempt',
    deferred
  );

  // Escape has the same defer behaviour for a question, but closes a result.
  await setAppState({
    visit: { key: 'bird', status: 'ask', picked: [] },
    visitsDone: { bee: 'won' },
    guests: ['bee'],
    seenWildlife: [],
    arrivalQueue: []
  });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__PERMAGARDEN_APP__.state.visit === null);
  const escapedAsk = await appState(['visit', 'visitsDone', 'seenWildlife', 'arrivalQueue']);
  check(
    escapedAsk.visit === null &&
      !Object.prototype.hasOwnProperty.call(escapedAsk.visitsDone, 'bird') &&
      escapedAsk.seenWildlife.length === 0 &&
      escapedAsk.arrivalQueue.length === 0,
    'Escape defers an unanswered visitor instead of consuming it',
    escapedAsk
  );

  await setAppState({
    visit: { key: 'bird', status: 'won', picked: [0, 1, 2] },
    visitsDone: { bird: 'won' },
    guests: ['bird'],
    seenWildlife: [],
    arrivalQueue: []
  });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__PERMAGARDEN_APP__.state.visit === null);
  const escapedResult = await appState(['visit', 'visitsDone', 'seenWildlife', 'arrivalQueue']);
  check(
    escapedResult.visit === null &&
      escapedResult.visitsDone.bird === 'won' &&
      escapedResult.seenWildlife.includes('bird') &&
      escapedResult.arrivalQueue.includes('bird'),
    'Escape closes a completed visitor result and preserves its earned outcome',
    escapedResult
  );

  // Dismiss the queued arrival card before testing the connections dialog.
  await setAppState({ arrivalQueue: [], guildCard: null, guildReview: false, showGuilds: true });
  const guildDialog = page.locator('[data-pg-dialog="guild-list"]');
  await guildDialog.waitFor({ state: 'visible' });

  const discoveredGuild = guildDialog.getByRole('button', { name: /discovered design connection Outdoor classroom/i });
  await discoveredGuild.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PERMAGARDEN_APP__.state.guildCard === 'classroom');
  const openedGuild = await appState(['guildCard', 'guildReview', 'showGuilds']);
  check(
    openedGuild.guildCard === 'classroom' && openedGuild.guildReview === true && openedGuild.showGuilds === false,
    'a discovered design-connection row opens from the keyboard',
    openedGuild
  );

  await setAppState({ guildCard: null, guildReview: false, showGuilds: true });
  await guildDialog.waitFor({ state: 'visible' });
  const lockedGuild = guildDialog.locator('[role="button"][aria-disabled="true"]').first();
  const lockedLabel = await lockedGuild.getAttribute('aria-label');
  await lockedGuild.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(80);
  await page.keyboard.press('Space');
  await page.waitForTimeout(80);
  const lockedAttempt = await appState(['guildCard', 'showGuilds']);
  check(
    lockedAttempt.guildCard === null && lockedAttempt.showGuilds === true,
    'an undiscovered design-connection row does not activate from Enter or Space',
    { lockedLabel, ...lockedAttempt }
  );

  // -----------------------------------------------------------------------
  // Placed elements expose meaningful arrow-key movement.
  // -----------------------------------------------------------------------
  await setAppState({ showGuilds: false, placed: [{ id: 'nudge-1', type: 'compost', x: 50, y: 50 }] });
  const placedElement = page.locator('[data-drag-id="nudge-1"]');
  await placedElement.focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => window.__PERMAGARDEN_APP__.state.placed[0].x === 53);
  const nudged = await page.evaluate(() => window.__PERMAGARDEN_APP__.state.placed[0]);
  check(
    nudged.x === 53 && nudged.y === 50,
    'a focused garden element moves by one keyboard step with an arrow key',
    nudged
  );

  // -----------------------------------------------------------------------
  // Reduced-motion preference suppresses the garden's continuous motion.
  // -----------------------------------------------------------------------
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(50);
  const reducedMotion = await plot.evaluate(element => {
    const animated = Array.from(element.querySelectorAll('*')).find(node => node.style?.animationName === 'pg-sway');
    const transitioning = Array.from(element.querySelectorAll('*')).find(node => node.style?.transitionProperty?.includes('transform'));
    if (!animated || !transitioning) {
      return { foundAnimated: Boolean(animated), foundTransitioning: Boolean(transitioning) };
    }
    const animationStyle = getComputedStyle(animated);
    const transitionStyle = getComputedStyle(transitioning);
    return {
      foundAnimated: true,
      foundTransitioning: true,
      animationName: animationStyle.animationName,
      animationDuration: animationStyle.animationDuration,
      animationIterations: animationStyle.animationIterationCount,
      transitionDuration: transitionStyle.transitionDuration
    };
  });
  check(
    reducedMotion.foundAnimated &&
      reducedMotion.foundTransitioning &&
      cssTimeInMilliseconds(reducedMotion.animationDuration) <= 0.001 &&
      cssTimeInMilliseconds(reducedMotion.transitionDuration) <= 0.001 &&
      reducedMotion.animationIterations === '1',
    'prefers-reduced-motion effectively disables garden animation and transitions',
    reducedMotion
  );

  // -----------------------------------------------------------------------
  // High-density displays: the dialog itself must not acquire a UA outline,
  // while the first keyboard control still receives the deliberate focus ring.
  // -----------------------------------------------------------------------
  const dprContext = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 2,
    reducedMotion: 'reduce'
  });
  try {
    const dprPage = await dprContext.newPage();
    await dprPage.goto(baseUrl, { waitUntil: 'networkidle' });
    await dprPage.waitForFunction(() => window.__PERMAGARDEN_APP__, null, { timeout: 15000 });
    await dprPage.evaluate(({ key, state }) => {
      localStorage.setItem(key, JSON.stringify(state));
    }, {
      key: storeKey,
      state: savedState({
        placed: [{ id: 'seedbank-focus', type: 'seedbank', x: 52, y: 64 }]
      })
    });
    await dprPage.reload({ waitUntil: 'networkidle' });
    await dprPage.waitForFunction(() => window.__PERMAGARDEN_APP__, null, { timeout: 15000 });
    await dprPage.evaluate(async () => {
      const app = window.__PERMAGARDEN_APP__;
      await new Promise(resolve => app.setState({ seedbankOpen: true }, resolve));
    });
    const dprDialog = dprPage.locator('[data-pg-dialog="seedbank"]');
    await dprDialog.waitFor({ state: 'visible' });
    await dprDialog.focus();
    const dialogFocus = await dprDialog.evaluate(element => {
      const style = getComputedStyle(element);
      return {
        devicePixelRatio,
        active: document.activeElement === element,
        outlineStyle: style.outlineStyle,
        outlineWidth: style.outlineWidth,
        borderTopWidth: style.borderTopWidth
      };
    });
    check(
      dialogFocus.devicePixelRatio === 2 &&
        dialogFocus.active &&
        dialogFocus.outlineStyle === 'none',
      'a focused dialog has no stray UA outline at 2x display scale',
      dialogFocus
    );

    await dprPage.keyboard.press('Tab');
    const controlFocus = await dprPage.evaluate(() => {
      const active = document.activeElement;
      const style = getComputedStyle(active);
      return {
        tag: active?.tagName || '',
        outlineStyle: style.outlineStyle,
        outlineWidth: style.outlineWidth,
        boxShadow: style.boxShadow
      };
    });
    check(
      controlFocus.tag === 'BUTTON' &&
        controlFocus.outlineStyle === 'solid' &&
        Number.parseFloat(controlFocus.outlineWidth) >= 3,
      'keyboard focus remains visibly styled inside the 2x dialog',
      controlFocus
    );
  } finally {
    await dprContext.close();
  }

  // -----------------------------------------------------------------------
  // Dialogs stand above the header and the garden, open at their title, and
  // can always be closed. The plot keeps its room beside full panels.
  // -----------------------------------------------------------------------
  for (const [name, width, height] of [['phone', 390, 844], ['landscape phone', 844, 390], ['desktop', 1440, 900]]) {
    const layerContext = await browser.newContext({ viewport: { width, height }, hasTouch: width < 1000, reducedMotion: 'reduce' });
    try {
      const layerPage = await layerContext.newPage();
      await layerPage.goto(baseUrl, { waitUntil: 'networkidle' });
      await layerPage.waitForFunction(() => window.__PERMAGARDEN_APP__, null, { timeout: 15000 });
      await layerPage.evaluate(({ key, state }) => {
        localStorage.setItem(key, JSON.stringify(state));
        sessionStorage.clear();
      }, { key: storeKey, state: savedState({ placed: [{ id: 'layer-1', type: 'compost', x: 50, y: 50 }, { id: 'layer-2', type: 'mulch', x: 25, y: 60 }, { id: 'layer-3', type: 'hugel', x: 70, y: 70 }], basket: { cherries: 2, apples: 2, roots: 2 } }) });
      await layerPage.reload({ waitUntil: 'networkidle' });
      await layerPage.waitForFunction(() => window.__PERMAGARDEN_APP__, null, { timeout: 15000 });
      const show = patch => layerPage.evaluate(async next => {
        const app = window.__PERMAGARDEN_APP__;
        for (const key of ['_residentStoryT', '_pestStoryT', '_unlockT', '_whisperStartT', '_reflectionT']) {
          if (app[key]) clearTimeout(app[key]);
          app[key] = null;
        }
        if (next.arrivalQueue?.[0] === 'first') next = { ...next, arrivalQueue: [...app.activeOf(app.state.placed)].slice(0, 1) };
        if (next.gate) next = { ...next, gate: { ...next.gate, d: app.gateDefs()[next.gate.key].init(app.state, next.gate.target) } };
        await new Promise(resolve => app.setState({ residentStory: null, pestStory: null, unlockCard: null, gardenWhisper: null, gardenReflection: null, gardenCinematic: null, guildCard: null, visit: null, arrivalQueue: [], intro: false, story: false, helpAgain: false, showSummary: false, gate: null, ...next }, resolve));
        await new Promise(resolve => setTimeout(resolve, 250));
      }, patch);
      // every button of the open dialog that is on the screen can really be pressed
      const covered = () => layerPage.evaluate(() => {
        const dialog = [...document.querySelectorAll('[role="dialog"]')].filter(element => element.getBoundingClientRect().width > 1).pop();
        if (!dialog) return ['no dialog'];
        return [...dialog.querySelectorAll('button')].filter(button => {
          const box = button.getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2;
          if (box.width < 2 || x < 0 || y < 0 || x > innerWidth || y > innerHeight || button.closest('[inert]')) return false;
          const top = document.elementFromPoint(x, y);
          return !!top && !dialog.contains(top);
        }).map(button => button.getAttribute('aria-label') || button.textContent.trim());
      });
      const layered = async (label, patch) => {
        await show(patch);
        const hidden = await covered();
        check(hidden.length === 0, `${name}: nothing covers the ${label}`, hidden);
      };
      await layered('first wildlife moment', { arrivalQueue: ['first'], selectedPlacedId: 'layer-1', gardenWhisper: { key: 'soil', text: 'I hold the water now.' } });
      check(await layerPage.locator('.pg-band .pg-garden-whisper').count() === 0, `${name}: the speech bubble waits while a dialog is open`);
      await layered('visitor question', { visit: { key: 'bird', status: 'ask', picked: [] }, visitSeason: 'Summer' });
      await layered('story', { story: true, storyStarted: true, storyScene: 0 });
      await layered('ending', { showSummary: true, mode: 'guided', endingSeen: true });
      const close = await layerPage.locator('.pg-summary-close').boundingBox();
      check(close.width >= 44 && close.height >= 44, `${name}: the ending's close button is a full touch target`, close);
      await layerPage.getByTestId('summary-keep-caring').click();
      await layerPage.waitForFunction(() => !window.__PERMAGARDEN_APP__.state.showSummary);
      await layered('help', { intro: true, helpAgain: true });
      check(await layerPage.getByTestId('howto').count() === 1, `${name}: the help shows how to play`);
      await layerPage.getByTestId('help-close').click();
      await layerPage.waitForFunction(() => !window.__PERMAGARDEN_APP__.state.intro);
      await show({ intro: true, helpAgain: true });
      await layerPage.keyboard.press('Escape');
      await layerPage.waitForFunction(() => !window.__PERMAGARDEN_APP__.state.intro);
      for (const key of ['compost', 'kitchen', 'hugel', 'shelter']) {
        await show({ gate: { key, target: 'Autumn', status: 'brief' } });
        const scroll = await layerPage.locator('[data-pg-dialog="gate"]').evaluate(element => [element, ...element.querySelectorAll('*')].reduce((most, part) => Math.max(most, part.scrollTop), 0));
        check(scroll === 0, `${name}: the ${key} challenge opens at its title`, scroll);
      }
      await show({});
      if (name === 'desktop') {
        const plotBox = await layerPage.locator('#pg-garden-plot').boundingBox();
        check(plotBox.height >= 340, 'desktop: full panels leave the plot its room', plotBox);
      }
    } finally {
      await layerContext.close();
    }
  }

  check(browserErrors.length === 0, 'no browser console or runtime errors were recorded', browserErrors);
  console.log('ACCESSIBILITY REGRESSION COMPLETE');
} finally {
  await context.close();
  await browser.close();
}
