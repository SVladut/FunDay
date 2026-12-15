import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { localClock, isWindDown } from '../domain/calendar.ts';
import { bossStatus, comboMultiplier, earnChest, globalXp, levelProgress, logAction, openChest, visit, visibleTasks, type LogAction } from '../domain/engine.ts';
import { enabled, makeId, seedState, type Settings, type State, type Task } from '../domain/state.ts';
import { importSave, readSave, STORAGE_KEY, writeSave } from '../domain/storage.ts';
import { getSeason } from '../domain/seasons.ts';
import { messages, navigation, type Route } from '../content/strings.ts';
import type { Situation } from '../content/seasons/schema.ts';
import { tourSteps } from '../content/tour.ts';
import { taskPattern } from '../domain/campaigns.ts';

export interface GameStore {
  read: typeof readSave;
  write: typeof writeSave;
  subscribe: (listener: () => void) => (() => void);
}

export type DialogState =
  | { kind: 'task'; task?: Task }
  | { kind: 'tasks' | 'season' | 'scroll' | 'reward' | 'reset' | 'more' | 'chests' }
  | { kind: 'scene'; title: string; text: string; id: string }
  | { kind: 'loot'; title: string; text: string; pick: boolean };

function routeFromHash(): Route {
  const hash = window.location.hash.slice(1);
  return navigation.find((entry) => entry.id === hash)?.id ?? 'azi';
}

function soundEffect() {
  try {
    const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Audio) return;
    const audio = new Audio();
    const start = audio.currentTime;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.055, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
    gain.connect(audio.destination);
    const oscillator = audio.createOscillator();
    oscillator.frequency.setValueAtTime(523, start);
    oscillator.frequency.setValueAtTime(784, start + 0.13);
    oscillator.connect(gain);
    oscillator.start();
    oscillator.stop(start + 0.32);
    oscillator.onended = () => { void audio.close().catch(() => undefined); };
  } catch {
    // Audio may be disabled by the browser or device.
  }
}

function useGameState(store?: GameStore) {
  const [snapshot, setSnapshot] = useState(() => store ? store.read() : readSave());
  const current = useRef(snapshot);
  const [now, setNow] = useState(Date.now);
  const [route, setRoute] = useState(routeFromHash);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [selectedTask, setSelectedTask] = useState('');
  const [toast, setToast] = useState({ text: '', id: 0 });
  const [highlight, setHighlight] = useState('');
  const [reaction, setReaction] = useState<{ situation: Situation; until: number } | null>(null);
  const { state, issue } = snapshot;
  const { day, time } = localClock(new Date(now), state.settings.override, state.settings.timezone);
  const context = { day, time, now };
  const season = getSeason(day);
  const evening = isWindDown(time, state.settings.windDown);
  const showToast = (text: string) => setToast({ text, id: Date.now() });

  function commit(recipe: (previous: State) => State, replace = false) {
    const previous = current.current;
    const next = recipe(previous.state);
    if (next === previous.state && !replace) return next;
    const allowed = store || previous.issue !== 'invalid' || replace;
    const nextIssue = allowed ? ((store ? store.write(next) : writeSave(next)) ? null : 'blocked') : 'invalid';
    const updated = { state: next, issue: nextIssue } as const;
    current.current = updated;
    setSnapshot(updated);
    return next;
  }

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const hash = () => { setRoute(routeFromHash()); window.scrollTo(0, 0); };
    const replaceSnapshot = (updated: ReturnType<typeof readSave>) => {
      current.current = updated;
      setSnapshot(updated);
    };
    const storage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) replaceSnapshot(readSave());
    };
    const unsubscribe = store ? store.subscribe(() => replaceSnapshot(store.read())) : undefined;
    const interval = window.setInterval(tick, 1000);
    window.addEventListener('hashchange', hash);
    if (!store) window.addEventListener('storage', storage);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('hashchange', hash);
      window.removeEventListener('storage', storage);
      document.removeEventListener('visibilitychange', tick);
      unsubscribe?.();
    };
  }, [store]);

  useEffect(() => {
    if (!state.settings.override) commit((previous) => visit(previous, day));
  // The calendar date is the only trigger for recording a visit.
  }, [day, state.settings.override]);

  useEffect(() => {
    if (!toast.text) return;
    const timer = window.setTimeout(() => setToast({ text: '', id: 0 }), 5500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function go(next: Route, replace = false) {
    setDialog(null);
    setRoute(next);
    if (replace) window.history.replaceState(window.history.state, '', `#${next}`);
    else window.location.hash = next;
    window.scrollTo(0, 0);
  }

  function startTour(character?: Pick<Settings, 'name' | 'style' | 'color'>) {
    commit((previous) => ({
      ...previous,
      onboarding: true,
      tourStep: tourSteps[0].id,
      settings: character ? { ...previous.settings, ...character } : previous.settings,
    }));
    go('azi', true);
  }

  function feedback(before: State, next: State, label: string, situation: Situation) {
    if (next === before) return;
    const xp = globalXp(next) - globalXp(before);
    const chests = next.pendingChests.length > before.pendingChests.length;
    const level = levelProgress(globalXp(next)).level > levelProgress(globalXp(before)).level;
    const won = next.wonBosses.length > before.wonBosses.length;
    const hit = bossStatus(next, day).remaining < bossStatus(before, day).remaining;
    const react = won ? 'bossDefeated' : level ? 'levelUp' : chests ? 'chest' : comboMultiplier(next.combo.count) > comboMultiplier(before.combo.count) ? 'combo' : hit ? 'bossHit' : situation;
    setReaction({ situation: react, until: Date.now() + 8500 });
    const hint = next.badDays.includes(day) ? 'Un pas mic e suficient.' : '';
    const limited = !evening && season.phase !== 'preseason' && situation === 'sprintEnd' && enabled(next, 'chests') && (next.dailyChests[day] ?? 0) >= next.settings.chestCap && !chests;
    showToast([label, xp ? `+${xp} XP` : '', limited ? 'Cuferele se odihnesc până mâine.' : hint].filter(Boolean).join(' · '));
    if (next.settings.sound) soundEffect();
    if (next.settings.haptics) {
      try { window.navigator.vibrate?.(45); } catch { /* Optional on supported devices. */ }
    }
    if (chests) setDialog({ kind: 'chests' });
    else if (!evening && enabled(next, 'rewards') && next.rewards.length && (situation === 'taskDone' || situation === 'sprintEnd')) setDialog({ kind: 'reward' });
  }

  function record(action: LogAction, label: string, change?: (previous: State) => State, situation: Situation = 'taskDone') {
    const before = current.current.state;
    const next = commit((previous) => logAction(change ? change(previous) : previous, action, { ...context, now: Date.now() }));
    feedback(before, next, label, situation);
    return next;
  }

  function completeTask(task: Task, tiny = false) {
    const saved = current.current.state.tasks.find((item) => item.id === task.id);
    if (saved?.doneOn && (taskPattern(saved).type === 'once' || saved.doneOn === day)) return;
    const variantKey = tiny ? `tiny-${task.id}-${day}` : `task-${task.id}-${day}`;
    if (current.current.state.events.some((event) => event.id === variantKey)) return;
    record({ id: variantKey, metric: 'task', amount: 1, taskId: tiny ? undefined : task.id, campaign: task.campaignId, detail: task.id === 'apa' ? 'water' : undefined },
      tiny ? 'Primul pas e bifat!' : 'Misiune bifată!', (previous) => {
        if (tiny) return previous;
        const updated = { ...(saved ?? task), doneOn: day, skippedOn: null, skipCount: 0 };
        return { ...previous, tasks: saved ? previous.tasks.map((item) => item.id === task.id ? updated : item) : [...previous.tasks, updated] };
      });
    setHighlight('');
  }

  function splitTask(task: Task) {
    const tiny: Task = {
      ...task, id: makeId(), title: task.firstStep || `Două minute pentru: ${task.title}`.slice(0, 200),
      firstStep: '', durationMin: 2, doneOn: null, skippedOn: null, split: true, recurring: false, repeat: { type: 'once' }, skipCount: 0,
    };
    commit((previous) => ({
      ...previous,
      tasks: [tiny, ...previous.tasks.map((item) => item.id === task.id ? { ...item, split: true, skippedOn: day } : item)],
    }));
    showToast('Am pus pasul mic pe lista de azi.');
  }

  function claimChest(id: string) {
    const item = current.current.state.pendingChests.find((chest) => chest.id === id);
    if (!item) return;
    const previous = current.current.state;
    const next = commit((old) => openChest(old, id, context));
    if (next === previous) return;
    setReaction({ situation: 'chest', until: Date.now() + 8500 });
    return item;
  }

  function randomTask() {
    const { main, bonus } = visibleTasks(state, day);
    const choices = [...main, ...bonus].filter((task) => task.doneOn !== day);
    const task = choices[Math.floor(Math.random() * choices.length)];
    if (!task) return showToast('Poți adăuga o misiune când ai chef.');
    setHighlight(task.id);
    setSelectedTask(task.id);
    showToast(`Zarul a ales: ${task.title}`);
    window.requestAnimationFrame(() => document.getElementById(`task-${task.id}`)?.focus());
  }

  function startSprint(taskId = '') {
    setSelectedTask(taskId);
    go('sprint');
  }

  function settings(patch: Partial<Settings>) {
    commit((previous) => ({ ...previous, settings: { ...previous.settings, ...patch } }));
  }

  function reset() {
    commit(() => seedState(localClock().day), true);
    setDialog(null);
    go('azi');
    showToast('Ai un început proaspăt.');
  }

  async function restore(file: File) {
    try {
      const imported = importSave(await file.text());
      commit(() => imported, true);
      showToast('Am încărcat copia ta.');
    } catch {
      showToast('Fișierul nu pare o copie Diana Quest validă.');
    }
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(current.current.state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `diana-quest-${day}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function spawnChest() {
    commit((previous) => earnChest(previous, context, 'dev'));
    setDialog({ kind: 'chests' });
  }

  function message(situation: Situation) {
    const options = (season.active?.messages ?? messages)[situation];
    const index = [...day].reduce((total, char) => total * 3 + char.charCodeAt(0), 0);
    return options[index % options.length];
  }

  return {
    state, issue, now, day, time, context, season, evening, route, go, startTour, dialog, setDialog, toast, showToast,
    selectedTask, setSelectedTask, highlight, randomTask, startSprint, reaction: reaction && reaction.until >= now ? reaction.situation : null,
    message, commit, record, completeTask, splitTask, claimChest, settings, reset, restore, exportData, spawnChest,
  };
}

const GameContext = createContext<ReturnType<typeof useGameState> | null>(null);

export function GameProvider({ children, store }: { children: ReactNode; store?: GameStore }) {
  return <GameContext.Provider value={useGameState(store)}>{children}</GameContext.Provider>;
}

export function useGame() {
  const context = useContext(GameContext);
  if (!context) throw new Error('GameProvider is required');
  return context;
}
