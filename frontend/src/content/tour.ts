import type { Route } from './strings.ts';
import type { mechanicsLabels } from './game.ts';

interface TourStep {
  id: string;
  route: Route;
  title: string;
  text: string;
  example?: string;
  mechanic?: keyof typeof mechanicsLabels;
}

export const tourSteps = [
  { id: 'tasks', route: 'azi', title: 'Un pas pe rând', text: 'Aici vezi ce ți-ai propus pentru azi. Începe cu pasul mic de sub titlu și bifează misiunea după ce ai făcut-o.' },
  { id: 'gentle', route: 'azi', title: 'O zi mai blândă', text: 'Când ai nevoie de o listă mai scurtă, apasă „Zi mai grea?”. Păstrăm la vedere câțiva pași mici.', example: 'O gură de apă sau două minute pentru un singur lucru.' },
  { id: 'timer', route: 'sprint', title: 'Ne concentrăm împreună', text: 'Alege 10 sau 25 de minute. Eu stau lângă cronometru, iar tu poți lua o pauză când ai nevoie.' },
  { id: 'campaigns', route: 'campanii', title: 'Lucrurile care contează', text: 'Aici ai loc pentru rezidențiat, lectură, corp și casă. Deschide o campanie ca să vezi ce poți înregistra.', example: 'La Lectură poți nota paginile citite și vezi câte îți mai rămân.' },
  { id: 'story', route: 'harta', mechanic: 'story', title: 'Potecile din poveste', text: 'Fiecare campanie are o regiune. Când începe sezonul, descoperim capitolele pe măsură ce crești în nivel.' },
  { id: 'collection', route: 'colectie', mechanic: 'collection', title: 'Păstrăm ce am descoperit', text: 'În album găsești abțibilduri, realizări și haine pe care mi le poți pune. Lucrurile câștigate rămân ale tale.' },
  { id: 'rewards', route: 'recompense', mechanic: 'rewards', title: 'Pauze pe gustul tău', text: 'Scrie aici ce ți-ar face plăcere după un sprint sau o misiune.', example: 'O cafea, un episod sau o plimbare în voie.' },
  { id: 'scroll', route: 'azi', mechanic: 'scroll', title: 'Un popas înainte de scroll', text: 'Aici îți vezi creditul. Când îți vine să dai scroll, îți arăt câteva idei de două minute. Tu alegi ce urmează.', example: 'Poți citi o pagină sau ieși puțin la aer.' },
  { id: 'review', route: 'saptamana', title: 'O privire la săptămâna ta', text: 'Vezi ce ai făcut și notează ce ți-a fost de ajutor. Poți schimba ritmul jocului de aici.' },
  { id: 'settings', route: 'setari', title: 'Potrivim jocul cu tine', text: 'Aici mă poți schimba, poți lua o pauză de la joc sau poți revedea turul. Ne vedem la prima misiune!' },
] as const satisfies readonly TourStep[];

export type TourStepId = typeof tourSteps[number]['id'];
export const tourStepIds = tourSteps.map((step) => step.id);
