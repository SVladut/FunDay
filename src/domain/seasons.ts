import { PRESEASON_START } from '../content/game.ts';
import { seasonRegistry } from '../content/seasons/index.ts';
import type { SeasonDefinition, SeasonEntry } from '../content/seasons/schema.ts';
import { daysBetween } from './calendar.ts';

const fullSeason = (entry: SeasonEntry): entry is SeasonDefinition => !('placeholder' in entry);
export const allSeasons = seasonRegistry.filter(fullSeason);

export function getSeason(day: string, registry = seasonRegistry) {
  const ordered = [...registry].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const active = ordered.find((season): season is SeasonDefinition => fullSeason(season) && season.startDate <= day && day <= season.endDate);
  const next = ordered.find((season) => season.startDate > day);
  const past = ordered.filter((season): season is SeasonDefinition => fullSeason(season) && season.endDate < day).at(-1);
  const upcoming = next ?? ordered.find((season) => !fullSeason(season) && season.startDate <= day && (!past || past.endDate < season.startDate));
  const phase = active ? 'active' : !past && upcoming && day >= PRESEASON_START ? 'preseason' : 'between';
  return {
    active, past, next: upcoming, phase,
    day: active ? daysBetween(active.startDate, day) + 1 : 0,
    remaining: active ? daysBetween(day, active.endDate) + 1 : upcoming ? Math.max(0, daysBetween(day, upcoming.startDate)) : 0,
  } as const;
}

export type SeasonStatus = ReturnType<typeof getSeason>;
