import { winterMessages } from './seasons/winter-messages.ts';
import type { Situation } from './seasons/schema.ts';

export const navigation = [
  { id: 'azi', name: 'Azi', icon: 'home' },
  { id: 'sprint', name: 'Sprint', icon: 'timer' },
  { id: 'campanii', name: 'Campanii', icon: 'flag' },
  { id: 'harta', name: 'Hartă', icon: 'map' },
  { id: 'colectie', name: 'Colecție', icon: 'collection' },
  { id: 'recompense', name: 'Recompense', icon: 'gift' },
  { id: 'saptamana', name: 'Săptămâna', icon: 'chart' },
  { id: 'setari', name: 'Setări', icon: 'settings' },
] as const;
export type Route = typeof navigation[number]['id'];

export const messages: Record<Situation, string[]> = {
  ...winterMessages,
  morning: ['Luăm ziua pe rând, cu pași mici.', 'Azi alegem ce încape într-un pas mic.', 'Am pregătit un loc lângă mine.'],
  sprintStart: ['Stau aici cu tine. Tu ai grijă de primul pas.'],
  sprintEnd: ['Ai făcut loc pentru ceva important. Ce pauză ți-ar prinde bine?'],
  taskDone: ['Misiune bifată! Merităm să mișcăm puțin lăbuțele.'],
  combo: ['Ai prins un ritm bun. Îl luăm înapoi când vrei.'],
  levelUp: ['Nivel nou! Îl sărbătoresc cu o tumbă mică.'],
  chest: ['Am găsit o surpriză pe drum!'],
  bossHit: ['Scrollzilla a lăsat telefonul din mână o clipă.'],
  bossDefeated: ['Scrollzilla își ia o pauză. Ai adunat timp pentru tine!'],
  badDay: ['Azi mergem încet. O gură de apă e un început bun.'],
  comeback: ['Bine ai revenit! Tocmai mă trezeam.'],
  windDown: ['Punem ziua la culcare. Noapte bună!'],
  scrollAlternative: ['Ce ți-ar prinde bine pentru următoarele două minute?'],
};

export const behaviorLabels = { water: 'Apă', walk: 'Plimbare', cook: 'Gătit acasă', sleep: 'Grijă pentru somn' };
export const styleLabels = { fox: 'Vulpe', cat: 'Pisică', bear: 'Ursuleț', bunny: 'Iepuraș', raccoon: 'Raton', owl: 'Bufniță', panda: 'Panda', penguin: 'Pinguin' };
export const colorLabels = { lavender: 'Lavandă', blue: 'Albastru', peach: 'Piersică', mint: 'Mentă', sun: 'Miere', rose: 'Trandafir', teal: 'Turcoaz', cocoa: 'Cacao' };
export const slotLabels = { hat: 'Căciulă', scarf: 'Fular', background: 'Fundal', outfit: 'Ținută' };
export const storageMessages = {
  blocked: 'Safari nu a putut salva în acest moment. Poți exporta progresul din Setări.',
  invalid: 'Salvarea de pe dispozitiv nu s-a putut citi. Poți importa o copie din Setări.',
};
