import { baseAchievements } from '../content/achievements.ts';
import { stickers } from '../content/stickers.ts';
import { GAME, PRESEASON_START, rarities, rarityWeights } from '../content/game.ts';
import { addDays, dayNumber, daysBetween, isWindDown, weekStart } from './calendar.ts';
import { type Loot, type Quest, type SeasonDefinition } from '../content/seasons/schema.ts';
import { allSeasons, getSeason } from './seasons.ts';
import { campaignFor, goalProgress, isBodyCampaign, taskDue, taskPattern } from './campaigns.ts';
import { sprintRewards } from './sprint.ts';
import { enabled, makeId, type ActionEvent, type Chest, type SprintLength, type State, type Task } from './state.ts';

export interface Context { day: string; time: string; now: number }
export interface QuestStatus { quest: Quest; key: string; progress: number; complete: boolean }
export type Period = { start: string; end: string };
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const within = (event: ActionEvent, period?: Period) => !period || (event.date >= period.start && event.date <= period.end);

export function levelProgress(xp: number) {
  let level = 1;
  let required = GAME.levelBase as number;
  let remaining = Math.max(0, xp);
  while (remaining >= required) {
    remaining -= required;
    level++;
    required += GAME.levelIncrease;
  }
  return { level, current: remaining, required, percent: Math.round(remaining / required * 100) };
}

export const globalXp = (state: State) => sum(Object.values(state.campaignXp));
export const comboMultiplier = (count: number) => Math.min(GAME.comboMax, 1 + Math.max(0, count - 1) * GAME.comboStep);
export const currentCombo = (state: State, now: number) =>
  (state.combo.pausedAt ?? now) - state.combo.lastAt <= GAME.comboWindowMs ? state.combo.count : 0;
export const dailyPageTarget = (book: State['book'], date: string) =>
  Math.ceil((book.total - book.page) / Math.max(1, daysBetween(date, addDays(book.start, 6)) + 1));
export const done = (task: Task, date: string) => Boolean(task.doneOn && (taskPattern(task).type === 'once' || task.doneOn === date));
export const shouldSplit = (task: Task) => task.skipCount >= 3 && !task.split;
export const comebackDue = (lastVisit: string | null, date: string) => Boolean(lastVisit && daysBetween(lastVisit, date) >= GAME.comebackAfterDays);

export function dailyQuestions(state: State, date: string) {
  if (!state.settings.examDate || !state.settings.questionGoal) return null;
  const completed = state.events.filter((event) => event.metric === 'questions').reduce((total, event) => total + event.amount, 0);
  return Math.ceil(Math.max(0, state.settings.questionGoal - completed) / Math.max(1, daysBetween(date, state.settings.examDate) + 1));
}

export function visit(state: State, date: string) {
  if (state.visited && state.visited >= date) return state;
  return { ...state, visited: date, comeback: enabled(state, 'comeback') && comebackDue(state.visited, date) ? date : state.comeback };
}

export function recommendedSprint(state: State, day: string): SprintLength {
  if (state.badDays.includes(day)) return 10;
  const recent = state.events.filter((entry) => entry.metric === 'sprint').slice(-5);
  const focused = state.events.filter((entry) => entry.metric === 'focus').slice(-recent.length);
  return recent.length >= 2 && sum(focused.map((entry) => entry.amount)) / recent.length >= 18 ? 25 : 10;
}

export const dueTasks = (state: State, day: string) => state.tasks.filter((task) =>
  taskDue(state, task, day) && (!state.taskCampaignFilter || task.campaignId === state.taskCampaignFilter));

export function visibleTasks(state: State, day: string) {
  const available = dueTasks(state, day);
  if (state.settings.plain) return { main: available.filter((task) => task.type === 'main'), bonus: available.filter((task) => task.type === 'bonus') };
  if (state.badDays.includes(day)) {
    const water = available.find((task) => task.id === 'apa') ?? { id: 'apa', title: 'Bea un pahar cu apă', firstStep: 'Umple paharul', campaignId: 'body', durationMin: 2, type: 'bonus', recurring: true, doneOn: null, skippedOn: null, skipCount: 0, split: false } satisfies Task;
    const small = available.filter((task) => task.id !== 'apa' && task.durationMin <= 10).slice(0, 2);
    const fallback = available.find((task) => task.id !== 'apa' && task.firstStep) ?? available.find((task) => task.id !== 'apa');
    const showWater = !state.taskCampaignFilter || state.taskCampaignFilter === water.campaignId;
    return { main: small.length || !fallback ? small : [{ ...fallback, tinyStep: true as const, title: fallback.firstStep || `Începe misiunea „${fallback.title}”`, firstStep: '', durationMin: 2 }], bonus: showWater ? [water] : [] };
  }
  return { main: available.filter((task) => task.type === 'main').slice(0, 3), bonus: available.filter((task) => task.type === 'bonus').slice(0, 2) };
}

export function tally(events: ActionEvent[], target: Pick<Quest, 'metric' | 'campaign'>, period?: Period, eligibleOnly = false) {
  const filtered = events.filter((event) => within(event, period) && (!eligibleOnly || event.eligible) && (!target.campaign || target.campaign === event.campaign));
  if (target.metric === 'day') return new Set(filtered.filter((event) => event.metric !== 'boss').map((event) => event.date)).size;
  return sum(filtered.filter((event) => event.metric === target.metric).map((event) => event.amount));
}

export function weeklyConsistency(state: State, day: string) {
  const start = weekStart(day);
  const period = { start, end: day };
  const days = tally(state.events, { metric: 'day' }, period);
  const gentle = state.badDays.some((date) => date >= start && date <= day);
  const freeze = days < GAME.weeklyGoal && (days === GAME.weeklyGoal - GAME.weeklyFreezes || gentle);
  return { days, freeze, met: days >= GAME.weeklyGoal || (days > 0 && freeze) };
}

export function consistentWeeks(state: State, day: string) {
  const weeks = new Set(state.events.filter((event) => event.date <= day).map((event) => weekStart(event.date)));
  return [...weeks].filter((week) => {
    const end = addDays(week, 6);
    return weeklyConsistency(state, end < day ? end : day).met;
  }).length;
}

export function bossStatus(state: State, day: string) {
  const season = getSeason(day);
  const definition = season.active;
  const start = weekStart(day);
  const key = `${definition?.id ?? 'base'}-${start}`;
  const weekIndex = definition ? daysBetween(weekStart(definition.startDate), start) / 7 : 0;
  const max = definition ? definition.boss.baseHp + weekIndex * definition.boss.weeklyIncrease : GAME.weeklyBossHp;
  const damage = sum(state.events.filter((event) => event.date >= (definition && definition.startDate > start ? definition.startDate : start) && event.date <= day).map((event) => event.bossFocus ?? 0));
  return {
    key, max, remaining: Math.max(0, max - damage), won: state.wonBosses.includes(key),
    name: definition?.boss.name ?? 'Scrollzilla', art: definition?.boss.art ?? 'ice',
  };
}

export function monthlyBoss(state: State, day: string) {
  const month = day.slice(0, 7);
  const best = Math.max(0, ...state.events.filter((exam) => exam.metric === 'mock' && exam.date.startsWith(month) && exam.date <= day).map((exam) => exam.bossScore ?? 0));
  return { best, remaining: Math.max(0, GAME.studyBossTarget - best), key: `mock-${month}` };
}

const tutorial: Quest[] = [
  { id: 'tutorial-task', name: 'Fă primul pas', detail: 'Bifează o misiune de pe lista de azi.', metric: 'task', target: 1 },
  { id: 'tutorial-sprint', name: 'Încearcă un sprint', detail: 'Împarte timpul în bucăți cu un sprint de probă.', metric: 'sprint', target: 1 },
  { id: 'tutorial-care', name: 'Un popas mic', detail: 'Înregistrează un pahar cu apă sau alt gest de grijă.', metric: 'behavior', target: 1 },
];
const regular: Quest[] = [
  { id: 'regular-one', name: 'Un pas mic', detail: 'Bifează o misiune la alegere.', metric: 'task', target: 1 },
  { id: 'regular-sprint', name: 'Timp pentru tine', detail: 'Încheie un sprint în ritmul tău.', metric: 'sprint', target: 1 },
  { id: 'regular-care', name: 'Un gest de grijă', detail: 'Înregistrează un gest de grijă.', metric: 'behavior', target: 1 },
];
const weeklyDefaults: Quest[] = [
  { id: 'week-five', name: 'Tot înainte, câte puțin', detail: 'Bifează cinci misiuni la alegere.', metric: 'task', target: 5 },
  { id: 'week-focus', name: 'Timp în bucăți mici', detail: 'Adună 30 de minute de concentrare.', metric: 'focus', target: 30 },
  { id: 'week-days', name: 'Trei lumini în fereastră', detail: 'Fă câte un pas în trei zile.', metric: 'day', target: 3 },
];

export function getQuests(state: State, day: string) {
  const season = getSeason(day);
  const pool = season.active?.daily ?? regular;
  const selectors = Math.abs(dayNumber(day));
  const rotating = Array.from({ length: 3 }, (_, index) => pool[(selectors + index * 3) % pool.length]);
  const focus = state.challengeFocus[day] ?? visibleTasks(state, day).main[0]?.campaignId;
  const campaign = focus && campaignFor(state, focus).status === 'active' ? focus : undefined;
  const taskQuest = campaign ? { id: `daily-${campaign}`, name: `Un pas în ${campaignFor(state, campaign).name}`, detail: 'Bifează o misiune din campanie.', metric: 'task' as const, target: 1, campaign } : regular[0];
  const daily = season.phase === 'preseason' ? tutorial : [taskQuest, ...rotating.slice(0, 2)];
  const phaseStart = season.active?.startDate;
  const weekIndex = phaseStart ? Math.floor(daysBetween(phaseStart, day) / 7) : 0;
  const weeklyStart = phaseStart ? addDays(phaseStart, weekIndex * 7) : weekStart(day);
  const weekly = season.active?.weekly[weekIndex] ?? weeklyDefaults;
  const findProgress = (quest: Quest, prefix: string, period?: Period): QuestStatus => {
    const key = `${prefix}-${quest.id}`;
    const progress = tally(state.events, quest, period, true);
    return { quest, key, progress, complete: state.clearedQuests.includes(key) || progress >= quest.target };
  };
  const dayPeriod = { start: day, end: day };
  return {
    daily: daily.map((quest) => findProgress(quest, season.phase === 'preseason' ? 'practice' : day, season.phase === 'preseason' ? { start: PRESEASON_START, end: day } : dayPeriod)),
    weekly: weekly.map((quest) => findProgress(quest, weeklyStart, { start: weeklyStart, end: addDays(weeklyStart, 6) })),
    challenge: findProgress(rotating[2], `challenge-${day}`, dayPeriod),
  };
}

export function endedUnlocked(state: State, season: SeasonDefinition) {
  const period = { start: season.startDate, end: season.endDate };
  return season.ending.paths.some((path) => tally(state.events, path, period, true) >= path.target);
}

export function chooseWeighted<T>(choices: readonly T[], weight: (item: T) => number, r: number) {
  if (!choices.length) return undefined;
  const total = sum(choices.map(weight));
  let remaining = Math.max(0, Math.min(1 - Number.EPSILON, r)) * total;
  for (const item of choices) {
    remaining -= weight(item);
    if (remaining < 0) return item;
  }
  return choices.at(-1);
}

export const chestAvailable = (state: State, context: Context) =>
  enabled(state, 'chests') && !isWindDown(context.time, state.settings.windDown) &&
  (state.dailyChests[context.day] ?? 0) < state.settings.chestCap;

const standardLoot: Record<Chest['rarity'], Loot[]> = {
  common: [{ kind: 'xp', amount: 10, weight: 5 }, { kind: 'scroll', amount: 2, weight: 3 }, { kind: 'reward', weight: 2 }],
  uncommon: [{ kind: 'xp', amount: 20, weight: 4 }, { kind: 'scroll', amount: 4, weight: 3 }, { kind: 'reward', weight: 2 }],
  rare: [{ kind: 'xp', amount: 35, weight: 3 }, { kind: 'scroll', amount: 6, weight: 2 }, { kind: 'reward', weight: 3 }],
  legendary: [{ kind: 'xp', amount: 65, weight: 3 }, { kind: 'scroll', amount: 10, weight: 2 }, { kind: 'reward', weight: 3 }],
};

export function earnChest(state: State, context: Context, reason: Chest['reason'], random = Math.random, campaign?: Chest['campaign']) {
  if (!chestAvailable(state, context) && (reason !== 'dev' || !state.settings.dev)) return state;
  const season = getSeason(context.day).active;
  const rarity = reason === 'boss' || reason === 'mock' || reason === 'comeback'
    ? 'rare' : chooseWeighted(rarities, (tier) => rarityWeights[tier], random()) ?? 'common';
  const pool = [...standardLoot[rarity], ...(season?.loot[rarity] ?? [])].filter((loot) => {
    if (loot.kind === 'cosmetic') return enabled(state, 'collection') && !state.inventory.includes(loot.item) && !state.pendingChests.some((chest) => chest.value === loot.item);
    if (loot.kind === 'scroll') return enabled(state, 'scroll');
    if (loot.kind === 'xp') return enabled(state, 'xp');
    return enabled(state, 'rewards') && Boolean(state.rewards.length);
  });
  const loot = chooseWeighted(pool, (item) => item.weight, random());
  const names = { sprint: 'Cufăr de sprint', task: 'Cufăr de misiune', comeback: 'Bun revenit', boss: 'Cufărul lui Scrollzilla', mock: 'Cufăr de simulare', dev: 'Cufăr de test' };
  const value = loot?.kind === 'cosmetic' ? loot.item : loot && 'amount' in loot ? loot.amount : 0;
  const chest: Chest = { id: makeId(), name: names[reason], rarity, reason, seasonId: season?.id, campaign, kind: loot?.kind ?? 'keepsake', value };
  return {
    ...state, pendingChests: [...state.pendingChests, chest],
    dailyChests: reason === 'dev' ? state.dailyChests : { ...state.dailyChests, [context.day]: (state.dailyChests[context.day] ?? 0) + 1 },
  };
}

export function openChest(state: State, id: string, context: Context) {
  const chest = state.pendingChests.find((item) => item.id === id);
  if (!chest || !enabled(state, 'chests') || isWindDown(context.time, state.settings.windDown)) return state;
  const next = { ...state, pendingChests: state.pendingChests.filter((item) => item.id !== id) };
  if (chest.kind === 'cosmetic' && typeof chest.value === 'string') next.inventory = [...new Set([...state.inventory, chest.value])];
  if (chest.kind === 'xp' && typeof chest.value === 'number') {
    const campaign = chest.campaign ?? 'study';
    next.campaignXp = { ...state.campaignXp, [campaign]: (state.campaignXp[campaign] ?? 0) + chest.value };
  }
  if (chest.kind === 'scroll' && typeof chest.value === 'number') next.scrollCredit += chest.value;
  return next;
}

export interface LogAction {
  id?: string;
  metric: 'task' | 'sprint' | 'pages' | 'questions' | 'behavior' | 'mock' | 'progress';
  amount: number;
  campaign: keyof State['campaignXp'];
  detail?: 'walk' | 'water' | 'cook' | 'sleep';
  fullSprint?: boolean;
  taskId?: string;
  goalId?: string;
  milestoneId?: string;
  value?: number;
}

export function logAction(state: State, action: LogAction, context: Context, random = Math.random) {
  if (!Number.isInteger(action.amount) || action.amount < 0 || (action.amount === 0 && action.metric !== 'mock')) return state;
  const id = action.id ?? makeId();
  if (state.events.some((event) => event.id === id)) return state;
  if (action.metric === 'progress') {
    const campaign = state.campaigns.find((item) => item.id === action.campaign && item.status === 'active');
    const goal = campaign?.goals.find((item) => item.id === action.goalId);
    if (!campaign || !goal || (isBodyCampaign(campaign) && !['habit', 'milestones'].includes(goal.type))) return state;
    if (goal.type === 'milestones') {
      if (!goal.milestones.some((item) => item.id === action.milestoneId) || goalProgress(state, campaign, goal, context.day).done.has(action.milestoneId!)) return state;
    } else if (action.value === undefined || !Number.isFinite(action.value) || Math.abs(action.value) > 10_000_000
      || (goal.type === 'cumulative' && action.value <= 0) || (goal.type === 'habit' && action.value !== 1)
      || (goal.type === 'score' && action.value < 0) || goal.type === 'time') return state;
  }
  const season = getSeason(context.day);
  const practice = season.phase === 'preseason';
  const evening = isWindDown(context.time, state.settings.windDown);
  const eligible = !evening && !state.settings.plain;
  const focus = action.metric === 'sprint' ? action.amount : 0;
  const chained = action.metric === 'task' || action.metric === 'sprint';
  const combo = chained && enabled(state, 'combo') ? currentCombo(state, context.now) + 1 : state.combo.count;
  const rewards = sprintRewards(focus, state.settings.scrollPerSprint / 25);
  const xpBase = action.metric === 'sprint' ? rewards.xp : action.metric === 'progress' ? GAME.xp.behavior : GAME.xp[action.metric];
  const gained = enabled(state, 'xp') ? Math.round(xpBase * (enabled(state, 'combo') && chained ? comboMultiplier(combo) : 1) * (practice ? GAME.xp.preseasonFactor : 1)) : 0;
  const event: ActionEvent = {
    id, date: context.day, metric: action.metric, amount: ['pages', 'questions'].includes(action.metric) ? action.amount : 1,
    campaign: action.campaign, xp: gained, eligible, practice, score: action.metric === 'mock' ? action.amount : undefined,
    bossScore: action.metric === 'mock' && eligible && enabled(state, 'boss') && !practice ? action.amount : undefined,
    taskId: action.taskId, goalId: action.goalId, milestoneId: action.milestoneId, value: action.value,
  };
  const events = [...state.events, event];
  if (focus) events.push({ ...event, id: `${id}-focus`, metric: 'focus', amount: focus, xp: 0, bossFocus: eligible && enabled(state, 'boss') && !practice ? focus : 0 });
  if (action.detail) {
    if (action.metric !== 'behavior') events.push({ ...event, id: `${id}-behavior`, metric: 'behavior', amount: 1, xp: 0, campaign: 'body' });
    events.push({ ...event, id: `${id}-${action.detail}`, metric: action.detail, amount: 1, xp: 0, campaign: action.metric === 'behavior' ? action.campaign : 'body' });
  }
  let next: State = {
    ...state, events, lastAction: context.day,
    challengeFocus: state.challengeFocus[context.day] ? state.challengeFocus : { ...state.challengeFocus, [context.day]: visibleTasks(state, context.day).main[0]?.campaignId ?? action.campaign },
    campaignXp: { ...state.campaignXp, [action.campaign]: (state.campaignXp[action.campaign] ?? 0) + gained },
    combo: chained && enabled(state, 'combo') ? { count: combo, lastAt: context.now, pausedAt: null } : state.combo,
  };
  if (focus && enabled(state, 'scroll')) next.scrollCredit += rewards.scroll;
  if (eligible && enabled(state, 'boss') && !practice) {
    const boss = bossStatus(next, context.day);
    const mock = monthlyBoss(next, context.day);
    const mockWin = action.metric === 'mock' && action.amount >= GAME.studyBossTarget && !next.wonBosses.includes(mock.key);
    if ((focus && boss.remaining === 0 && !boss.won) || mockWin) {
      const key = mockWin ? mock.key : boss.key;
      next.wonBosses = [...next.wonBosses, key];
      next.titles = [...new Set([...next.titles, mockWin ? 'Maestră a simulării' : season.active?.titles.weekly ?? 'Îmblânzitoare de Scrollzilla'])];
      if (!mockWin) next.events = [...next.events, { ...event, id: `${id}-boss`, metric: 'boss', amount: 1, xp: 0 }];
      const earned = earnChest(next, context, mockWin ? 'mock' : 'boss', random, action.campaign);
      if (earned === next && enabled(next, 'chests')) {
        next.inventory = [...new Set([...next.inventory, mockWin ? 'keepsake-mock' : 'keepsake-boss'])];
      }
      next = earned;
    }
  }
  if (enabled(next, 'comeback') && next.comeback && next.comeback <= context.day && eligible && !practice) {
    const withChest = earnChest(next, context, 'comeback', random, action.campaign);
    if (withChest !== next) next = { ...withChest, comeback: null };
  }
  if (!practice && (action.metric === 'sprint' || action.metric === 'task')
    && (action.metric === 'sprint' && rewards.chestChance >= 1 || random() < (action.metric === 'sprint' ? rewards.chestChance : GAME.taskChestChance))) {
    next = earnChest(next, context, action.metric, random, action.campaign);
  }
  if (eligible && enabled(state, 'quests')) {
    const { daily, weekly, challenge } = getQuests(next, context.day);
    const fresh = [...daily, ...weekly, ...(practice ? [] : [challenge])].filter((quest) => quest.complete && !next.clearedQuests.includes(quest.key));
    next.clearedQuests = [...next.clearedQuests, ...fresh.map((quest) => quest.key)];
    if (enabled(next, 'xp')) {
      const bonus = sum(fresh.map((quest) => quest.key === challenge.key ? GAME.xp.challenge : GAME.xp.quest));
      next.campaignXp[action.campaign] += Math.round(bonus * (practice ? GAME.xp.preseasonFactor : 1));
    }
  }
  if (eligible && enabled(state, 'collection')) {
    const period = season.active ? { start: season.active.startDate, end: season.active.endDate } : undefined;
    const unlocked = [...baseAchievements.filter((item) => tally(next.events, item) >= item.target),
      ...(season.active?.achievements ?? []).filter((item) => tally(next.events, item, period, true) >= item.target)];
    next.achievements = [...new Set([...next.achievements, ...unlocked.map((item) => item.id)])];
    const newStickers = stickers.filter((item) => item.campaign === action.campaign && tally(next.events, item) >= item.target);
    next.inventory = [...new Set([...next.inventory, ...newStickers.map((item) => item.id)])];
    if (season.active && endedUnlocked(next, season.active)) next.titles = [...new Set([...next.titles, season.active.titles.ending])];
  }
  return next;
}

export const catalog = allSeasons.flatMap((season) => season.cosmetics);
export const allAchievements = [...baseAchievements, ...allSeasons.flatMap((season) => season.achievements)];
export const scrollLog = (state: State, day: string) =>
  Array.from({ length: 7 }, (_, index) => addDays(weekStart(day), index)).map((date) => ({ date, minutes: state.checkins.find((item) => item.date === date)?.minutes }));
