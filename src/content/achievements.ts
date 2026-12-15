import type { Achievement, Metric } from './seasons/schema.ts';

const entries: [string, string, string, Metric, number, boolean?][] = [
  ['first-step', 'Primul pas', 'Încheie o misiune.', 'task', 1],
  ['three-steps', 'Trei la rând', 'Încheie trei misiuni.', 'task', 3],
  ['dozen', 'Duzi de duzină', 'Încheie douăsprezece misiuni.', 'task', 12],
  ['little-by-little', 'Puțin câte puțin', 'Încheie treizeci de misiuni.', 'task', 30],
  ['first-sprint', 'Un pic de liniște', 'Încheie primul sprint.', 'sprint', 1],
  ['sprint-five', 'Cinci insule', 'Încheie cinci sprinturi.', 'sprint', 5],
  ['sprint-twenty', 'Colecția de pauze', 'Încheie douăzeci de sprinturi.', 'sprint', 20, true],
  ['hour', 'O oră, pe bucăți', 'Adună 60 de minute de concentrare.', 'focus', 60],
  ['five-hours', 'Bibliotecă de timp', 'Adună 300 de minute de concentrare.', 'focus', 300, true],
  ['read-first', 'Semn de carte', 'Înregistrează o pagină.', 'pages', 1],
  ['read-fifty', 'Încă un capitol', 'Înregistrează 50 de pagini.', 'pages', 50],
  ['read-300', 'Cărți cu colțuri moi', 'Înregistrează 300 de pagini.', 'pages', 300, true],
  ['questions-ten', 'Sprânceană curioasă', 'Înregistrează 10 grile.', 'questions', 10],
  ['questions-100', 'Muntele de grile', 'Înregistrează 100 de grile.', 'questions', 100],
  ['questions-500', 'Grilolog', 'Înregistrează 500 de grile.', 'questions', 500, true],
  ['mock-first', 'Stingerea cronometrului', 'Înregistrează o simulare.', 'mock', 1],
  ['care-five', 'Bun cu tine', 'Înregistrează cinci gesturi de grijă.', 'behavior', 5],
  ['water-four', 'Micul acvariu', 'Înregistrează patru pauze de apă.', 'water', 4, true],
  ['walk-three', 'Pantofi sociabili', 'Înregistrează trei plimbări.', 'walk', 3, true],
  ['boss-first', 'Scrollzilla la odihnă', 'Încheie o întâlnire cu Scrollzilla.', 'boss', 1],
];

export const baseAchievements: Achievement[] = entries.map(([id, name, detail, metric, target, hidden = false]) => ({
  id: `base-${id}`, name, detail, metric, target, hidden,
}));
