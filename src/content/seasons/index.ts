import { season01 } from './season-01.ts';
import type { SeasonEntry } from './schema.ts';

export const seasonRegistry: readonly SeasonEntry[] = [
  season01,
  { id: 'season-02', startDate: '2027-01-22', placeholder: true },
];
