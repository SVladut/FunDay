import { expect, test } from 'vitest';
import { AccountStore } from '../src/account/sync-store.ts';
import { ClientError, type AccountProfile } from '../src/account/api.ts';
import { accountSeed, applyPage, keyFor, project, toMutations, type Mutation, type SyncCache, type SyncChange } from '../src/account/sync-model.ts';
import { logAction } from '../src/domain/engine.ts';

const user: AccountProfile = { id: '439afdd8-4581-41e9-83c7-37ded1507406', email: 'sync@example.test', timezone: 'Europe/Bucharest', emailVerified: false, demo: false };
const context = { day: '2027-01-03', time: '12:00', now: Date.parse('2027-01-03T10:00:00Z') };
const task = { id: 'task-study-first', metric: 'task', campaign: 'study', amount: 1 } as const;
const seed = () => accountSeed(false, user.timezone);
const empty = (): SyncCache => ({ cursor: 0, pending: [], records: [], initialized: false });

function memory() {
  const content = new Map<string, string>();
  return {
    getItem: (key: string) => content.get(key) ?? null,
    setItem: (key: string, value: string) => { content.set(key, value); },
    removeItem: (key: string) => { content.delete(key); },
  };
}

function server() {
  const records = new Map<string, SyncChange>();
  const seen = new Set<string>();
  let version = 0;
  let online = true;
  let dropResponse = false;
  return {
    offline: (value: boolean) => { online = !value; },
    dropNextResponse: () => { dropResponse = true; },
    async sync(after: number, pending: Mutation[], owner: string) {
      expect(owner).toBe(user.id);
      if (!online) throw new TypeError('Offline');
      for (const item of pending) {
        if (seen.has(item.key)) continue;
        seen.add(item.key);
        const key = keyFor(item);
        if (['event', 'xp', 'scroll-credit', 'chest-drop'].includes(item.kind) && records.has(key)) continue;
        records.set(key, { ...item, revision: ++version, updatedAt: '2027-01-03T10:00:00Z' });
      }
      if (dropResponse) { dropResponse = false; throw new ClientError(503); }
      const all = [...records.values()].filter((item) => item.revision > after).sort((a, b) => a.revision - b.revision);
      const changes = all.slice(0, 7);
      return { cursor: all.length > 7 ? changes[6].revision : version, more: all.length > 7, initialized: version > 0, changes };
    },
  };
}

test('Projects structured records and appends exactly one XP fact per real action', () => {
  const initial = seed();
  const finished = logAction(initial, task, context, () => 1);
  const changes = toMutations(initial, finished);
  expect(changes.filter((change) => change.kind === 'event')).toHaveLength(1);
  const xp = changes.find((change) => change.kind === 'xp');
  expect(xp?.id).toBe('task-study-first-study');
  expect(xp?.value).toEqual({ campaign: 'study', amount: finished.campaignXp.study });
  const restored = project({ ...empty(), pending: [...toMutations(null, initial), ...changes] }, initial);
  expect(restored).toEqual(finished);
});

test('New accounts start without campaigns while legacy accounts retain their defaults', () => {
  const fresh = seed();
  expect(fresh.campaigns).toEqual([]);
  expect(toMutations(null, fresh).some((item) => item.kind === 'campaign')).toBe(false);
  expect(accountSeed(true, user.timezone).campaigns).toHaveLength(4);

  const oldRecords = toMutations(null, accountSeed(true, user.timezone))
    .filter((item) => item.kind !== 'campaign' && !(item.kind === 'profile' && item.id === 'campaignsInitialized'))
    .map((item, index) => ({ ...item, revision: index + 1, updatedAt: '2027-01-03T10:00:00Z' }));
  const legacy = project({ ...empty(), initialized: true, records: oldRecords }, fresh);
  expect(legacy.campaigns.map((campaign) => campaign.id)).toEqual(['study', 'reading', 'body', 'home']);
});

test('An offline write survives a reload, retries lost responses and reaches a second device', async () => {
  const remote = server();
  const firstBrowser = memory();
  const first = new AccountStore(user, remote.sync, firstBrowser);
  await first.flush();
  expect(first.ready).toBe(true);
  remote.offline(true);
  const finished = logAction(first.read().state, task, context, () => 1);
  first.write(finished);
  await first.flush();
  expect(first.pending).toBeGreaterThan(0);
  const reload = new AccountStore(user, remote.sync, firstBrowser);
  expect(reload.read().state.events).toHaveLength(1);
  remote.offline(false);
  remote.dropNextResponse();
  await reload.flush();
  expect(reload.pending).toBeGreaterThan(0);
  await reload.flush();
  expect(reload.pending).toBe(0);
  const second = new AccountStore(user, remote.sync, memory());
  await second.flush();
  expect(second.read().state.events).toHaveLength(1);
  expect(second.read().state.campaignXp.study).toBe(finished.campaignXp.study);
});

test('Independent sprint logs across devices merge their focus time, XP and scroll credit', async () => {
  const remote = server();
  const first = new AccountStore(user, remote.sync, memory());
  const second = new AccountStore(user, remote.sync, memory());
  await first.flush();
  await second.flush();
  remote.offline(true);
  const sprint = { metric: 'sprint', campaign: 'reading', amount: 25, fullSprint: true } as const;
  first.write(logAction(first.read().state, { ...sprint, id: 'first-session' }, context, () => 1));
  second.write(logAction(second.read().state, { ...sprint, id: 'second-session' }, context, () => 1));
  await Promise.all([first.flush(), second.flush()]);
  remote.offline(false);
  await first.flush();
  await second.flush();
  await first.flush();
  const final = first.read().state;
  expect(final.events.filter((entry) => entry.metric === 'focus').map((entry) => entry.amount)).toEqual([25, 25]);
  expect(final.campaignXp.reading).toBeGreaterThanOrEqual(100);
  expect(final.scrollCredit).toBe(20);
  expect(second.read().state.campaignXp).toEqual(final.campaignXp);
});

test('Older pages cannot replace newer entity edits and tombstones remove entities', () => {
  const initial = { ...seed(), rewards: [{ id: 'coffee', name: 'Cafea' }] };
  const old = toMutations(null, initial).find((item) => item.kind === 'reward')!;
  const deleted = { ...old, value: null, deleted: true, revision: 3, updatedAt: '2027-01-03T12:00:00Z' };
  let cache = applyPage(empty(), { cursor: 3, initialized: true, more: false, changes: [deleted] });
  cache = applyPage(cache, { cursor: 1, initialized: true, more: false, changes: [{ ...old, revision: 1, updatedAt: '2027-01-03T10:00:00Z' }] });
  expect(cache.cursor).toBe(3);
  expect(project(cache, initial).rewards).toEqual([]);
});
