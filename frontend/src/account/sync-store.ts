import { accountApi, ClientError, type AccountProfile } from './api.ts';
import { accountSeed, applyPage, cacheSchema, project, toMutations, type SyncCache } from './sync-model.ts';
import type { State } from '../domain/state.ts';

const emptyCache = (): SyncCache => ({ cursor: 0, records: [], pending: [], initialized: false });
export const cloudStorageKey = (id: string) => `funday-sync-${id}`;
type Connection = 'loading' | 'synced' | 'waiting' | 'error';

export class AccountStore {
  private cache: SyncCache;
  private readonly seed: State;
  private readonly owner: string;
  private readonly key: string;
  private inflight: Promise<void> | null = null;
  private listeners = new Set<() => void>();
  private generation = 0;
  private issue: 'blocked' | 'invalid' | null = null;
  private state: State;
  private status: Connection = 'loading';
  private snapshotVersion = 0;

  constructor(profile: AccountProfile, private request = accountApi.sync, private storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {
    this.key = cloudStorageKey(profile.id);
    this.owner = profile.id;
    this.seed = accountSeed(profile.demo, profile.timezone);
    this.cache = this.load();
    try { this.state = project(this.cache, this.seed); }
    catch {
      this.issue = 'invalid';
      this.cache = emptyCache();
      this.state = this.seed;
    }
    if (this.ready) this.status = 'waiting';
  }

  get ready() { return this.cache.initialized || this.cache.pending.length > 0; }
  get connection() { return this.status; }
  get pending() { return this.cache.pending.length; }
  getVersion = () => this.snapshotVersion;
  read = () => ({ state: this.state, issue: this.issue });

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  private notify() {
    this.snapshotVersion++;
    this.listeners.forEach((listener) => listener());
  }

  private load() {
    let raw: string | null;
    try { raw = (this.storage ?? localStorage).getItem(this.key); }
    catch { this.issue = 'blocked'; return emptyCache(); }
    try { return raw ? cacheSchema.parse(JSON.parse(raw)) : emptyCache(); }
    catch { this.issue = 'invalid'; return emptyCache(); }
  }

  private persist() {
    try {
      (this.storage ?? localStorage).setItem(this.key, JSON.stringify(this.cache));
      this.issue = null;
      return true;
    } catch { this.issue = 'blocked'; return false; }
  }

  write = (value: State) => {
    const pending = toMutations(this.state, value);
    this.state = value;
    this.cache = {
      ...this.cache, pending: [...this.cache.pending, ...pending],
      localSettings: { dev: value.settings.dev, override: value.settings.override },
    };
    const saved = this.persist();
    if (pending.length) this.status = 'waiting';
    this.notify();
    if (pending.length) void this.flush();
    return saved;
  };

  flush = () => {
    if (!this.inflight) {
      this.inflight = this.exchange(this.generation)
        .finally(() => { this.inflight = null; });
    }
    return this.inflight;
  };

  private async exchange(generation: number) {
    try {
      do {
        const batch = this.cache.pending.slice(0, 100);
        const sent = new Set(batch.map((item) => item.key));
        let next = this.cache;
        let response = await this.request(next.cursor, batch, this.owner);
        next = applyPage(next, response);
        while (response.more) {
          response = await this.request(next.cursor, [], this.owner);
          next = applyPage(next, response);
        }
        if (generation !== this.generation) return;
        const outstanding = this.cache.pending.filter((item) => !sent.has(item.key));
        const needsSeed = !next.initialized && !outstanding.length;
        next = { ...next, pending: needsSeed ? toMutations(null, this.seed) : outstanding, localSettings: this.cache.localSettings };
        this.state = project(next, this.seed);
        this.cache = next;
        this.persist();
        this.status = next.pending.length ? 'waiting' : 'synced';
        this.notify();
      } while (this.cache.pending.length && generation === this.generation);
    } catch (error) {
      if (generation !== this.generation) return;
      this.status = error instanceof ClientError && error.status !== 401 && error.status < 500 ? 'error' : 'waiting';
      this.notify();
    }
  }

  stop() { this.generation++; }

  purge() {
    this.stop();
    try { (this.storage ?? localStorage).removeItem(this.key); }
    catch { /* The account deletion already ran on the server. */ }
    this.cache = emptyCache();
    this.state = this.seed;
    this.notify();
  }
}
