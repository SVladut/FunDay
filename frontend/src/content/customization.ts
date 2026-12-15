import type { Campaign, CampaignGoal } from '../domain/campaigns.ts';

export const categoryLabels: Record<Campaign['category'], string> = {
  STUDY: 'Studiu', READING: 'Lectură', BODY: 'Corp și stare de bine', HOME: 'Casă',
  CAREER: 'Carieră', FINANCE: 'Finanțe', CREATIVE: 'Creativitate', SOCIAL: 'Relații', CUSTOM: 'Altă categorie',
};
export const goalLabels: Record<CampaignGoal['type'], string> = {
  target: 'Țintă numerică', cumulative: 'Total acumulat', milestones: 'Etape de bifat',
  habit: 'Obicei săptămânal', time: 'Timp investit', score: 'Scor sau simulare',
};
export const campaignIconLabels: Record<Campaign['icon'], string> = {
  brain: 'Studiu', book: 'Carte', heart: 'Inimă', home: 'Casă', flag: 'Steag',
  wallet: 'Portofel', sparkle: 'Stea', target: 'Țintă', moon: 'Lună', timer: 'Cronometru',
};
export const campaignColorLabels: Record<Campaign['color'], string> = { violet: 'Violet', rose: 'Roz', mint: 'Mentă', gold: 'Auriu' };
export const campaignStatuses = { active: 'Activă', paused: 'În pauză', archived: 'Arhivată' };
export const weekDays = ['Lu', 'Ma', 'Mi', 'Jo', 'Vi', 'Sâ', 'Du'];
export const weekDayNames = ['Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă', 'Duminică'];

export const campaignTemplates: {
  label: string; category: Campaign['category']; icon: Campaign['icon']; color: Campaign['color'];
  why: string; goal?: Pick<CampaignGoal, 'type' | 'name' | 'unit' | 'target'>;
}[] = [
  { label: 'Campanie goală', category: 'CUSTOM', icon: 'flag', color: 'violet', why: '' },
  { label: 'Rezidențiat', category: 'STUDY', icon: 'brain', color: 'violet', why: 'Pregătire cu grile și simulări.', goal: { type: 'score', name: 'Scor la simulare', unit: 'puncte', target: 900 } },
  { label: 'Lectură', category: 'READING', icon: 'book', color: 'rose', why: 'Fac loc lecturii în ritmul meu.', goal: { type: 'cumulative', name: 'Pagini citite', unit: 'pagini', target: 120 } },
  { label: 'Corp', category: 'BODY', icon: 'heart', color: 'mint', why: 'Observ ce îmi face bine.', goal: { type: 'habit', name: 'Un gest de grijă', unit: '', target: 3 } },
  { label: 'Casă', category: 'HOME', icon: 'home', color: 'gold', why: 'Fac ordine câte puțin.', goal: { type: 'time', name: 'Timp pentru casă', unit: '', target: 30 } },
  { label: 'Învățat o limbă', category: 'STUDY', icon: 'book', color: 'mint', why: 'Vreau să înțeleg și să vorbesc mai natural.', goal: { type: 'habit', name: 'Practică o limbă', unit: '', target: 4 } },
  { label: 'Sport', category: 'BODY', icon: 'heart', color: 'rose', why: 'Vreau să găsesc mișcare care îmi place.', goal: { type: 'habit', name: 'O zi cu mișcare', unit: '', target: 3 } },
  { label: 'Proiect personal', category: 'CAREER', icon: 'target', color: 'violet', why: 'Vreau să fac loc proiectului meu.', goal: { type: 'time', name: 'Timp pentru proiect', unit: '', target: 120 } },
  { label: 'Economii', category: 'FINANCE', icon: 'wallet', color: 'gold', why: 'Pun deoparte bani pentru ceva important.', goal: { type: 'cumulative', name: 'Bani puși deoparte', unit: 'lei', target: 500 } },
  { label: 'Somn', category: 'BODY', icon: 'moon', color: 'violet', why: 'Îmi pregătesc o seară mai liniștită.', goal: { type: 'habit', name: 'Rutina de seară', unit: '', target: 4 } },
  { label: 'Creativitate', category: 'CREATIVE', icon: 'sparkle', color: 'rose', why: 'Fac loc ideilor și încercărilor.', goal: { type: 'time', name: 'Timp creativ', unit: '', target: 60 } },
];
