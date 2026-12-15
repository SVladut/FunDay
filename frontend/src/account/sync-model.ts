import { z } from 'zod';
import { localClock } from '../domain/calendar.ts';
import { defaultCampaigns } from '../domain/campaigns.ts';
import { makeId, seedState, stateSchema, type State } from '../domain/state.ts';

const ordered = {
  campaign: 'campaigns', task: 'tasks', reward: 'rewards', alternative: 'alternatives',
  'book-history': 'bookHistory', 'mock-exam': 'mockExams', chest: 'pendingChests',
} as const;
const sets = {
  inventory: 'inventory', achievement: 'achievements', title: 'titles', scene: 'openedScenes',
  quest: 'clearedQuests', 'bad-day': 'badDays', boss: 'wonBosses',
} as const;
const byDate = { checkin: 'checkins', weight: 'weights', feedback: 'feedback' } as const;
const profile = ['book', 'onboarding', 'tourStep', 'visited', 'lastAction', 'comeback', 'equipped', 'combo', 'activeSprint', 'extensions', 'taskCampaignFilter'] as const;
const ledger = ['event', 'xp', 'scroll-credit', 'chest-drop'] as const;
const skipSettings = new Set(['dev', 'override']);
const campaignsInitializedId = 'campaignsInitialized';

const kind = z.enum([...Object.keys(ordered), ...Object.keys(sets), ...Object.keys(byDate),
  ...ledger, 'challenge-focus', 'setting', 'profile']);
const record = z.object({ kind, id: z.string().min(1).max(200), value: z.json(), deleted: z.boolean() });
const change = record.extend({ revision: z.number().int().positive(), updatedAt: z.string() });
export const mutationSchema = record.extend({ key: z.uuid() });
export const syncPageSchema = z.object({
  cursor: z.number().int().nonnegative(), more: z.boolean(), initialized: z.boolean(), changes: z.array(change),
});
export const cacheSchema = z.object({
  cursor: z.number().int().nonnegative(), records: z.array(change), pending: z.array(mutationSchema),
  initialized: z.boolean(), localSettings: z.object({ dev: z.boolean(), override: z.string() }).optional(),
});

export type RecordValue = z.infer<typeof record>;
export type SyncChange = z.infer<typeof change>;
export type Mutation = z.infer<typeof mutationSchema>;
export type SyncCache = z.infer<typeof cacheSchema>;
export type SyncPage = z.infer<typeof syncPageSchema>;
export const keyFor = (item: Pick<RecordValue, 'kind' | 'id'>) => `${item.kind}:${item.id}`;

export function accountSeed(demo: boolean, timezone: string): State {
  const date = localClock(new Date(), '', timezone).day;
  const state = seedState(date);
  state.settings.timezone = timezone;
  if (demo) return state;
  return {
    ...state, campaigns: [], campaignXp: {}, tasks: [], rewards: [], mockExams: [],
    book: { id: 'initial-book', name: 'Cartea mea', total: 1, page: 0, start: date },
  };
}

function mutableRecords(state: State) {
  const entries = new Map<string, RecordValue>();
  const add = (kind: RecordValue['kind'], id: string, value: RecordValue['value']) => {
    const item = { kind, id, value, deleted: false };
    entries.set(keyFor(item), item);
  };
  for (const [kind, field] of Object.entries(ordered)) {
    state[field].forEach((item, order) => add(kind, item.id, { item, order }));
  }
  for (const [kind, field] of Object.entries(sets)) state[field].forEach((id) => add(kind, id, id));
  for (const [kind, field] of Object.entries(byDate)) state[field].forEach((item) => add(kind, item.date, item));
  for (const [date, campaign] of Object.entries(state.challengeFocus)) add('challenge-focus', date, campaign);
  for (const [field, value] of Object.entries(state.settings)) if (!skipSettings.has(field)) add('setting', field, value);
  for (const field of profile) add('profile', field, state[field]);
  add('profile', campaignsInitializedId, true);
  return entries;
}

export function toMutations(before: State | null, after: State, batchId = makeId()): Mutation[] {
  const previous = before ? mutableRecords(before) : new Map<string, RecordValue>();
  const current = mutableRecords(after);
  const mutations: Mutation[] = [];
  const add = (item: RecordValue) => mutations.push({ ...item, key: makeId() });
  const append = (kind: RecordValue['kind'], id: string, value: RecordValue['value']) =>
    add({ kind, id, value, deleted: false });

  for (const [key, item] of current) {
    if (JSON.stringify(previous.get(key)?.value) !== JSON.stringify(item.value)) add(item);
  }
  for (const [key, item] of previous) if (!current.has(key)) add({ ...item, deleted: true, value: null });
  const beforeEvents = new Set(before?.events.map((event) => event.id));
  const newEvents = after.events.filter((event) => !beforeEvents.has(event.id));
  for (const event of newEvents) append('event', event.id, JSON.parse(JSON.stringify(event)));
  const chestOpened = before?.pendingChests.find((item) => !after.pendingChests.some((next) => next.id === item.id));
  const actionId = newEvents[0]?.id ?? (chestOpened ? `chest-${chestOpened.id}` : batchId);
  for (const campaign of Object.keys(after.campaignXp)) {
    const amount = after.campaignXp[campaign] - (before?.campaignXp[campaign] ?? 0);
    if (amount > 0) append('xp', `${actionId}-${campaign}`, { campaign, amount });
  }
  const credit = after.scrollCredit - (before?.scrollCredit ?? 0);
  if (credit) append('scroll-credit', actionId, { amount: credit });
  for (const [date, count] of Object.entries(after.dailyChests)) {
    const amount = count - (before?.dailyChests[date] ?? 0);
    if (amount > 0) append('chest-drop', `${actionId}-${date}`, { date, amount });
  }
  return mutations;
}

export function applyPage(cache: SyncCache, page: SyncPage, acknowledged: ReadonlySet<string> = new Set()): SyncCache {
  const records = new Map(cache.records.map((item) => [keyFor(item), item]));
  for (const item of page.changes) {
    const key = keyFor(item);
    if ((records.get(key)?.revision ?? 0) < item.revision) records.set(key, item);
  }
  return {
    ...cache, cursor: Math.max(cache.cursor, page.cursor), initialized: cache.initialized || page.initialized,
    records: [...records.values()], pending: cache.pending.filter((item) => !acknowledged.has(item.key)),
  };
}

export function project(cache: SyncCache, seed: State): State {
  const records = new Map<string, RecordValue>(cache.records.map((item) => [keyFor(item), item]));
  for (const item of cache.pending) {
    if (!ledger.includes(item.kind as typeof ledger[number]) || !records.has(keyFor(item))) records.set(keyFor(item), item);
  }
  if (!records.size) return seed;
  const active = [...records.values()].filter((item) => !item.deleted);
  const values = (kind: string) => active.filter((item) => item.kind === kind).map((item) => item.value);
  const next: Record<string, unknown> = {
    ...seed,
    ...Object.fromEntries(active.filter((item) => item.kind === 'profile').map((item) => [item.id, item.value])),
    settings: { ...seed.settings, ...Object.fromEntries(active.filter((item) => item.kind === 'setting').map((item) => [item.id, item.value])), ...cache.localSettings },
    challengeFocus: Object.fromEntries(active.filter((item) => item.kind === 'challenge-focus').map((item) => [item.id, item.value])),
    events: values('event'),
  };
  for (const [kind, field] of Object.entries(ordered)) {
    const entries = values(kind) as { item: unknown; order: number }[];
    if (kind === 'campaign') {
      const hasCampaignRecords = [...records.values()].some((item) => item.kind === kind);
      const explicitlyInitialized = records.has(keyFor({ kind: 'profile', id: campaignsInitializedId }));
      if (!hasCampaignRecords && !explicitlyInitialized) {
        defaultCampaigns().forEach((item, order) => entries.push({ item, order }));
      } else {
        seed.campaigns.forEach((item, order) => {
          if (!records.has(keyFor({ kind, id: item.id }))) entries.push({ item, order });
        });
      }
    }
    if (entries.length || [...records.values()].some((item) => item.kind === kind)) {
      next[field] = entries.sort((a, b) => a.order - b.order).map((item) => item.item);
    }
  }
  for (const [kind, field] of Object.entries(sets)) next[field] = values(kind);
  for (const [kind, field] of Object.entries(byDate)) next[field] = values(kind);
  const campaigns = next.campaigns as State['campaigns'];
  const xp = new Map(campaigns.map((campaign) => [campaign.id, 0]));
  for (const { campaign, amount } of values('xp') as { campaign: string; amount: number }[]) {
    xp.set(campaign, (xp.get(campaign) ?? 0) + amount);
  }
  next.campaignXp = Object.fromEntries(xp);
  next.scrollCredit = Math.max(0, (values('scroll-credit') as { amount: number }[]).reduce((total, item) => total + item.amount, 0));
  const daily: State['dailyChests'] = {};
  for (const { date, amount } of values('chest-drop') as { date: string; amount: number }[]) daily[date] = (daily[date] ?? 0) + amount;
  next.dailyChests = daily;
  const state = stateSchema.parse(next);
  if (state.activeSprint && state.events.some((event) => event.id === state.activeSprint?.id)) state.activeSprint = null;
  return state;
}
