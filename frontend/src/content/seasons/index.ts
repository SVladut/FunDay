import { addDays, daysBetween, validDay } from '../../domain/calendar.ts';
import { season01 } from './season-01.ts';
import type { SeasonEntry } from './schema.ts';

const localStart = import.meta.env?.DEV ? import.meta.env.VITE_DEV_SEASON_START : undefined;
const firstSeason = typeof localStart === 'string' && validDay(localStart) ? {
  ...season01,
  startDate: localStart,
  endDate: addDays(localStart, daysBetween(season01.startDate, season01.endDate)),
} : season01;

export const seasonRegistry: readonly SeasonEntry[] = [
  firstSeason,
  { id: 'season-02', startDate: '2027-01-22', placeholder: true },
];
