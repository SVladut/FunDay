import { z } from 'zod';
import { campaignIds, campaigns, GAME, type CampaignId } from '../content/game.ts';
import { addDays, daysBetween, validDay, weekStart } from './calendar.ts';
import type { State, Task } from './state.ts';

export const campaignId = z.string().regex(/^[a-z0-9][a-z0-9-]{0,59}$/);
const day = z.string().refine(validDay);
const label = z.string().trim().min(1).max(100);
const quantity = z.number().finite().min(-10_000_000).max(10_000_000);
export const categories = ['STUDY', 'READING', 'BODY', 'HOME', 'CAREER', 'FINANCE', 'CREATIVE', 'SOCIAL', 'CUSTOM'] as const;
export const campaignIcons = ['brain', 'book', 'heart', 'home', 'flag', 'wallet', 'sparkle', 'target', 'moon', 'timer'] as const;
export const campaignColors = ['violet', 'rose', 'mint', 'gold'] as const;
export const goalTypes = ['target', 'cumulative', 'milestones', 'habit', 'time', 'score'] as const;

export const milestoneSchema = z.object({
  id: campaignId, name: label, due: day.nullable(),
});
export const goalSchema = z.object({
  id: campaignId, type: z.enum(goalTypes), name: label, unit: z.string().trim().max(24),
  start: quantity, target: quantity, milestones: z.array(milestoneSchema).max(30),
}).superRefine((goal, ctx) => {
  const invalid = goal.type === 'milestones' ? goal.milestones.length === 0 || new Set(goal.milestones.map((item) => item.id)).size !== goal.milestones.length
    : goal.type === 'habit' ? !Number.isInteger(goal.target) || goal.target < 1 || goal.target > 7
      : ['time', 'cumulative'].includes(goal.type) ? goal.target <= 0 : goal.target === goal.start;
  if (invalid) ctx.addIssue({ code: 'custom', message: 'Invalid goal target', path: ['target'] });
});

export const campaignSchema = z.object({
  id: campaignId, name: label, why: z.string().trim().max(400),
  category: z.enum(categories), icon: z.enum(campaignIcons), color: z.enum(campaignColors),
  deadline: day.nullable(), status: z.enum(['active', 'paused', 'archived', 'deleted']),
  titles: z.tuple([label, label, label]), goals: z.array(goalSchema).max(16),
}).superRefine((campaign, ctx) => {
  if (new Set(campaign.goals.map((goal) => goal.id)).size !== campaign.goals.length) {
    ctx.addIssue({ code: 'custom', message: 'Duplicate goal', path: ['goals'] });
  }
  if (isBodyCampaign(campaign) && campaign.goals.some((goal) =>
    !['habit', 'time', 'milestones'].includes(goal.type)
    || usesBodyNumbers(goal.name, goal.unit, ...goal.milestones.map((item) => item.name)))) {
    ctx.addIssue({ code: 'custom', message: 'Body campaigns only track behaviors', path: ['goals'] });
  }
});

export const repeatSchema = z.discriminatedUnion('type', [
  z.object({ type: z.enum(['once', 'daily']) }),
  z.object({ type: z.literal('weekdays'), days: z.array(z.number().int().min(1).max(7)).min(1).max(7), start: day }),
  z.object({ type: z.literal('interval'), days: z.number().int().min(2).max(365), start: day }),
  z.object({ type: z.literal('weekly'), times: z.number().int().min(1).max(7), start: day }),
]);

export type Campaign = z.infer<typeof campaignSchema>;
export type CampaignGoal = z.infer<typeof goalSchema>;
export type RepeatRule = z.infer<typeof repeatSchema>;

const baseCategories = { study: 'STUDY', reading: 'READING', body: 'BODY', home: 'HOME' } as const;
export const defaultCampaigns = (): Campaign[] => campaignIds.map((id) => ({
  id, name: campaigns[id].name, why: campaigns[id].goal, icon: campaigns[id].icon, color: campaigns[id].color,
  category: baseCategories[id], deadline: null, status: 'active', titles: [...campaigns[id].titles], goals: [],
}));

export const activeCampaigns = (state: State) => state.campaigns.filter((campaign) => campaign.status === 'active');

export function usesBodyNumbers(...values: string[]) {
  const text = values.join(' ').toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
  return /\b(?:kg|calor\w*|kcal|bmi|imc|post\s+intermitent)\b/u.test(text);
}

export function isBodyCampaign(campaign: { category: string; name: string; why: string }) {
  const text = `${campaign.name} ${campaign.why}`.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
  return campaign.category === 'BODY' || usesBodyNumbers(text)
    || /\b(?:slab\w*|greutate\w*|dieta\w*|kilogram\w*|weight\s*loss|diet\w*)\b/u.test(text);
}

export const titlesFor = (name: string): Campaign['titles'] =>
  [`Primii pași · ${name}`, `Explorare · ${name}`, `Ritm propriu · ${name}`].map((title) => title.slice(0, 100)) as Campaign['titles'];

const extraTemplates: Omit<Campaign, 'id' | 'deadline' | 'status' | 'titles' | 'goals'>[] = [
  { name: 'Învățat o limbă', why: 'Câteva minute de practică, în ritmul tău.', category: 'STUDY', icon: 'brain', color: 'violet' },
  { name: 'Sport', why: 'Mișcare care îți face bine.', category: 'BODY', icon: 'heart', color: 'mint' },
  { name: 'Proiect personal', why: 'Un pas mic pentru ceva al tău.', category: 'CREATIVE', icon: 'sparkle', color: 'rose' },
  { name: 'Economii', why: 'Urmărește pașii spre obiectivul tău financiar.', category: 'FINANCE', icon: 'wallet', color: 'gold' },
  { name: 'Somn', why: 'Gesturi blânde pentru o rutină de seară.', category: 'BODY', icon: 'moon', color: 'violet' },
  { name: 'Creativitate', why: 'Fă loc ideilor, câte puțin.', category: 'CREATIVE', icon: 'sparkle', color: 'rose' },
  { name: 'Campanie goală', why: '', category: 'CUSTOM', icon: 'flag', color: 'gold' },
];

export const campaignTemplates: Campaign[] = [
  ...defaultCampaigns(),
  ...extraTemplates.map((template, index) => ({
    ...template, id: `template-${index + 1}`, deadline: null, status: 'active' as const,
    titles: titlesFor(template.name), goals: [],
  })),
];

export function campaignTemplate(id: string) {
  return campaignTemplates.find((template) => template.id === id);
}

export function campaignFor(state: State, id: CampaignId): Campaign {
  return state.campaigns.find((item) => item.id === id) ?? {
    id, name: 'Campanie eliminată', why: '', icon: 'flag', color: 'violet', category: 'CUSTOM',
    deadline: null, status: 'archived', titles: titlesFor('Campanie'), goals: [],
  };
}

export function identityTitle(campaign: Campaign, level: number) {
  return campaign.titles[Math.max(0, GAME.titleLevels.filter((threshold) => threshold <= level).length - 1)];
}

export function taskPattern(task: Task): RepeatRule {
  return task.repeat ?? { type: task.recurring ? 'daily' : 'once' };
}

export function taskDue(state: State, task: Task, date: string) {
  if (campaignFor(state, task.campaignId).status !== 'active') return false;
  const repeat = taskPattern(task);
  if (task.skippedOn === date && task.doneOn !== date) return false;
  if (task.doneOn === date) return true;
  switch (repeat.type) {
    case 'once': return task.doneOn === null;
    case 'daily': return true;
    case 'weekdays': return date >= repeat.start && repeat.days.includes(daysBetween(weekStart(date), date) + 1);
    case 'interval': return date >= repeat.start && daysBetween(repeat.start, date) % repeat.days === 0;
    case 'weekly': {
      if (date < repeat.start) return false;
      const start = weekStart(date);
      const days = new Set(state.events.filter((event) => event.metric === 'task' && event.date >= start && event.date < date
        && (event.taskId === task.id || event.id === `task-${task.id}-${event.date}`)).map((event) => event.date));
      if (task.doneOn && task.doneOn >= start && task.doneOn < date) days.add(task.doneOn);
      return days.size < repeat.times;
    }
  }
}

export function goalProgress(state: State, campaign: Campaign, goal: CampaignGoal, day: string) {
  const events = state.events.filter((entry) => entry.campaign === campaign.id && entry.date <= day);
  const logs = events.filter((entry) => entry.goalId === goal.id && entry.metric === 'progress');
  const done = new Set(logs.flatMap((entry) => entry.milestoneId ? [entry.milestoneId] : []));
  const period = goal.type === 'habit' ? weekStart(day) : '';
  const values = logs.filter((entry) => entry.date >= period && entry.value !== undefined);
  const latest = [...values].sort((a, b) => a.date.localeCompare(b.date)).at(-1)?.value;
  const amount = goal.type === 'milestones' ? goal.milestones.filter((item) => done.has(item.id)).length
    : goal.type === 'time' ? events.filter((entry) => entry.metric === 'focus').reduce((total, entry) => total + entry.amount, 0)
      : goal.type === 'target' || goal.type === 'score' ? latest ?? goal.start
        : goal.type === 'habit' ? new Set(values.map((entry) => entry.date)).size
          : values.reduce((total, entry) => total + (entry.value ?? 0), 0);
  const baseline = goal.type === 'target' || goal.type === 'score' ? goal.start : 0;
  const target = goal.type === 'milestones' ? goal.milestones.length : goal.target;
  const percent = Math.max(0, Math.min(100, (amount - baseline) / (target - baseline || 1) * 100));
  const remaining = goal.type === 'target' || goal.type === 'score' ? Math.max(0, (target - amount) * Math.sign(target - baseline)) : Math.max(0, target - amount);
  const firstDay = [...events].sort((a, b) => a.date.localeCompare(b.date))[0]?.date;
  const average = firstDay ? Math.abs(amount - baseline) / Math.max(1, daysBetween(firstDay, day) + 1) : 0;
  const deadline = goal.type === 'habit' ? addDays(weekStart(day), 6) : campaign.deadline;
  return { amount, target, percent, remaining, done, average, values,
    daily: deadline ? Math.ceil(remaining / Math.max(1, daysBetween(day, deadline) + 1) * 100) / 100 : null };
}
