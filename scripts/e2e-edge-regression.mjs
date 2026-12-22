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
  mode: 'guided',
  journeyMoments: [],
  gardenEffects: {},
  communityMemory: [],
  reflectionOpened: false,
  endingSeen: false,
  discovered: [],
  seenWildlife: [],
  sharedActs: 0,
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
const browserErrors = [];

const openState = async initialState => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.on('pageerror', error => browserErrors.push('pageerror: ' + error.message));
  page.on('console', message => {
    if (message.type() === 'error') browserErrors.push('console: ' + message.text());
  });

  // Load the origin once, then replace the fresh boot save. This intentionally
  // clears pg_session so the next navigation behaves like a new browser session.
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__PERMAGARDEN_APP__, null, { timeout: 15000 });
  await page.evaluate(({ key, state }) => {
    localStorage.setItem(key, JSON.stringify(state));
    sessionStorage.clear();
  }, { key: storeKey, state: initialState });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__PERMAGARDEN_APP__, null, { timeout: 15000 });
  await page.waitForTimeout(120);
  return { context, page };
};

const setAppState = async (page, patch) => {
  await page.evaluate(async next => {
    const app = window.__PERMAGARDEN_APP__;
    await new Promise(resolve => app.setState({ ...app.state, ...next }, resolve));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, patch);
};

const actionableCount = locator => locator.evaluateAll(elements => elements.filter(element => {
  const style = getComputedStyle(element);
  const hidden = style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0;
  const disabled = element.hasAttribute('disabled') || element.getAttribute('aria-disabled') === 'true';
  return !hidden && !disabled;
}).length);

const physicalGarden = () => [
  // These intentionally clear both the Guided type checks and the stricter
  // Free Garden system thresholds without accidentally forming a guild.
  { id: 'soil-1', type: 'compost', x: 8, y: 82 },
  { id: 'soil-2', type: 'mulch', x: 22, y: 82 },
  { id: 'water-1', type: 'rain', x: 8, y: 18 },
  // Close enough to the rain store to create one useful system relationship,
  // while still avoiding any of the seven named guild pairs.
  { id: 'food-1', type: 'appletree', x: 22, y: 20 },
  { id: 'food-2', type: 'herbspiral', x: 88, y: 18 },
  { id: 'habitat-1', type: 'pollinator', x: 88, y: 82 },
  { id: 'habitat-2', type: 'bughotel', x: 47, y: 18 }
];

try {
  // -------------------------------------------------------------------------
  // Persistence: season and every seasonal counter survive a fresh session.
  // -------------------------------------------------------------------------
  {
    const { context, page } = await openState(savedState());
    const roundTripSeason = async expected => {
      await setAppState(page, expected);
      const persisted = await page.evaluate(key => {
        const app = window.__PERMAGARDEN_APP__;
        app.persist();
        return JSON.parse(localStorage.getItem(key));
      }, storeKey);
      await page.evaluate(() => sessionStorage.clear());
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.__PERMAGARDEN_APP__);
      const restored = await page.evaluate(() => {
        const state = window.__PERMAGARDEN_APP__.state;
        return {
          season: state.season,
          cherryPicks: state.cherryPicks,
          springSprouts: state.springSprouts,
          leafPiles: state.leafPiles
        };
      });
      return { persisted, restored };
    };

    const autumnRoundTrip = await roundTripSeason({
      season: 'Autumn', cherryPicks: 0, springSprouts: 0, leafPiles: 2
    });
    check(
      autumnRoundTrip.persisted.leafPiles === 2 &&
        autumnRoundTrip.restored.season === 'Autumn' &&
        autumnRoundTrip.restored.leafPiles === 2,
      'an Autumn reload preserves both the season and remaining leaf piles',
      autumnRoundTrip
    );

    const summerRoundTrip = await roundTripSeason({
      season: 'Summer', cherryPicks: 1, springSprouts: 0, leafPiles: 0
    });
    check(
      summerRoundTrip.persisted.cherryPicks === 1 &&
        summerRoundTrip.restored.season === 'Summer' &&
        summerRoundTrip.restored.cherryPicks === 1,
      'a Summer reload does not regenerate harvested cherries',
      summerRoundTrip
    );

    const springRoundTrip = await roundTripSeason({
      season: 'Spring', cherryPicks: 0, springSprouts: 2, leafPiles: 0
    });
    check(
      springRoundTrip.persisted.springSprouts === 2 &&
        springRoundTrip.restored.season === 'Spring' &&
        springRoundTrip.restored.springSprouts === 2,
      'a Spring reload preserves the remaining forage counter',
      springRoundTrip
    );
    await context.close();
  }

  // -------------------------------------------------------------------------
  // Season state machine: active/no-op and chronological transitions only.
  // -------------------------------------------------------------------------
  {
    const { context, page } = await openState(savedState({
      mode: 'explore',
      season: 'Summer',
      cherryPicks: 1,
      basket: { cherries: 2 }
    }));
    const seasonEvidence = await page.evaluate(async () => {
      const app = window.__PERMAGARDEN_APP__;
      const wait = () => new Promise(resolve => setTimeout(resolve, 140));
      const originalPickGate = app.pickGate;
      app.pickGate = () => null;

      const initial = {
        season: app.state.season,
        cherryPicks: app.state.cherryPicks,
        basket: { ...(app.state.basket || {}) },
        pool: app.state.pool
      };
      app.applySeason('Summer');
      await wait();
      const afterActive = {
        season: app.state.season,
        cherryPicks: app.state.cherryPicks,
        basket: { ...(app.state.basket || {}) },
        pool: app.state.pool,
        gate: app.state.gate
      };

      app.applySeason('Winter');
      await wait();
      const afterSkippedTarget = app.state.season;

      app.applySeason('Autumn');
      await wait();
      const afterNext = app.state.season;

      app.applySeason('Spring');
      await wait();
      const afterSecondSkippedTarget = app.state.season;

      app.applySeason('Winter');
      await wait();
      const afterSecondNext = app.state.season;
      app.pickGate = originalPickGate;
      return { initial, afterActive, afterSkippedTarget, afterNext, afterSecondSkippedTarget, afterSecondNext };
    });
    check(
      JSON.stringify(seasonEvidence.afterActive) === JSON.stringify({ ...seasonEvidence.initial, gate: null }),
      'choosing the active season is a complete no-op',
      seasonEvidence
    );
    check(
      seasonEvidence.afterSkippedTarget === 'Summer' &&
        seasonEvidence.afterNext === 'Autumn' &&
        seasonEvidence.afterSecondSkippedTarget === 'Autumn' &&
        seasonEvidence.afterSecondNext === 'Winter',
      'season progression accepts only the next chronological season',
      seasonEvidence
    );
    await context.close();
  }

  // -------------------------------------------------------------------------
  // Consequences: relationship loss, capped effects and unique garden voice.
  // -------------------------------------------------------------------------
  {
    const { context, page } = await openState(savedState({ mode: 'explore' }));
    const systemsEvidence = await page.evaluate(async () => {
      const app = window.__PERMAGARDEN_APP__;
      const wait = () => new Promise(resolve => setTimeout(resolve, 140));

      await new Promise(resolve => app.setState({
        ...app.state,
        placed: [
          { id: 'rain-link', type: 'rain', x: 20, y: 24 },
          { id: 'food-link', type: 'hugel', x: 22, y: 25 }
        ],
        gardenEffects: {},
        journeyMoments: [],
        toast: null,
        gardenPulse: null,
        gardenWhisper: null
      }, resolve));
      const waterBeforeMove = app.gardenSystems(app.state).values.water;
      app.moveElement('rain-link', 92, 90);
      await wait();
      const waterAfterMove = app.gardenSystems(app.state).values.water;
      const moveToast = app.state.toast;

      const challengeBase = {
        ...app.state,
        placed: [
          { id: 'rain-effect', type: 'rain', x: 25, y: 60 },
          { id: 'compost-effect', type: 'compost', x: 70, y: 60 }
        ],
        gardenEffects: {},
        journeyMoments: [],
        gardenWhisper: null
      };
      const rainBaseline = app.gardenSystems(challengeBase).values.water;
      const firstRain = app.applyChallengeImpact(challengeBase, 'rain');
      const firstRainWater = app.gardenSystems(firstRain).values.water;
      const repeatedRain = app.applyChallengeImpact(firstRain, 'rain');
      const repeatedRainWater = app.gardenSystems(repeatedRain).values.water;
      const withoutRain = { ...repeatedRain, placed: repeatedRain.placed.filter(item => item.type !== 'rain') };
      const withoutRainEffect = app.gardenSystems(withoutRain).values.water;
      const withoutRainBaseline = app.gardenSystems({ ...withoutRain, gardenEffects: {} }).values.water;

      const firstWhisper = firstRain.gardenWhisper;
      const secondChallenge = app.applyChallengeImpact(firstRain, 'compost');
      const secondWhisper = (secondChallenge.gardenWhisperQueue || []).find(whisper => whisper.key === 'challenge:compost') || secondChallenge.gardenWhisper;

      return {
        waterBeforeMove,
        waterAfterMove,
        moveToast,
        rainBaseline,
        firstRainWater,
        repeatedRainWater,
        withoutRainEffect,
        withoutRainBaseline,
        firstRainEffect: firstRain.gardenEffects.rain,
        repeatedRainEffect: repeatedRain.gardenEffects.rain,
        firstWhisper,
        secondWhisper
      };
    });
    check(
      systemsEvidence.waterAfterMove < systemsEvidence.waterBeforeMove && /weaken/i.test(systemsEvidence.moveToast || ''),
      'moving an element away lowers the system and explains the weakened relationship',
      systemsEvidence
    );
    check(
      systemsEvidence.firstRainWater > systemsEvidence.rainBaseline &&
        systemsEvidence.repeatedRainWater === systemsEvidence.firstRainWater &&
        systemsEvidence.repeatedRainEffect === systemsEvidence.firstRainEffect,
      'a challenge has one lasting benefit and cannot be stacked by replaying it',
      systemsEvidence
    );
    check(
      systemsEvidence.withoutRainEffect === systemsEvidence.withoutRainBaseline,
      'a physical rain-system benefit is inactive when its supporting element is absent',
      systemsEvidence
    );
    check(
      systemsEvidence.firstWhisper?.text &&
        systemsEvidence.secondWhisper?.text &&
        systemsEvidence.secondWhisper.text !== systemsEvidence.firstWhisper.text &&
        systemsEvidence.secondWhisper.key !== systemsEvidence.firstWhisper.key,
      'a second distinct challenge produces its own unique garden whisper',
      systemsEvidence
    );
    await context.close();
  }

  // -------------------------------------------------------------------------
  // Guided Journey: harvest and sharing unlock only at the community act.
  // -------------------------------------------------------------------------
  {
    const { context, page } = await openState(savedState({
      mode: 'guided',
      season: 'Summer',
      cherryPicks: 3,
      basket: { cherries: 1 }
    }));
    const earlyHarvest = {
      cherryButtons: await actionableCount(page.getByRole('button', { name: 'Pick ripe cherries' })),
      shareButtons: await actionableCount(page.getByRole('button', { name: /Give Cherries/i }))
    };
    check(
      earlyHarvest.cherryButtons === 0 && earlyHarvest.shareButtons === 0,
      'Guided Journey hides harvest and sharing before the community act',
      earlyHarvest
    );

    await setAppState(page, {
      placed: physicalGarden(),
      journeyMoments: [],
      sharedActs: 0,
      cherryPicks: 3,
      basket: { cherries: 1 },
      gardenReflectionsSeen: ['three-layers'],
      gardenReflection: null,
      gardenReflectionQueue: [],
      gardenWhisper: null,
      guildCard: null,
      arrivalQueue: []
    });
    const communityAct = await page.evaluate(() => window.__PERMAGARDEN_APP__.journeyModel().current.key);
    const unlockedHarvest = {
      cherryButtons: await actionableCount(page.getByRole('button', { name: 'Pick ripe cherries' })),
      shareButtons: await actionableCount(page.getByRole('button', { name: /Give Cherries/i }))
    };
    check(communityAct === 'share', 'the four physical pillars lead to the community act', { communityAct });
    check(
      unlockedHarvest.cherryButtons > 0 && unlockedHarvest.shareButtons > 0,
      'harvest and sharing unlock during the community act',
      unlockedHarvest
    );
    await context.close();
  }

  // -------------------------------------------------------------------------
  // Completion: a first-cycle reflection is distinct from flourishing, and
  // Guided readiness still follows the garden's current physical pillars.
  // -------------------------------------------------------------------------
  {
    const { context, page } = await openState(savedState({
      mode: 'explore',
      placed: physicalGarden(),
      journeyMoments: ['share', 'challenge'],
      sharedActs: 1,
      seasonTurns: 4,
      harvestEver: false,
      discovered: []
    }));
    const incompleteFree = {
      button: await page.getByTestId('reflection-button').innerText(),
      body: await page.locator('body').innerText(),
      completion: await page.evaluate(() => window.__PERMAGARDEN_APP__.completionModel())
    };
    check(
      /Reflect on my first garden cycle/i.test(incompleteFree.button) &&
        incompleteFree.completion.firstCycleReady &&
        !incompleteFree.completion.flourishingReady &&
        /Harvest & preserve/i.test(incompleteFree.body),
      'Free Garden clearly separates a completed first cycle from a flourishing garden',
      incompleteFree
    );

    await setAppState(page, {
      harvestEver: true,
      placed: [
        ...physicalGarden(),
        { id: 'guild-bench', type: 'bench', x: 68, y: 50 },
        { id: 'guild-sign', type: 'sign', x: 70, y: 51 }
      ],
      discovered: ['classroom']
    });
    const laterFree = {
      button: await page.getByTestId('reflection-button').innerText(),
      completion: await page.evaluate(() => window.__PERMAGARDEN_APP__.completionModel())
    };
    check(
      /Reflect on my first garden cycle/i.test(laterFree.button) &&
        laterFree.completion.firstCycleReady &&
        !laterFree.completion.flourishingReady,
      'harvest and one guild deepen the first cycle without prematurely awarding flourishing',
      laterFree
    );

    await setAppState(page, {
      mode: 'guided',
      placed: physicalGarden(),
      journeyMoments: ['share', 'challenge'],
      sharedActs: 1
    });
    const readyBeforeRemoval = await page.evaluate(() => window.__PERMAGARDEN_APP__.journeyModel().ready);
    const readyButton = await page.getByTestId('reflection-button').innerText();
    await setAppState(page, { placed: physicalGarden().filter(item => item.type !== 'rain') });
    const afterRemoval = await page.evaluate(() => {
      const journey = window.__PERMAGARDEN_APP__.journeyModel();
      return { ready: journey.ready, current: journey.current.key };
    });
    const afterRemovalButton = await page.getByTestId('reflection-button').innerText();
    check(
      readyBeforeRemoval && /Reflect on my first garden cycle/i.test(readyButton),
      'Guided completion is ready while all current pillars exist',
      { readyBeforeRemoval, readyButton }
    );
    check(
      !afterRemoval.ready && afterRemoval.current === 'water' && !/Reflect on my first garden cycle/i.test(afterRemovalButton),
      'removing a physical pillar returns Guided completion to not-ready',
      { afterRemoval, afterRemovalButton }
    );
    await context.close();
  }

  // A challenge left for later waits above the plot, survives a reload, is played by
  // keyboard in the season that is here and turns nothing when it closes.
  {
    const { context, page } = await openState(savedState({ mode: 'explore', season: 'Spring', seasonTurns: 2, placed: [{ id: 'p1', type: 'mulch', x: 60, y: 40 }] }));
    await page.evaluate(() => window.__PERMAGARDEN_APP__.startGate('mulch', 'Summer'));
    await page.getByRole('button', { name: /Skip the challenge/ }).click();
    await page.locator('[data-pg-dialog="garden-cinematic"] button').last().click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('permagarden_v2')).postponedGate === 'mulch');
    await page.reload({ waitUntil: 'domcontentloaded' });
    const waiting = page.getByTestId('postponed-challenge');
    await waiting.waitFor({ state: 'visible' });
    await waiting.focus();
    await page.keyboard.press('Enter');
    const start = page.getByRole('button', { name: /Start challenge/ });
    await start.waitFor();
    await start.focus();
    await page.keyboard.press('Enter');
    const onBoard = await page.evaluate(() => !!document.activeElement.closest('[data-testid="gate-board"]'));
    await page.evaluate(() => { const app = window.__PERMAGARDEN_APP__; app.gateResolve({ ...app.state.gate.d }, 'won'); });
    await page.waitForFunction(() => document.activeElement.hasAttribute('data-pg-focus-result'));
    await page.getByRole('button', { name: 'Back to garden' }).click();
    await page.waitForFunction(() => !window.__PERMAGARDEN_APP__.state.gate);
    const done = await page.evaluate(() => { const s = window.__PERMAGARDEN_APP__.state; return { season: s.season, turns: s.seasonTurns, postponed: s.postponedGate, cinematic: s.gardenCinematic, body: document.activeElement === document.body }; });
    check(onBoard, 'starting a challenge by keyboard moves focus to its board');
    check(done.season === 'Summer' && done.turns === 3 && done.postponed === null && !done.cinematic && !done.body && await waiting.count() === 0,
      'a postponed challenge can be finished later without turning the season again', done);
    await context.close();
  }

  // Picking the last ripe cluster by keyboard keeps focus on the plot.
  {
    const { context, page } = await openState(savedState({ mode: 'explore', season: 'Summer', cherryPicks: 3, placed: [{ id: 'p1', type: 'mulch', x: 60, y: 40 }] }));
    await page.getByRole('button', { name: 'Pick ripe cherries' }).first().focus();
    const places = [];
    for (let i = 0; i < 3; i += 1) {
      await page.keyboard.press('Enter');
      await page.waitForFunction(left => window.__PERMAGARDEN_APP__.state.cherryPicks === left, 2 - i);
      places.push(await page.evaluate(() => !!document.activeElement.closest('[data-plot]')));
    }
    check(places.every(Boolean), 'keyboard focus stays on the plot while cherries are picked', places);
    await context.close();
  }

  // On the guided journey a resident's story that cannot be told yet does not hold up the unlock cards.
  {
    const { context, page } = await openState(savedState({ season: 'Summer', seasonTurns: 2, placed: ['compost', 'mulch', 'rain', 'herbspiral', 'pollinator'].map((type, i) => ({ id: 'p' + (i + 1), type, x: 15 + i * 17, y: 40 })),
      seenWildlife: ['worm', 'bee', 'hedgehog', 'butterfly', 'field'], acknowledgedGardenReflectionsV2: ['three-layers', 'fair-share'] }));
    const state = await page.evaluate(() => { const app = window.__PERMAGARDEN_APP__; return { due: app.pendingResidentBeats(app.state).length, ready: app.journeyModel().ready, next: app.pendingUnlock(app.state).key }; });
    await page.locator('[data-pg-dialog="unlock"]').waitFor({ timeout: 12000 });
    check(state.due > 0 && !state.ready, 'an unlock card is shown although a story waits for the end of the journey', state);
    await context.close();
  }

  // On a phone a neighbour who comes with an offer from the table is met on the garden's pane.
  {
    const { context, page } = await openState(savedState({ mode: 'explore', season: 'Summer', given: 3, sharedActs: 3, journeyMoments: ['share'], placed: [{ id: 'p1', type: 'bench', x: 60, y: 40 }],
      market: [{ id: 'g1', kind: 'item', type: 'pollinator', person: 'Noa', text: 'Seedlings' }, { id: 'g2', kind: 'item', type: 'birdbath', person: 'Noa', text: 'A bowl' }] }));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => window.__PERMAGARDEN_APP__.state.viewportMode === 'phone');
    await setAppState(page, { phonePane: 'community' });
    await page.evaluate(() => { window.__PERMAGARDEN_APP__.takeOffering('g1'); });
    await page.waitForFunction(() => window.__PERMAGARDEN_APP__.state.placed.length === 2);
    await page.evaluate(() => { const app = window.__PERMAGARDEN_APP__; app.setState({ phonePane: 'community', visit: { key: 'bird', status: 'ask', picked: [] } }); });
    await page.locator('[data-pg-dialog="visit"]').waitFor({ state: 'visible' });
    check(await page.evaluate(() => window.__PERMAGARDEN_APP__.state.phonePane) === 'garden', 'a visitor is never hidden behind another pane of the phone');
    await context.close();
  }

  // A damaged save: names every object has, a challenge without questions, foreign turns.
  {
    const { context, page } = await openState(savedState({ season: 'constructor', seasonTurns: 4, placed: [{ id: 'p1', type: 'constructor' }, { id: 'p2', type: 'compost', x: 30, y: 30, placedAtTurn: 1, dividedAtTurn: 9 }],
      market: [{ id: 'g1', kind: 'item', type: 'toString' }], pendingGate: { key: 'pexeso', target: 'Summer', status: 'won' }, postponedGate: 'pexeso', visitTurn: 99, pendingVisit: { key: 'constructor', status: 'ask' } }));
    const loaded = await page.evaluate(() => { const s = window.__PERMAGARDEN_APP__.state; return { types: s.placed.map(p => p.type), divided: 'dividedAtTurn' in s.placed[0], market: s.market.length, gate: s.gate, postponed: s.postponedGate, visit: s.visit, visitTurn: s.visitTurn, season: s.season }; });
    check(JSON.stringify(loaded) === JSON.stringify({ types: ['compost'], divided: false, market: 0, gate: null, postponed: null, visit: null, visitTurn: null, season: 'Summer' }), 'a damaged save loads what is valid and nothing else', loaded);
    await context.close();
  }

  check(browserErrors.length === 0, 'no browser console or runtime errors were recorded', browserErrors);
  console.log('EDGE REGRESSION COMPLETE');
} finally {
  await browser.close();
}
