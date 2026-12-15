import test from 'node:test';
import assert from 'node:assert/strict';
import { baseAchievements } from '../src/content/achievements.ts';
import { GAME, rarities, rarityWeights } from '../src/content/game.ts';
import { season01 } from '../src/content/seasons/season-01.ts';
import { seasonRegistry } from '../src/content/seasons/index.ts';
import { validateContent } from '../src/content/seasons/schema.ts';
import { isWindDown, localClock, weekStart } from '../src/domain/calendar.ts';
import { bossStatus, chestAvailable, chooseWeighted, comboMultiplier, comebackDue, currentCombo, dailyPageTarget, dailyQuestions, earnChest, endedUnlocked, getQuests, globalXp, levelProgress, logAction, monthlyBoss, openChest, shouldSplit, visibleTasks, visit, weeklyConsistency } from '../src/domain/engine.ts';
import { getSeason } from '../src/domain/seasons.ts';
import { seedState } from '../src/domain/state.ts';
import { importSave, migrate, readSave, writeSave } from '../src/domain/storage.ts';

const ctx = (day = '2027-01-03', time = '12:00', now = Date.parse(`${day}T10:00:00Z`)) => ({ day, time, now });
const fresh = () => seedState('2027-01-03');
const task = { metric: 'task', campaign: 'study', amount: 1 } as const;
const sprint = { metric: 'sprint', campaign: 'study', amount: 25, fullSprint: true } as const;
const quiet = () => 0.99;

test('XP, thresholds, and practice XP carry into the first season', () => {
  assert.deepEqual(levelProgress(99), { level: 1, current: 99, required: 100, percent: 99 });
  assert.deepEqual(levelProgress(100), { level: 2, current: 0, required: 150, percent: 0 });
  assert.equal(levelProgress(250).level, 3);
  const before = logAction(fresh(), task, ctx('2026-12-31'), quiet);
  assert.equal(before.events[0].xp, 10);
  assert.equal(before.pendingChests.length, 0);
  const after = logAction(before, { ...task, id: 'first-season-task' }, ctx('2027-01-01'), quiet);
  assert.equal(after.events.at(-1)?.xp, 20);
  assert.ok(globalXp(after) > globalXp(before));
  assert.equal(logAction(after, { ...task, id: 'first-season-task' }, ctx('2027-01-01')), after);
});

test('combo builds to a cap and freezes its timer while paused', () => {
  assert.equal(comboMultiplier(1), 1);
  assert.equal(comboMultiplier(2), 1.25);
  assert.equal(comboMultiplier(20), 2);
  const state = { ...fresh(), combo: { count: 4, lastAt: 100, pausedAt: 200 } };
  assert.equal(currentCombo(state, 20_000_000), 4);
  assert.equal(currentCombo({ ...state, combo: { ...state.combo, pausedAt: null } }, 20_000_000), 0);
});

test('chest rarity weights and daily cap are deterministic, with next-day reset', () => {
  assert.equal(chooseWeighted(rarities, (rarity) => rarityWeights[rarity], 0), 'common');
  assert.equal(chooseWeighted(rarities, (rarity) => rarityWeights[rarity], 0.55), 'uncommon');
  assert.equal(chooseWeighted(rarities, (rarity) => rarityWeights[rarity], 0.92), 'rare');
  assert.equal(chooseWeighted(rarities, (rarity) => rarityWeights[rarity], 0.99), 'legendary');
  let state = fresh();
  for (let index = 0; index < GAME.chestCap + 1; index++) state = earnChest(state, ctx(), 'sprint', quiet);
  assert.equal(state.pendingChests.length, GAME.chestCap);
  assert.equal(chestAvailable(state, ctx()), false);
  assert.equal(chestAvailable(state, ctx('2027-01-04')), true);
  const chest = state.pendingChests[0];
  const opened = openChest(state, chest.id, ctx());
  assert.equal(opened.pendingChests.length, GAME.chestCap - 1);
  assert.equal(openChest(opened, chest.id, ctx()), opened);
});

test('weekly boss counts focus minutes, wins once, and resets on Monday', () => {
  let state = fresh();
  assert.equal(bossStatus(state, '2027-01-03').remaining, 120);
  for (let index = 0; index < 5; index++) state = logAction(state, sprint, ctx(), quiet);
  assert.equal(bossStatus(state, '2027-01-03').remaining, 0);
  assert.equal(bossStatus(state, '2027-01-03').won, true);
  assert.equal(state.events.filter((entry) => entry.metric === 'boss').length, 1);
  assert.equal(state.scrollCredit, 50);
  assert.equal(bossStatus(state, '2027-01-04').remaining, 135);
  assert.equal(weekStart('2027-01-03'), '2026-12-28');
});

test('monthly boss records eligible mock scores and unlocks once', () => {
  const score = { metric: 'mock', campaign: 'study', amount: 907 } as const;
  const state = logAction(fresh(), score, ctx(), quiet);
  assert.equal(monthlyBoss(state, '2027-01-03').remaining, 0);
  assert.ok(state.wonBosses.includes('mock-2027-01'));
  assert.equal(monthlyBoss(state, '2027-02-01').best, 0);
  assert.equal(monthlyBoss(logAction(fresh(), score, ctx('2027-01-03', '23:01')), '2027-01-03').best, 0);
});

test('weekly consistency uses one freeze for a missed goal day or a gentle day', () => {
  let state = logAction(fresh(), task, ctx('2027-01-04'), quiet);
  assert.deepEqual(weeklyConsistency(state, '2027-01-05'), { days: 1, freeze: false, met: false });
  assert.deepEqual(weeklyConsistency({ ...state, badDays: ['2027-01-05'] }, '2027-01-05'), { days: 1, freeze: true, met: true });
  state = logAction(state, task, ctx('2027-01-05'), quiet);
  assert.deepEqual(weeklyConsistency(state, '2027-01-08'), { days: 2, freeze: true, met: true });
  state = logAction(state, task, ctx('2027-01-06'), quiet);
  assert.deepEqual(weeklyConsistency(state, '2027-01-08'), { days: 3, freeze: false, met: true });
});

test('a comeback greeting reserves a chest for a real action', () => {
  assert.equal(comebackDue('2027-01-01', '2027-01-03'), false);
  assert.equal(comebackDue('2027-01-01', '2027-01-04'), true);
  const state = visit({ ...fresh(), visited: '2027-01-01' }, '2027-01-04');
  assert.equal(state.pendingChests.length, 0);
  assert.equal(state.comeback, '2027-01-04');
  const next = logAction(state, task, ctx('2027-01-04'), quiet);
  assert.equal(next.pendingChests[0].reason, 'comeback');
  assert.equal(next.comeback, null);
});

test('adaptive splitting triggers after 3 postponements and Bad day limits the task list', () => {
  const state = fresh();
  const first = state.tasks[0];
  assert.equal(shouldSplit({ ...first, skipCount: 2 }), false);
  assert.equal(shouldSplit({ ...first, skipCount: 3 }), true);
  assert.equal(shouldSplit({ ...first, skipCount: 3, split: true }), false);
  assert.equal(visibleTasks(state, '2027-01-03').main.length, 3);
  const gentle = visibleTasks({ ...state, badDays: ['2027-01-03'] }, '2027-01-03');
  assert.ok(gentle.main.length <= 2);
  assert.equal(gentle.bonus[0].id, 'apa');
});

test('wind-down keeps ordinary logging while it pauses chests, quests and boss damage', () => {
  assert.equal(isWindDown('22:59'), false);
  assert.equal(isWindDown('23:00'), true);
  assert.equal(isWindDown('01:00'), true);
  assert.equal(isWindDown('05:00'), false);
  assert.equal(isWindDown('23:30', ''), false);
  const state = logAction(fresh(), sprint, ctx('2027-01-03', '23:00'), quiet);
  assert.equal(state.events[0].metric, 'sprint');
  assert.equal(state.pendingChests.length, 0);
  assert.equal(state.clearedQuests.length, 0);
  assert.equal(bossStatus(state, '2027-01-03').remaining, 120);
  assert.equal(logAction({ ...fresh(), settings: { ...fresh().settings, plain: true } }, task, ctx()).campaignXp.study, 0);
});

test('page and question targets adapt to remaining work', () => {
  const state = fresh();
  assert.equal(dailyPageTarget(state.book, '2027-01-03'), 14);
  assert.equal(dailyPageTarget({ ...state.book, page: 90 }, '2027-01-08'), 3);
  assert.equal(dailyPageTarget({ ...state.book, page: 96 }, '2027-01-10'), 0);
  assert.equal(dailyQuestions(state, '2027-01-03'), null);
  const amended = { ...state, settings: { ...state.settings, examDate: '2027-01-07', questionGoal: 100 } };
  assert.equal(dailyQuestions(amended, '2027-01-03'), 20);
  assert.equal(dailyQuestions(logAction(amended, { metric: 'questions', campaign: 'study', amount: 20 }, ctx()), '2027-01-03'), 16);
});

test('empty, blocked, invalid and migrated storage are safe', () => {
  let payload: string | null = null;
  const storage = { getItem: () => payload, setItem: (_key: string, value: string) => { payload = value; } };
  assert.equal(readSave(storage).issue, null);
  const legacyCurrent = JSON.parse(JSON.stringify(fresh()));
  delete legacyCurrent.tourStep;
  legacyCurrent.onboarding = true;
  legacyCurrent.settings.style = 'cat';
  const adapted = migrate(legacyCurrent);
  assert.equal(adapted.tourStep, null);
  assert.equal(adapted.onboarding, true);
  assert.equal(adapted.settings.style, 'cat');
  const old = { version: 1, campaignXp: { study: 99, reading: 4, body: 3, home: 2 }, inventory: ['s01-star-hat'], settings: { name: 'Fulg' } };
  const moved = migrate(old);
  assert.equal(moved.campaignXp.study, 99);
  assert.deepEqual(moved.inventory, ['s01-star-hat']);
  assert.equal(moved.settings.name, 'Fulg');
  assert.equal(writeSave(moved, storage), true);
  assert.deepEqual(readSave(storage).state, importSave(JSON.stringify(moved)));
  payload = '{oops';
  assert.equal(readSave(storage).issue, 'invalid');
  assert.equal(payload, '{oops');
  const secure = { getItem: () => { throw new Error('Blocked'); }, setItem: () => { throw new Error('Blocked'); } };
  assert.equal(readSave(secure).issue, 'blocked');
  assert.equal(writeSave(moved, secure), false);
});

test('calendar activates Season 1 at Bucharest midnight and computes late-open season dates', () => {
  const before = localClock(new Date('2026-12-31T21:59:59Z'));
  const start = localClock(new Date('2026-12-31T22:00:00Z'));
  assert.equal(getSeason('2026-12-14').phase, 'between');
  assert.equal(getSeason(before.day).phase, 'preseason');
  assert.equal(getSeason(start.day).active?.id, 'season-01');
  assert.equal(getSeason('2027-01-03').day, 3);
  assert.equal(getSeason('2027-01-21').remaining, 1);
  assert.equal(getSeason('2027-01-22').phase, 'between');
  assert.equal(getSeason('2027-01-30').next?.id, 'season-02');
  assert.equal(getSeason('2027-01-22', [season01, { ...season01, id: 'season-02', startDate: '2027-01-22', endDate: '2027-02-11' }]).active?.id, 'season-02');
});

test('quest roster is stable through the day and Aurora has distinct routes', () => {
  const state = fresh();
  const quests = getQuests(state, '2027-01-03');
  assert.equal(quests.daily.length, 3);
  assert.equal(quests.weekly.length, 3);
  const next = logAction(state, task, ctx(), quiet);
  assert.equal(getQuests(next, '2027-01-03').daily[0].key, quests.daily[0].key);
  let streak = state;
  for (let index = 1; index <= 8; index++) streak = logAction(streak, task, ctx(`2027-01-0${index}`), quiet);
  assert.equal(endedUnlocked(streak, season01), true);
  let wins = state;
  for (const date of ['2027-01-03', '2027-01-04']) {
    for (let index = 0; index < 6; index++) wins = logAction(wins, sprint, ctx(date), quiet);
  }
  assert.equal(endedUnlocked(wins, season01), true);
});

test('validator checks quotas, stable IDs, valid dates, and overlap', () => {
  assert.deepEqual(validateContent(seasonRegistry, baseAchievements), []);
  assert.ok(validateContent([{ ...season01, daily: [] }], baseAchievements).some((error) => error.includes('daily')));
  assert.ok(validateContent([{ ...season01, daily: Array(21).fill(season01.daily[0]) }], baseAchievements).some((error) => error.includes('Duplicate')));
  assert.ok(validateContent([season01, { id: 'season-02', startDate: '2027-01-20', placeholder: true }], baseAchievements).some((error) => error.includes('Overlapping')));
  assert.ok(validateContent([{ ...season01, startDate: '2027-02-30' }], baseAchievements).some((error) => error.includes('calendar')));
});
