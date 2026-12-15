import { ClientError } from './api.ts';

export const accountCopy = {
  account: 'Cont',
  login: 'Intră în cont',
  register: 'Creează un cont',
  email: 'Adresă de e-mail',
  password: 'Parolă',
  newPassword: 'Parolă nouă',
  forgot: 'Ai uitat parola?',
  sendLink: 'Trimite linkul',
  recoverySent: 'Dacă există un cont pentru această adresă, vei primi un link de resetare.',
  savedPassword: 'Parola a fost actualizată. Te poți conecta din nou.',
  verifiedEmail: 'Adresa a fost confirmată.',
  guest: 'Continuă pe acest dispozitiv',
  signIn: 'Conectează-te',
  retry: 'Încearcă din nou',
  waiting: 'Sincronizarea va continua când contul și conexiunea sunt disponibile.',
  syncError: 'O schimbare a rămas în așteptare. Poți încerca din nou.',
  loading: 'Se deschide contul…',
  privacy: 'Confidențialitate',
  privacyNote: 'Contul păstrează adresa de e-mail, preferințele și activitatea pe care o salvezi. Jurnalul opțional de greutate conține date sensibile. O copie a progresului este păstrată în acest browser pentru lucrul offline.',
  logout: 'Ieși din cont',
  logoutAll: 'Închide toate sesiunile',
  logoutDone: 'Sesiunea a fost închisă.',
  export: 'Descarcă datele mele',
  delete: 'Șterge contul',
  deleteConfirm: 'Ștergerea elimină contul, sesiunile și progresul de pe server. Scrie parola pentru a confirma.',
  change: 'Schimbă parola',
  sessions: 'Sesiuni deschise',
  verified: 'Adresă confirmată',
  unverified: 'Adresă încă neconfirmată',
  timezone: 'Fus orar',
  timezoneInvalid: 'Alege un fus orar valid, de exemplu Europe/Bucharest.',
  noConnection: 'Conectează-te la internet și încearcă din nou.',
  authFailed: 'Verifică datele de conectare și încearcă din nou.',
  denied: 'Verifică parola sau sesiunea și încearcă din nou.',
  invalid: 'Verifică datele introduse și încearcă din nou.',
  rateLimited: 'Mai încearcă peste câteva minute.',
  passwordPolicy: 'Parola trebuie să aibă cel puțin 10 caractere.',
  busy: 'Se procesează…',
  cancel: 'Anulează',
  confirm: 'Confirmă ștergerea',
  synced: 'Progres sincronizat.',
};

export function accountError(error: unknown, signingIn = false) {
  if (!(error instanceof ClientError)) return accountCopy.noConnection;
  if (error.status === 429) return accountCopy.rateLimited;
  if (error.code === 'invalid_password') return accountCopy.passwordPolicy;
  if (signingIn) return accountCopy.authFailed;
  return error.status === 401 || error.status === 403 ? accountCopy.denied : accountCopy.invalid;
}
