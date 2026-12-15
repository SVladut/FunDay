import type { Cosmetic, Quest, SeasonDefinition, Situation } from '../frontend/src/content/seasons/schema.ts';
import { situations } from '../frontend/src/content/seasons/schema.ts';

// After copying into src/content/seasons, replace both schema import paths with ./schema.ts.
// Update the export name, dates, and placeholders. Both dates are inclusive.
const prefix = 's02';

// A quest metric is a real-world action counted from the local activity log.
// An optional campaign limits only that quest. Give each definition a different stable ID.
const daily: Quest[] = [
  { id: `${prefix}-daily-01`, name: 'Primul felinar', detail: 'Bifează o misiune la alegere.', metric: 'task', target: 1 },
  // Add at least 20 additional Romanian quest templates here.
];
const weekly: SeasonDefinition['weekly'] = [
  [
    { id: `${prefix}-week-1-a`, name: 'Primii pași', detail: 'Bifează trei misiuni.', metric: 'task', target: 3 },
    // Add two more quests to week 1.
  ],
  [
    { id: `${prefix}-week-2-a`, name: 'Popas de lectură', detail: 'Citește 20 de pagini.', metric: 'pages', target: 20 },
    // Add two more quests to week 2.
  ],
  [
    { id: `${prefix}-week-3-a`, name: 'Timp pentru tine', detail: 'Fă două sprinturi.', metric: 'sprint', target: 2 },
    // Add two more quests to week 3.
  ],
];

// The shared vector renderer turns these slot, color and motif values into wearable artwork.
// Keep ID and slot stable after a cosmetic ships. Add at least 25 pieces in total.
const cosmetics: Cosmetic[] = [
  { id: `${prefix}-first-hat`, name: 'Căciula de drum', rarity: 'common', slot: 'hat', asset: { color: '#7655ac', accent: '#ffe0a6', motif: 'star' } },
];

// Replace the starter line with eight distinct warm lines per situation.
// The validator requires every key in the exported situations list.
const messages = Object.fromEntries(situations.map((key) => [key, ['Facem un pas mic?']])) as Record<Situation, string[]>;

export const season02: SeasonDefinition = {
  id: 'season-02',
  name: 'Titlul sezonului',
  tagline: 'O propoziție care invită la drum.',
  startDate: '2027-01-22',
  endDate: '2027-02-11',
  // Hex colors, including a dark backdrop for the illustrated banner.
  palette: { primary: '#a6b9ff', accent: '#ffe0a6', background: '#e8eeff', darkBackground: '#30265f' },
  // HP is baseHp plus weeklyIncrease per Bucharest calendar week from launch.
  boss: { name: 'Scrollzilla', art: 'forest', baseHp: 120, weeklyIncrease: 10 },
  cosmetics,
  // Loot weights are relative within a tier. These entries are added to the base loot.
  loot: {
    common: [{ kind: 'cosmetic', item: `${prefix}-first-hat`, weight: 1 }],
    uncommon: [{ kind: 'scroll', amount: 4, weight: 1 }],
    rare: [{ kind: 'xp', amount: 35, weight: 1 }],
    legendary: [{ kind: 'reward', weight: 1 }],
  },
  daily,
  weekly,
  chapters: [
    { id: `${prefix}-study-1`, campaign: 'study', level: 1, name: 'Prima potecă', scene: 'Ați găsit o hartă cu un colț îndoit. Companionul o îndreaptă cu lăbuța.' },
    // Add three distinct level gates per campaign. Level 1, 2 and 4 are the default pace.
  ],
  achievements: [
    { id: `${prefix}-first-days`, name: 'Urme pe potecă', detail: 'Fă câte un pas în trei zile din expediție.', metric: 'day', target: 3, hidden: false },
    // Add five achievements, including optional hidden discoveries.
  ],
  messages,
  titles: { weekly: 'Prietena potecilor', ending: 'Păstrătoarea luminii' },
  ending: {
    name: 'Ultimul popas',
    scene: 'Vă așezați să urmăriți lumina peste dealuri.',
    // Any matching path unlocks the ending. Use distinct real-world metrics.
    paths: [{ metric: 'day', target: 8 }, { metric: 'boss', target: 2 }],
  },
};
