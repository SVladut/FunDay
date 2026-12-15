import type { CampaignId } from './game.ts';
import type { Metric } from './seasons/schema.ts';

export const stickers: { id: string; name: string; campaign: CampaignId; metric: Metric; target: number }[] = [
  { id: 'sticker-lantern', name: 'Felinar de buzunar', campaign: 'study', metric: 'questions', target: 10 },
  { id: 'sticker-bookmark', name: 'Semn de carte cu urechi', campaign: 'reading', metric: 'pages', target: 10 },
  { id: 'sticker-drop', name: 'Picătura veselă', campaign: 'body', metric: 'water', target: 1 },
  { id: 'sticker-cabin', name: 'Fereastra aprinsă', campaign: 'home', metric: 'task', target: 1 },
];
