import { GAME, TIME_ZONE } from '../content/game.ts';

const clocks = new Map<string, Intl.DateTimeFormat>();

export const dayMs = 86_400_000;
export const dayNumber = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / dayMs);
export const dayFromNumber = (day: number) => new Date(day * dayMs).toISOString().slice(0, 10);
export const addDays = (date: string, days: number) => dayFromNumber(dayNumber(date) + days);
export const daysBetween = (start: string, end: string) => dayNumber(end) - dayNumber(start);

export function validDay(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(dayNumber(date)) && dayFromNumber(dayNumber(date)) === date;
}

export function localClock(now = new Date(), override = '', timezone = TIME_ZONE) {
  const [testDay, testTime] = override.split('T');
  if (validDay(testDay)) return { day: testDay, time: testTime || '12:00' };
  let clockFormat = clocks.get(timezone);
  if (!clockFormat) {
    clockFormat = new Intl.DateTimeFormat('sv-SE', {
      timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });
    clocks.set(timezone, clockFormat);
  }
  const parts = Object.fromEntries(clockFormat.formatToParts(now).map(({ type, value }) => [type, value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

export const isWindDown = (time: string, startsAt: string = GAME.windDown) =>
  Boolean(startsAt) && (time >= startsAt || time < '05:00');

export function weekStart(day: string) {
  const offset = (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(day, -offset);
}

export const formatDay = (day: string, options: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) =>
  new Intl.DateTimeFormat('ro-RO', { ...options, timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`));
