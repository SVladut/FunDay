import { z } from 'zod';
import { GAME, mechanicsLabels, rarities, TIME_ZONE, type CampaignId } from '../content/game.ts';
import { localClock, validDay } from './calendar.ts';
import { campaignId as campaign, campaignSchema, defaultCampaigns, repeatSchema } from './campaigns.ts';
import { metrics, slots } from '../content/seasons/schema.ts';
import { tourStepIds } from '../content/tour.ts';

const text = z.string().trim().min(1).max(200);
const day = z.string().refine(validDay);
const count = z.number().int().nonnegative().max(10_000_000);
const id = z.string().min(1).max(140);
const taskType = z.enum(['main', 'bonus']);
const task = z.object({
  id, title: text, firstStep: z.string().max(200), campaignId: campaign, durationMin: z.number().int().min(1).max(240),
  type: taskType, recurring: z.boolean(), repeat: repeatSchema.optional(), doneOn: day.nullable(), skippedOn: day.nullable(), skipCount: count, split: z.boolean(),
});
const namedItem = z.object({ id, name: text });
const mechanicalDefaults = Object.fromEntries(Object.keys(mechanicsLabels).map((key) => [key, true])) as Record<keyof typeof mechanicsLabels, boolean>;
const mechanics = z.object({
  xp: z.boolean(), combo: z.boolean(), chests: z.boolean(), boss: z.boolean(), quests: z.boolean(),
  story: z.boolean(), collection: z.boolean(), companion: z.boolean(), consistency: z.boolean(), scroll: z.boolean(), rewards: z.boolean(),
  dice: z.boolean().default(true), adaptive: z.boolean().default(true), comeback: z.boolean().default(true),
});
export const companionStyles = ['fox', 'cat', 'bear', 'bunny', 'raccoon', 'owl', 'panda', 'penguin'] as const;
export const companionColors = ['lavender', 'blue', 'peach', 'mint', 'sun', 'rose', 'teal', 'cocoa'] as const;
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
export const timezoneSchema = z.string().max(64).refine((value) => {
  try { new Intl.DateTimeFormat('ro', { timeZone: value }); return true; } catch { return false; }
});
const settings = z.object({
  name: z.string().trim().min(1).max(24), style: z.enum(companionStyles), color: z.enum(companionColors),
  sound: z.boolean(), haptics: z.boolean(), messages: z.enum(['all', 'few', 'off']), theme: z.enum(['auto', 'light', 'dark']),
  weight: z.boolean(), windDown: z.union([z.literal(''), time]), plain: z.boolean(), dev: z.boolean(), mechanics,
  override: z.string().refine((value) => !value || (validDay(value.slice(0, 10)) && value.length === 16 && value[10] === 'T' && time.safeParse(value.slice(11)).success)),
  examDate: z.union([z.literal(''), day]), questionGoal: count,
  scrollPerSprint: z.number().int().min(0).max(60), chestCap: z.number().int().min(1).max(20),
  timezone: timezoneSchema.default(TIME_ZONE), recentDurations: z.array(z.number().int().min(1).max(240)).max(4).default([]),
});
const event = z.object({
  id, date: day, metric: z.enum(metrics), amount: count, campaign: campaign.optional(),
  xp: count, practice: z.boolean(), bossFocus: count.optional(), bossScore: count.optional(), eligible: z.boolean(), score: count.optional(),
  taskId: id.optional(), goalId: campaign.optional(), milestoneId: campaign.optional(),
  value: z.number().finite().min(-10_000_000).max(10_000_000).optional(),
});
const sprintFields = { id, taskId: id.or(z.literal('')), campaign, title: text };
const modernSprint = z.object({
  ...sprintFields, duration: z.number().int().min(1).max(240).nullable(), elapsedMs: z.number().int().nonnegative(),
  startedAt: z.number().int().nonnegative().nullable(),
});
const legacySprint = z.object({
  ...sprintFields, duration: z.union([z.literal(10), z.literal(25)]),
  remaining: count, endAt: z.number().nonnegative().nullable(),
}).transform(({ remaining, endAt, duration, ...fields }) => ({
  ...fields, duration, elapsedMs: Math.max(0, duration * 60 - remaining) * 1000,
  startedAt: endAt === null ? null : Math.max(0, Math.round(endAt - remaining * 1000)),
}));
const sprint = z.union([modernSprint, legacySprint]);
const chest = z.object({
  id, name: text, rarity: z.enum(rarities), reason: z.enum(['sprint', 'task', 'comeback', 'boss', 'mock', 'dev']),
  seasonId: id.optional(), campaign: campaign.optional(), kind: z.enum(['xp', 'scroll', 'cosmetic', 'reward', 'keepsake']), value: z.union([count, id]),
});
const book = z.object({ id, name: text, total: count.positive(), page: count, start: day }).refine((value) => value.page <= value.total);
const checkin = z.object({ date: day, minutes: z.number().int().min(0).max(720) });
const feedback = z.object({ date: day, adjustment: z.enum(['less', 'more', 'theme']), note: z.string().max(500) });
export const stateSchema = z.object({
  version: z.literal(2),
  campaigns: z.array(campaignSchema).default(defaultCampaigns), tasks: z.array(task), rewards: z.array(namedItem), alternatives: z.array(namedItem), settings,
  events: z.array(event), campaignXp: z.record(campaign, count), inventory: z.array(id), equipped: z.partialRecord(z.enum(slots), id),
  achievements: z.array(id), titles: z.array(text), openedScenes: z.array(id),
  scrollCredit: count, checkins: z.array(checkin), book, bookHistory: z.array(book),
  mockExams: z.array(z.object({ id, date: day, score: z.number().int().min(0).max(950), demo: z.boolean() })),
  weights: z.array(z.object({ date: day, kg: z.number().min(20).max(500) })),
  dailyChests: z.record(z.string().refine(validDay), count), pendingChests: z.array(chest),
  clearedQuests: z.array(id), badDays: z.array(day), wonBosses: z.array(id),
  combo: z.object({ count, lastAt: z.number().nonnegative(), pausedAt: z.number().nonnegative().nullable() }),
  activeSprint: sprint.nullable(), visited: day.nullable(), lastAction: day.nullable(), comeback: day.nullable(),
  challengeFocus: z.record(z.string().refine(validDay), id), onboarding: z.boolean(),
  tourStep: z.enum(tourStepIds).nullable().default(null),
  feedback: z.array(feedback),
  extensions: z.object({ localReminderWindows: z.array(z.object({ start: time, end: time })), presenceOptIn: z.boolean() }),
  taskCampaignFilter: campaign.nullable().default(null),
});

export type State = z.infer<typeof stateSchema>;
export type Settings = State['settings'];
export type Task = State['tasks'][number];
export type ActionEvent = State['events'][number];
export type Chest = State['pendingChests'][number];
export type SprintSession = NonNullable<State['activeSprint']>;
export type SprintLength = NonNullable<SprintSession['duration']>;

export const defaultSettings: Settings = {
  name: 'Lumi', style: 'fox', color: 'lavender', sound: false, haptics: false, messages: 'all', theme: 'auto',
  weight: false, windDown: GAME.windDown, plain: false, dev: false, mechanics: mechanicalDefaults,
  override: '', examDate: '', questionGoal: 0, scrollPerSprint: GAME.scrollCredit, chestCap: GAME.chestCap, timezone: TIME_ZONE, recentDurations: [],
};

const sampleTasks: [string, string, string, CampaignId, number, Task['type']][] = [
  ['grile', 'Rezolvă 10 grile', 'Deschide setul de grile', 'study', 25, 'main'],
  ['citit', 'Citește 10 pagini', 'Deschide cartea la semnul de carte', 'reading', 15, 'main'],
  ['plimbare', 'Ieși la o plimbare scurtă', 'Pune-ți pantofii', 'body', 10, 'main'],
  ['ordine', 'Pune în ordine un colț', 'Alege o singură suprafață', 'home', 5, 'bonus'],
  ['apa', 'Bea un pahar cu apă', 'Umple paharul', 'body', 2, 'bonus'],
];

export function seedState(date = localClock().day): State {
  return {
    version: 2,
    campaigns: defaultCampaigns(), taskCampaignFilter: null,
    tasks: sampleTasks.map(([id, title, firstStep, campaignId, durationMin, type]) =>
      ({ id, title, firstStep, campaignId, durationMin, type, recurring: true, doneOn: null, skippedOn: null, skipCount: 0, split: false })),
    rewards: ['O cafea bună', 'Un episod preferat', 'O plimbare în voie', '10 minute de scroll', 'O gustare care îmi place'].map((name, index) => ({ id: `reward-${index}`, name })),
    alternatives: ['Bea un pahar cu apă', 'Întinde-te ușor', 'Citește o pagină', 'Ieși la aer două minute'].map((name, index) => ({ id: `alternative-${index}`, name })),
    settings: { ...defaultSettings, mechanics: { ...defaultSettings.mechanics } },
    events: [], campaignXp: { study: 0, reading: 0, body: 0, home: 0 }, inventory: [], equipped: {},
    achievements: [], titles: [], openedScenes: [], scrollCredit: 0, checkins: [],
    book: { id: 'demo-book', name: 'Micul Prinț', total: 96, page: 0, start: date }, bookHistory: [],
    mockExams: [{ id: 'demo-mock', date, score: 735, demo: true }], weights: [], dailyChests: {},
    pendingChests: [], clearedQuests: [], badDays: [], wonBosses: [],
    combo: { count: 0, lastAt: 0, pausedAt: null }, activeSprint: null, visited: null, lastAction: null, comeback: null,
    challengeFocus: {}, onboarding: false, tourStep: null, feedback: [], extensions: { localReminderWindows: [], presenceOptIn: false },
  };
}

export const makeId = () => globalThis.crypto?.randomUUID?.() ?? `local-${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const enabled = (state: State, key: keyof typeof mechanicsLabels) => !state.settings.plain && state.settings.mechanics[key];
