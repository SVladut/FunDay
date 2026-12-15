import { z } from 'zod';
import { campaignIds, rarities } from '../game.ts';
import { daysBetween, validDay } from '../../domain/calendar.ts';
import { campaignId } from '../../domain/campaigns.ts';

export const situations = [
  'morning', 'sprintStart', 'sprintEnd', 'taskDone', 'combo', 'levelUp', 'chest',
  'bossHit', 'bossDefeated', 'badDay', 'comeback', 'windDown', 'scrollAlternative',
] as const;
export type Situation = typeof situations[number];
export const metrics = ['task', 'sprint', 'focus', 'pages', 'questions', 'behavior', 'mock', 'boss', 'day', 'water', 'walk', 'cook', 'sleep', 'progress'] as const;
export type Metric = typeof metrics[number];

const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const label = z.string().trim().min(2);
const date = z.string().refine(validDay, 'Use an existing calendar date (YYYY-MM-DD)');
const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const palette = z.object({ primary: hex, accent: hex, background: hex, darkBackground: hex });
export const targetSchema = z.object({ metric: z.enum(metrics), target: z.number().int().positive(), campaign: campaignId.optional() });
export const questSchema = targetSchema.extend({ id, name: label, detail: label });
export const achievementSchema = questSchema.extend({ hidden: z.boolean() });
export const slots = ['hat', 'scarf', 'background', 'outfit'] as const;
export const cosmeticSchema = z.object({
  id, name: label, rarity: z.enum(rarities), slot: z.enum(slots),
  asset: z.object({ color: hex, accent: hex, motif: z.enum(['star', 'snow', 'moon', 'heart', 'plain']) }),
});
const lootItem = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('cosmetic'), item: id, weight: z.number().positive() }),
  z.object({ kind: z.enum(['xp', 'scroll']), amount: z.number().int().positive(), weight: z.number().positive() }),
  z.object({ kind: z.literal('reward'), weight: z.number().positive() }),
]);
const chapter = z.object({ id, campaign: campaignId, level: z.number().int().positive(), name: label, scene: label });
export const seasonSchema = z.object({
  id, name: label, tagline: label, startDate: date, endDate: date, palette,
  boss: z.object({ name: label, art: z.enum(['ice', 'forest', 'night']), baseHp: z.number().int().positive(), weeklyIncrease: z.number().int().nonnegative() }),
  loot: z.record(z.enum(rarities), z.array(lootItem).min(1)), cosmetics: z.array(cosmeticSchema).min(25),
  daily: z.array(questSchema).min(21),
  weekly: z.tuple([z.array(questSchema).length(3), z.array(questSchema).length(3), z.array(questSchema).length(3)]),
  chapters: z.array(chapter).min(12), achievements: z.array(achievementSchema).min(6),
  messages: z.record(z.enum(situations), z.array(label).min(8)),
  titles: z.object({ weekly: label, ending: label }),
  ending: z.object({ name: label, scene: label, paths: z.array(targetSchema).min(2) }),
});

export type Quest = z.infer<typeof questSchema>;
export type Achievement = z.infer<typeof achievementSchema>;
export type Cosmetic = z.infer<typeof cosmeticSchema>;
export type Loot = z.infer<typeof lootItem>;
export type SeasonDefinition = z.infer<typeof seasonSchema>;
export interface SeasonPlaceholder { id: string; startDate: string; placeholder: true }
export type SeasonEntry = SeasonDefinition | SeasonPlaceholder;

export function validateContent(entries: readonly unknown[], base: readonly Achievement[] = []) {
  const errors: string[] = [];
  const ids = new Set<string>();
  const ranges: { id: string; startDate: string; endDate: string }[] = [];
  const unique = (value: string) => {
    if (ids.has(value)) errors.push(`Duplicate content id: ${value}`);
    ids.add(value);
  };
  if (base.length < 20) errors.push('At least 20 base achievements are required');
  base.forEach((value) => {
    unique(value.id);
    if (!achievementSchema.safeParse(value).success) errors.push(`Invalid base achievement: ${value.id}`);
  });
  entries.forEach((entry, index) => {
    const placeholder = z.object({ id, startDate: date, placeholder: z.literal(true) }).safeParse(entry);
    if (placeholder.success) {
      unique(placeholder.data.id);
      ranges.push({ ...placeholder.data, endDate: placeholder.data.startDate });
      return;
    }
    const result = seasonSchema.safeParse(entry);
    if (!result.success) {
      errors.push(...result.error.issues.map((issue) => `Registry item ${index + 1}, ${issue.path.join('.')}: ${issue.message}`));
      return;
    }
    const season = result.data;
    unique(season.id);
    ranges.push(season);
    if (daysBetween(season.startDate, season.endDate) !== 20) errors.push(`${season.id}: dates must span 21 calendar days`);
    [...season.cosmetics, ...season.daily, ...season.weekly.flat(), ...season.chapters, ...season.achievements].forEach((item) => unique(item.id));
    for (const campaign of campaignIds) {
      const chapters = season.chapters.filter((item) => item.campaign === campaign);
      if (chapters.length < 3 || new Set(chapters.map((item) => item.level)).size !== chapters.length) {
        errors.push(`${season.id}: ${campaign} needs at least 3 chapters at distinct levels`);
      }
    }
    for (const rarity of rarities) {
      if (!season.cosmetics.some((item) => item.rarity === rarity)) errors.push(`${season.id}: missing ${rarity} cosmetics`);
      for (const loot of season.loot[rarity]) {
        if (loot.kind === 'cosmetic' && !season.cosmetics.some((item) => item.id === loot.item && item.rarity === rarity)) {
          errors.push(`${season.id}: ${loot.item} is not a ${rarity} cosmetic`);
        }
      }
    }
    if (new Set(season.ending.paths.map((path) => path.metric)).size < 2) errors.push(`${season.id}: ending needs distinct paths`);
    for (const situation of situations) {
      if (new Set(season.messages[situation]).size < 8) errors.push(`${season.id}: ${situation} needs 8 distinct messages`);
    }
  });
  ranges.sort((left, right) => left.startDate.localeCompare(right.startDate));
  ranges.forEach((range, index) => {
    for (const earlier of ranges.slice(0, index)) {
      if (earlier.endDate >= range.startDate) errors.push(`Overlapping dates: ${earlier.id} and ${range.id}`);
    }
  });
  return errors;
}
