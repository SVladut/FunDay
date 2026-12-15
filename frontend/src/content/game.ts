export const campaignIds = ['study', 'reading', 'body', 'home'] as const;
export type CampaignId = string;

export const APP_NAME = 'Diana Quest';
export const TIME_ZONE = 'Europe/Bucharest';
export const EXAM_TARGET = 900;
export const BODY_REFERENCE_KG = 65;
export const PRESEASON_START = '2026-12-15';
export const WEIGHT_NOTE = 'Dacă îți dorești sprijin pentru obiective legate de corp, un specialist te poate ajuta.';
export const campaigns = {
  study: { name: 'Rezidențiat', region: 'Creasta Lanternelor', icon: 'brain', color: 'violet', goal: 'Țintă de simulare · 900 puncte', titles: ['Intern curios', 'Colecționar de grile', 'Rezident în devenire'] },
  reading: { name: 'Lectură', region: 'Pădurea Poveștilor', icon: 'book', color: 'rose', goal: 'O carte pe săptămână', titles: ['Cititor de buzunar', 'Călător printre pagini', 'Păstrător de povești'] },
  body: { name: 'Corp', region: 'Izvoarele Liniștite', icon: 'heart', color: 'mint', goal: 'Gesturi mici de grijă', titles: ['Prieten cu ritmul său', 'Explorator de poteci', 'Păstrător de energie'] },
  home: { name: 'Casă', region: 'Satul Ferestrelor Calde', icon: 'home', color: 'gold', goal: 'Misiuni mici de 5–10 minute', titles: ['Ucenic de cuib', 'Magician de duminică', 'Păstrător al vetrei'] },
} as const;

export const GAME = {
  xp: { task: 20, sprintPerMinute: 2, questions: 8, pages: 8, behavior: 10, mock: 30, preseasonFactor: 0.5, quest: 10, challenge: 15 },
  levelBase: 100,
  levelIncrease: 50,
  comboStep: 0.25,
  comboMax: 2,
  comboWindowMs: 40 * 60_000,
  chestCap: 5,
  taskChestChance: 0.18,
  studyBossTarget: EXAM_TARGET,
  weeklyBossHp: 120,
  weeklyGoal: 3,
  weeklyFreezes: 1,
  comebackAfterDays: 3,
  chapterLevels: [1, 2, 4],
  evolutionLevels: [1, 4, 8],
  titleLevels: [1, 4, 8],
  scrollCredit: 10,
  windDown: '23:00',
  sprintLengths: [5, 10, 15, 25, 45, 60],
  sprint: { minimum: 1, maximum: 240, minXp: 8, xpPerMinute: 1, minimumChestChance: 0.2, fullChanceMinutes: 25, minimumScrollMinutes: 3 },
} as const;

export const rarities = ['common', 'uncommon', 'rare', 'legendary'] as const;
export const rarityLabels = { common: 'Comun', uncommon: 'Neobișnuit', rare: 'Rar', legendary: 'Legendar' };
export const rarityWeights = { common: 55, uncommon: 29, rare: 13, legendary: 3 };
export const mechanicsLabels = {
  xp: 'Experiență și niveluri', combo: 'Flux și multiplicator', chests: 'Cufere surpriză',
  boss: 'Adversari săptămânali și lunari', quests: 'Misiuni și provocări', story: 'Hartă și povești',
  collection: 'Colecție și realizări', companion: 'Companion', consistency: 'Ritm săptămânal',
  scroll: 'Credit de scroll', rewards: 'Recompense personale', dice: 'Zarul pentru misiuni',
  adaptive: 'Sugestii pentru pași mai mici', comeback: 'Salutul și cufărul de revenire',
};
