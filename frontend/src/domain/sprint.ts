import { GAME } from '../content/game.ts';
import type { SprintSession } from './state.ts';

export const minuteMs = 60_000;
export const sprintDuration = (minutes: number) => Number.isFinite(minutes)
  && Number.isInteger(minutes) && minutes >= GAME.sprint.minimum && minutes <= GAME.sprint.maximum;

export function workedMs(sprint: SprintSession, now: number) {
  const current = sprint.elapsedMs + (sprint.startedAt === null ? 0 : Math.max(0, now - sprint.startedAt));
  return sprint.duration === null ? current : Math.min(current, sprint.duration * minuteMs);
}

export function sprintReadout(sprint: SprintSession, now: number) {
  const elapsed = workedMs(sprint, now);
  const remaining = sprint.duration === null ? null : Math.max(0, sprint.duration * minuteMs - elapsed);
  return { elapsed, remaining, ended: remaining === 0, running: sprint.startedAt !== null && remaining !== 0 };
}

export function toggleSprint(sprint: SprintSession, now: number): SprintSession {
  if (sprintReadout(sprint, now).ended) return sprint;
  return { ...sprint, elapsedMs: workedMs(sprint, now), startedAt: sprint.startedAt === null ? now : null };
}

export function extendSprint(sprint: SprintSession, minutes: number, now: number): SprintSession {
  if (sprint.duration === null || !sprintDuration(sprint.duration + minutes) || minutes < 1) return sprint;
  const readout = sprintReadout(sprint, now);
  return { ...sprint, duration: sprint.duration + minutes, elapsedMs: readout.elapsed,
    startedAt: readout.running || readout.ended ? now : null };
}

export function sprintRewards(minutes: number, scrollRate: number) {
  if (!Number.isInteger(minutes) || minutes < 1) return { xp: 0, chestChance: 0, scroll: 0 };
  return {
    xp: Math.max(GAME.sprint.minXp, Math.round(minutes * GAME.sprint.xpPerMinute)),
    chestChance: Math.min(1, Math.max(GAME.sprint.minimumChestChance, minutes / GAME.sprint.fullChanceMinutes)),
    scroll: scrollRate > 0 && minutes >= GAME.sprint.minimumScrollMinutes ? Math.max(1, Math.floor(minutes * scrollRate + 1e-8)) : 0,
  };
}
