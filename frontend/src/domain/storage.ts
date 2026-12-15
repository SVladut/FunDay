import { seedState, stateSchema, type State } from './state.ts';

export const STORAGE_KEY = 'diana-quest';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

const record = (value: unknown) =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};

export function migrate(value: unknown): State {
  const saved = record(value);
  if (saved.version === 2) return stateSchema.parse(saved);
  if (saved.version !== 1) throw new Error('Unsupported save version');
  const defaults = seedState();
  const settings = record(saved.settings);
  return stateSchema.parse({
    ...defaults, ...saved, version: 2,
    settings: { ...defaults.settings, ...settings, mechanics: { ...defaults.settings.mechanics, ...record(settings.mechanics) } },
    events: Array.isArray(saved.events) ? saved.events.map((event) => ({ practice: false, eligible: true, ...record(event) })) : [],
    tasks: Array.isArray(saved.tasks) ? saved.tasks.map((task) => ({
      firstStep: '', recurring: false, doneOn: null, skippedOn: null, skipCount: 0, split: false, ...record(task),
    })) : defaults.tasks,
  });
}

export function readSave(storage?: Store): { state: State; issue: 'blocked' | 'invalid' | null } {
  let raw: string | null;
  try {
    raw = (storage ?? globalThis.localStorage).getItem(STORAGE_KEY);
  } catch {
    return { state: seedState(), issue: 'blocked' };
  }
  try {
    return { state: raw ? migrate(JSON.parse(raw)) : seedState(), issue: null };
  } catch {
    return { state: seedState(), issue: 'invalid' };
  }
}

export function writeSave(state: State, storage?: Store) {
  try {
    (storage ?? globalThis.localStorage).setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function importSave(contents: string) {
  return migrate(JSON.parse(contents));
}
